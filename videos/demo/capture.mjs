// Captura el modo prueba real, sin cuentas ni escrituras en Supabase.
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = dirname(fileURLToPath(import.meta.url));
const app = resolve(project, '../..');
const assets = join(project, 'assets');
mkdirSync(join(assets, 'fonts'), { recursive: true });
copyFileSync(join(app, 'public/edh-tournaments-icon.svg'), join(assets, 'logo.svg'));
copyFileSync(join(app, 'public/edh-bg-pattern.svg'), join(assets, 'pattern.svg'));
copyFileSync(
  join(app, 'node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2'),
  join(assets, 'fonts/fredoka.woff2'),
);
copyFileSync(join(app, 'node_modules/gsap/dist/gsap.min.js'), join(assets, 'gsap.min.js'));

const server = createServer();
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const port = server.address().port;
await new Promise((done) => server.close(done));
const vite = spawn(
  process.execPath,
  [
    join(app, 'node_modules/vite/bin/vite.js'),
    '--port',
    String(port),
    '--strictPort',
    '--bypass-lock',
  ],
  { cwd: app, stdio: 'ignore', windowsHide: true },
);
const base = `http://localhost:${port}`;
const delay = (ms) => new Promise((done) => setTimeout(done, ms));
const profile = mkdtempSync(join(tmpdir(), 'edh-video-chrome-'));
let chrome;
let socket;

try {
  for (let attempt = 0; ; attempt += 1) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {
      // Vite aún está arrancando.
    }
    if (attempt > 150) throw new Error('Vite no respondió.');
    await delay(200);
  }
  chrome = spawn(
    process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--hide-scrollbars',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true },
  );
  const endpoint = await new Promise((done, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome no respondió.')), 20000);
    chrome.once('error', reject);
    chrome.stderr.on('data', (chunk) => {
      const match = chunk.toString().match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) {
        clearTimeout(timer);
        done(match[1]);
      }
    });
  });
  socket = new WebSocket(endpoint);
  await new Promise((done) => socket.addEventListener('open', done, { once: true }));
  let nextId = 0;
  const calls = new Map();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const call = calls.get(message.id);
    if (!call) return;
    clearTimeout(call.timer);
    calls.delete(message.id);
    if (message.error) call.reject(new Error(message.error.message));
    else call.done(message.result);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((done, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => reject(new Error(`Tiempo agotado: ${method}`)), 30000);
      calls.set(id, { done, reject, timer });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  const evaluate = async (expression) => {
    const value = await page('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (value.exceptionDetails)
      throw new Error(value.exceptionDetails.exception?.description || value.exceptionDetails.text);
    return value.result.value;
  };
  const waitFor = async (expression) => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await evaluate(`Boolean(${expression})`)) return;
      await delay(100);
    }
    throw new Error(`No apareció: ${expression}`);
  };
  const click = async (text) => {
    await evaluate(`(() => {
      const button = [...document.querySelectorAll('button')].find(el => el.textContent.trim() === ${JSON.stringify(text)});
      if (!button || button.disabled) throw new Error('Botón no disponible: ' + ${JSON.stringify(text)});
      button.click();
    })()`);
    await delay(250);
  };
  const screenshot = async (name) => {
    await evaluate('document.fonts.ready.then(() => true)');
    await evaluate('window.scrollTo(0, 0)');
    await delay(400);
    const { data } = await page('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(assets, `${name}.png`), Buffer.from(data, 'base64'));
    console.log(`Captura: ${name}.png`);
  };
  await page('Page.enable');
  await page('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page('Page.addScriptToEvaluateOnNewDocument', {
    source:
      "localStorage.setItem('torneos-tcg.language','es'); localStorage.setItem('torneos-tcg.reduce-motion','1');",
  });
  await page('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await page('Page.navigate', { url: `${base}/` });
  await waitFor("document.querySelector('.landing-hero') || document.querySelector('h1')");
  await delay(1000);
  await screenshot('landing');
  await page('Page.navigate', { url: `${base}/trial` });
  await waitFor("document.querySelector('input[name=name]')");
  await evaluate(`(() => {
    const values = { name: 'Commander de sábado', rounds: '3', maxPlayers: '8', maxTables: '2' };
    for (const [key, value] of Object.entries(values)) {
      const input = document.querySelector('input[name=' + key + ']');
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  })()`);
  await screenshot('create');
  await evaluate("document.querySelector('form').requestSubmit()");
  await waitFor("document.querySelector('nav[aria-label] button')");
  await screenshot('overview');
  await click('Jugadores');
  await screenshot('players-empty');
  await click('Agregar jugadores');
  await evaluate(`(() => {
    const names = document.querySelector('textarea[name=names]');
    names.value = ${JSON.stringify('Ana\nBruno\nCarla\nDiego\nElena\nFelipe\nGabriela\nHugo')};
    names.dispatchEvent(new Event('input', { bubbles: true }));
    names.form.requestSubmit();
  })()`);
  await delay(300);
  await screenshot('players');
  await click('Rondas');
  await screenshot('rounds-empty');
  await click('Generar ronda');
  await screenshot('tables');
  await click('Iniciar ronda');
  for (let index = 0; index < 2; index += 1) {
    await evaluate(
      `document.querySelectorAll('.game-table')[${index}].querySelector('.pod-quick input').click()`,
    );
    await delay(150);
    await evaluate(`(() => {
      const table = document.querySelectorAll('.game-table')[${index}];
      const points = table.querySelector('input[name^="points-"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(points, '${index === 0 ? 5 : 3}');
      points.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await delay(150);
    if (index === 0) {
      await evaluate("document.querySelector('.pod-form').scrollIntoView({ block: 'start' })");
      await delay(250);
      const { data } = await page('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(assets, 'results.png'), Buffer.from(data, 'base64'));
    }
    await evaluate(
      `document.querySelectorAll('.game-table')[${index}].querySelector('form').requestSubmit()`,
    );
    await delay(350);
  }
  await click('Terminar ronda');
  await click('Clasificación');
  await waitFor("document.querySelector('table tbody tr')");
  await screenshot('standings');
  console.log('Capturas listas. Solo se usó el estado en memoria de /trial.');
  await send('Browser.close').catch(() => {});
} finally {
  socket?.close();
  chrome?.kill();
  vite.kill();
  const target = resolve(profile);
  if (target.startsWith(resolve(tmpdir()) + '\\') || target.startsWith(resolve(tmpdir()) + '/')) {
    try {
      rmSync(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      // Chrome puede tardar en soltar el perfil temporal.
    }
  }
}
