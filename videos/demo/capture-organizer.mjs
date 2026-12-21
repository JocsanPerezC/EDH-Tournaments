// Captura componentes reales. No autentica cuentas ni permite tráfico externo.
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const project = dirname(fileURLToPath(import.meta.url));
const app = resolve(project, '../..');
const assets = join(project, 'assets/organizer');
mkdirSync(join(assets, 'fonts'), { recursive: true });
for (const [source, target] of [
  ['public/edh-tournaments-icon.svg', 'logo.svg'],
  ['public/edh-bg-pattern.svg', 'pattern.svg'],
  ['node_modules/gsap/dist/gsap.min.js', 'gsap.min.js'],
  [
    'node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2',
    'fonts/fredoka.woff2',
  ],
])
  copyFileSync(join(app, source), join(assets, target));

// loadEnv de Vite da prioridad a estas variables vacías; no se editan archivos .env.
for (const key of [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'VITE_TURNSTILE_SITE_KEY',
  'VITE_GOOGLE_CLIENT_ID',
])
  process.env[key] = '';

// La configuración existente resuelve el alias @ desde process.cwd().
process.chdir(app);
const { createServer } = await import(
  pathToFileURL(join(app, 'node_modules/vite/dist/node/index.js'))
);
const vite = await createServer({
  root: app,
  server: {
    host: '127.0.0.1',
    port: 0,
    open: false,
    hmr: false,
    watch: { ignored: ['**/videos/**'] },
  },
});
const profile = mkdtempSync(join(tmpdir(), 'edh-organizer-film-'));
const delay = (ms) => new Promise((done) => setTimeout(done, ms));

let chrome;
let socket;

try {
  await vite.listen();
  const port = vite.httpServer.address().port;
  const base = `http://127.0.0.1:${port}`;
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
  let serial = 0;
  const calls = new Map();
  const blocked = [];
  const send = (method, params = {}, sessionId) =>
    new Promise((done, reject) => {
      const id = ++serial;
      const timer = setTimeout(() => {
        calls.delete(id);
        reject(new Error(`Tiempo agotado: ${method}`));
      }, 30000);
      calls.set(id, { done, reject, timer });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Fetch.requestPaused') {
      const url = new URL(message.params.request.url);
      const local = url.origin === base;
      if (!local) blocked.push(url.origin);
      void send(
        local ? 'Fetch.continueRequest' : 'Fetch.failRequest',
        {
          requestId: message.params.requestId,
          ...(local ? {} : { errorReason: 'BlockedByClient' }),
        },
        message.sessionId,
      ).catch(() => {});
    }
    const call = calls.get(message.id);
    if (!call) return;
    calls.delete(message.id);
    clearTimeout(call.timer);
    if (message.error) call.reject(new Error(message.error.message));
    else call.done(message.result);
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  const evaluate = async (expression) => {
    const response = await page('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (response.exceptionDetails)
      throw new Error(
        response.exceptionDetails.exception?.description || response.exceptionDetails.text,
      );
    return response.result.value;
  };
  const waitFor = async (expression) => {
    for (let attempt = 0; attempt < 180; attempt++) {
      if (await evaluate(`Boolean(${expression})`)) return;
      await delay(100);
    }
    throw new Error(`No apareció: ${expression}`);
  };
  const rect = (selector) =>
    evaluate(`(() => {
    const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  })()`);
  const scenes = {};
  let current;
  const scene = (id, duration) => {
    current = scenes[id] = { id, duration, frames: [], targets: {} };
  };
  const shot = async (name, at) => {
    await evaluate('document.fonts.ready.then(() => true)');
    await delay(45);
    const { data } = await page('Page.captureScreenshot', { format: 'png' });
    const file = `${current.id}-${name}.png`;
    writeFileSync(join(assets, file), Buffer.from(data, 'base64'));
    current.frames.push({ file, at });
    console.log(`Captura real: ${file}`);
  };
  const click = async (selector) => {
    const r = await rect(selector);
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    await page('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
    await page('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
  };
  const replace = async (selector, value) => {
    await evaluate(
      `document.querySelector(${JSON.stringify(selector)}).focus(); document.querySelector(${JSON.stringify(selector)}).select()`,
    );
    await page('Input.insertText', { text: value });
    await delay(100);
  };

  const target = async (key, selector) => {
    current.targets[key] = await rect(selector);
    return selector;
  };
  let buttonSerial = 0;
  const button = async (text, scope = '') => {
    const key = 'video-' + ++buttonSerial;
    await evaluate(`(() => {
      const root = ${scope ? 'document.querySelector(' + JSON.stringify(scope) + ')' : 'document'};
      const el = [...root.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)});
      if (!el || el.disabled) throw new Error('Botón no disponible: ' + ${JSON.stringify(text)});
      el.dataset.captureButton = ${JSON.stringify(key)};
    })()`);
    return '[data-capture-button="' + key + '"]';
  };
  const scroll = async (selector) => {
    await evaluate(
      `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`,
    );
    await delay(120);
  };
  const go = async (suffix) => {
    const selector = await evaluate(`(() => {
      document.querySelectorAll('[data-capture-link]').forEach(el=>el.removeAttribute('data-capture-link'));
      const a = [...document.querySelectorAll('a')].find(a => a.getAttribute('href')?.endsWith(${JSON.stringify(suffix)}));
      if (!a) throw new Error('Enlace no encontrado: ' + ${JSON.stringify(suffix)});
      a.dataset.captureLink = 'next';
      return '[data-capture-link="next"]';
    })()`);
    await click(selector);
    await delay(200);
  };
  await page('Page.enable');
  await page('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  await page('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 640,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await page('Page.addScriptToEvaluateOnNewDocument', {
    source:
      "localStorage.clear();localStorage.setItem('torneos-tcg.language','es');localStorage.setItem('torneos-tcg.reduce-motion','1');localStorage.setItem('torneos-tcg.tournaments.v1','[]');",
  });
  await page('Page.navigate', { url: base + '/videos/demo/organizer-fixture.html' });
  await waitFor("document.querySelector('input[name=email]')");
  await evaluate('document.fonts.ready.then(()=>true)');
  await delay(300);

  scene('login', 8);
  await replace('input[name=password]', 'SoloDemostracion2026!');
  await evaluate('document.activeElement.blur()');
  await scroll('input[name=email]');
  await target('email', 'input[name=email]');
  await target('login', '.auth-submit');
  await shot('empty', 0);
  await click('input[name=email]');
  await shot('focus', 0.8);
  const email = 'organizador@example.com';
  for (let i = 0; i < email.length; i += 3) {
    await page('Input.insertText', { text: email.slice(i, i + 3) });
    await shot('email-' + i, 1.15 + i * 0.07);
  }
  if (!(await evaluate("document.querySelector('input[name=password]').type === 'password'")))
    throw new Error('La contraseña no está enmascarada.');
  await click('.auth-submit');
  await waitFor("document.querySelector('.organizer-dashboard')");
  await shot('dashboard', 5.15);

  scene('create', 16);
  await target('newTournament', 'a[href="/tournaments/new"]');
  await shot('dashboard', 0);
  await go('/tournaments/new');
  await waitFor("document.querySelector('#tournament-name')");
  for (const [key, selector] of Object.entries({
    name: '#tournament-name',
    format: '#tournament-format',
    rounds: '#rounds',
    players: '#maxPlayers',
    tables: '#maxTables',
  }))
    await target(key, selector);
  await shot('empty', 0.75);
  await click('#tournament-name');
  await shot('focus', 1.9);
  const name = 'Commander de sábado';
  for (let i = 0; i < name.length; i++) {
    await page('Input.insertText', { text: name[i] });
    await shot('name-' + String(i + 1).padStart(2, '0'), 2.25 + i * 0.105);
  }
  await click('#tournament-format');
  await shot('format', 4.6);
  await replace('#rounds', '1');
  await shot('rounds', 6.1);
  await replace('#maxPlayers', '8');
  await shot('players', 7.4);
  await evaluate('document.activeElement.blur()');
  await shot('review', 8.5);
  const before = await evaluate('window.scrollY');
  await scroll('.new-tournament-form__actions');
  const after = await evaluate('window.scrollY');
  for (let i = 1; i <= 18; i++) {
    await evaluate(`window.scrollTo(0,${before + ((after - before) * i) / 18})`);
    await shot('scroll-' + i, 9.3 + i * 0.03);
  }
  await target('create', '.new-tournament-form__actions button:last-child');
  await shot('ready', 10);
  await click('.new-tournament-form__actions button:last-child');
  await waitFor(
    "document.querySelector('.new-tournament-form__actions button:last-child')?.textContent.includes('Torneo creado')",
  );
  await shot('success', 11.7);
  await waitFor("document.querySelector('.overview')");
  await evaluate('window.scrollTo(0,0)');
  await delay(200);
  await shot('overview', 13.1);

  scene('players', 9);
  await go('/players');
  await waitFor("document.querySelector('.players-ledger')");
  const add = await button('Agregar jugadores');
  await target('add', add);
  await shot('empty', 0);
  await click(add);
  await waitFor("document.querySelector('textarea[name=names]')");
  await target('names', 'textarea[name=names]');
  const addSubmit = await button('Agregar jugadores', '[role=dialog]');
  await target('confirm', addSubmit);
  await shot('modal', 1.1);
  await click('textarea[name=names]');
  const names = [
    'Ana Vega',
    'Bruno Mora',
    'Carla Solís',
    'Diego Rojas',
    'Elena Ruiz',
    'Felipe León',
    'Gabriela Soto',
    'Hugo Castro',
  ];
  for (let i = 0; i < names.length; i++) {
    await page('Input.insertText', { text: (i ? '\n' : '') + names[i] });
    await shot('names-' + i, 1.8 + i * 0.29);
  }
  await click(addSubmit);
  await delay(200);
  await shot('list', 5.15);
  if (
    (await evaluate(
      "JSON.parse(localStorage.getItem('torneos-tcg.tournaments.v1'))[0].players.length",
    )) !== 8
  )
    throw new Error('Faltan jugadores.');

  scene('rounds', 11);
  await go('/rounds');
  await waitFor("document.querySelector('.rounds-deck')");
  const generate = await button('Generar siguiente ronda');
  await target('generate', generate);
  await shot('empty', 0);
  await click(generate);
  await waitFor("document.querySelector('.round-sheet')");
  await scroll('.rounds-deck__tables');
  await delay(200);
  await shot('tables', 1.55);
  const start = await button('Iniciar ronda');
  await target('start', start);
  await click(start);
  await delay(150);
  await shot('active', 8);

  scene('results', 25);
  await shot('active', 0);
  for (let i = 0; i < 2; i++) {
    const table = '.game-table:nth-child(' + (i + 1) + ')';
    const offset = i === 0 ? 0 : 7.0;
    const quick = table + ' .pod-quick__option:first-child';
    await scroll(quick);
    await target('winner' + i, quick);
    await shot('table-' + i, offset + 0.7);
    await click(quick);
    await shot('winner-' + i, offset + 1.5);
    const points = table + ' input[name^="points-"]';
    await target('points' + i, points);
    await replace(points, '5');
    await shot('points-' + i, offset + 2.7);
    const save = table + ' .pod-form__save';
    await scroll(save);
    await target('save' + i, save);
    await shot('ready-' + i, offset + 4);
    await click(save);
    await delay(250);
    await shot('saved-' + i, offset + 5.7);
  }
  const end = await button('Terminar ronda');
  await scroll(end);
  await target('end', end);
  await shot('end-ready', 13.4);
  await click(end);
  await waitFor("document.querySelector('[role=dialog]')");
  const endConfirm = await button('Terminar ronda', '[role=dialog]');
  await target('endConfirm', endConfirm);
  await shot('end-modal', 14.2);
  await click(endConfirm);
  await delay(200);
  await shot('completed', 15.5);
  await go('/settings');
  await waitFor("document.querySelector('.settings-desk')");
  const finish = await button('Finalizar torneo');
  await scroll(finish);
  await target('finish', finish);
  await shot('settings', 17.7);
  await click(finish);
  await waitFor("document.querySelector('[role=dialog]')");
  const finishConfirm = await button('Finalizar torneo', '[role=dialog]');
  await target('finishConfirm', finishConfirm);
  await shot('finish-modal', 20.1);
  await click(finishConfirm);
  await delay(200);
  await shot('finished', 22.1);

  scene('standings', 13);
  await go('/standings');
  await waitFor("document.querySelector('.standings-podium')");
  await delay(4500);
  await evaluate('window.scrollTo(0,0)');
  await delay(100);
  current.podium = await evaluate(
    "[...document.querySelectorAll('.standings-podium__place')].map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};})",
  );
  await shot('podium', 0);
  const top = await evaluate('window.scrollY');
  await scroll('.standings-table');
  const bottom = await evaluate('window.scrollY');
  for (let i = 1; i <= 12; i++) {
    await evaluate(`window.scrollTo(0,${top + ((bottom - top) * i) / 12})`);
    await shot('scroll-' + i, 4.9 + i * 0.035);
  }
  current.rows = await evaluate(
    "[...document.querySelectorAll('table tbody tr')].map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};})",
  );
  await shot('table', 5.5);
  const tournament = await evaluate(
    "JSON.parse(localStorage.getItem('torneos-tcg.tournaments.v1'))[0]",
  );
  if (
    tournament.status !== 'finalizado' ||
    tournament.players.length !== 8 ||
    tournament.rounds[0].status !== 'completada' ||
    tournament.rounds[0].pods.some((p) => p.results?.length !== 4)
  )
    throw new Error('El recorrido local está incompleto.');
  const capture = {
    width: 1440,
    height: 640,
    scenes,
    tournament,
    blockedOrigins: [...new Set(blocked)],
    isolation:
      'Supabase desactivado, autenticación simulada del muestrario, navegador temporal y red limitada a localhost.',
  };
  writeFileSync(join(assets, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  writeFileSync(
    join(assets, 'capture.js'),
    'window.ORGANIZER_CAPTURE = ' +
      JSON.stringify(capture) +
      ';\nwindow.CREATE_CAPTURE=window.ORGANIZER_CAPTURE.scenes.create;\n',
  );
  console.log(
    'Verificado: login de demostración y torneo completo en entorno aislado, sin escrituras remotas.',
  );
  await send('Browser.close').catch(() => {});
} finally {
  socket?.close();
  chrome?.kill();
  await vite.close();
  const target = resolve(profile);
  if (target.startsWith(resolve(tmpdir()) + '\\') || target.startsWith(resolve(tmpdir()) + '/')) {
    try {
      rmSync(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      /* Chrome puede tardar en cerrar el perfil temporal. */
    }
  }
}
