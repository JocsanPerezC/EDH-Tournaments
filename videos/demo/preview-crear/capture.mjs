// Captura componentes reales. No autentica cuentas ni permite tráfico externo.
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const project = dirname(fileURLToPath(import.meta.url));
const app = resolve(project, '../../..');
const assets = join(project, 'assets');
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
  server: { host: '127.0.0.1', port: 0, open: false },
});
const profile = mkdtempSync(join(tmpdir(), 'edh-create-preview-'));
const delay = (ms) => new Promise((done) => setTimeout(done, ms));

// Escribe los estados capturados en clips HTML editables y agrupados por acción.
function writeCaptureCompositions(frames) {
  const groups = [
    ['typing', 0, 4.6],
    ['setup', 4.6, 9.33],
    ['scroll', 9.33, 10],
    ['confirm', 10, 16],
  ];
  for (const [name, start, end] of groups) {
    const duration = Number((end - start).toFixed(6));
    const markup = frames
      .flatMap((frame, index) => {
        if (frame.at < start || frame.at >= end) return [];
        const localStart = Number((frame.at - start).toFixed(6));
        const localDuration = Number(
          (Math.min(frames[index + 1]?.at ?? 16, end) - frame.at).toFixed(6),
        );
        return [
          `<div id="shot-${index}" class="clip screen-frame" data-start="${localStart}" data-duration="${localDuration}" data-track-index="0" data-track-kind="graphics"><img class="capture" src="assets/${frame.file}" alt="Estado real de la creación del torneo" /></div>`,
        ];
      })
      .join('\n');
    const html = `<template>\n<style>#root { position: absolute; inset: 0; width: 1440px; height: 640px; overflow: hidden; }</style>\n<div id="root" data-composition-id="capture-${name}" data-duration="${duration}" data-width="1440" data-height="640">\n${markup}\n</div>\n<script>\nconst tl = gsap.timeline({ paused: true });\ntl.to({}, { duration: ${duration} });\nwindow.__timelines = window.__timelines || {};\nwindow.__timelines['capture-${name}'] = tl;\n</script>\n</template>\n`;
    writeFileSync(join(project, 'compositions', `capture-${name}.html`), html);
  }
}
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
  const frames = [];
  const targets = {};
  const shot = async (name, at) => {
    await evaluate('document.fonts.ready.then(() => true)');
    await delay(45);
    const { data } = await page('Page.captureScreenshot', { format: 'png' });
    const file = `create-${name}.png`;
    writeFileSync(join(assets, file), Buffer.from(data, 'base64'));
    frames.push({ file, at });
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
      "localStorage.clear(); localStorage.setItem('torneos-tcg.language','es'); localStorage.setItem('torneos-tcg.reduce-motion','1'); localStorage.setItem('torneos-tcg.tournaments.v1','[]');",
  });
  await page('Page.navigate', { url: `${base}/videos/demo/preview-crear/fixture.html` });
  await waitFor("document.querySelector('#tournament-name')");
  await delay(500);
  targets.name = await rect('#tournament-name');
  targets.format = await rect('#tournament-format');
  targets.rounds = await rect('#rounds');
  targets.players = await rect('#maxPlayers');
  targets.tables = await rect('#maxTables');
  await shot('empty', 0);
  await click('#tournament-name');
  await shot('focus', 1.9);
  const name = 'Commander de sábado';
  for (let i = 0; i < name.length; i++) {
    await page('Input.insertText', { text: name[i] });
    await shot(`name-${String(i + 1).padStart(2, '0')}`, 2.25 + i * 0.105);
  }
  await click('#tournament-format');
  await shot('format', 4.6);
  await replace('#rounds', '1');
  await shot('rounds', 6.1);
  await replace('#maxPlayers', '8');
  await shot('players', 7.4);
  const actual = await evaluate(
    "({ rounds:document.querySelector('#rounds').value, players:document.querySelector('#maxPlayers').value, tables:document.querySelector('#maxTables').value })",
  );
  if (actual.rounds !== '1' || actual.players !== '8' || actual.tables !== '2')
    throw new Error('La configuración capturada no coincide con el guion.');
  await evaluate('document.activeElement.blur()');
  await shot('review', 8.5);
  const startScroll = await evaluate('window.scrollY');
  await evaluate(
    "document.querySelector('.new-tournament-form__actions').scrollIntoView({block:'center',behavior:'instant'})",
  );
  const endScroll = await evaluate('window.scrollY');
  for (let i = 1; i <= 18; i++) {
    await evaluate(`window.scrollTo(0, ${startScroll + ((endScroll - startScroll) * i) / 18})`);
    await shot(`scroll-${i}`, 9.3 + i * 0.03);
  }
  targets.create = await rect('.new-tournament-form__actions button:last-child');
  await shot('ready', 10.0);
  await click('.new-tournament-form__actions button:last-child');
  await waitFor(
    "document.querySelector('.new-tournament-form__actions button:last-child')?.textContent.includes('Torneo creado')",
  );
  await shot('success', 11.7);
  await waitFor("document.querySelector('.overview')");
  await evaluate('window.scrollTo(0,0)');
  await delay(300);
  await shot('overview', 13.1);
  const tournament = await evaluate(
    "JSON.parse(localStorage.getItem('torneos-tcg.tournaments.v1'))[0]",
  );
  if (
    tournament.name !== name ||
    tournament.plannedRounds !== 1 ||
    tournament.maxPlayers !== 8 ||
    tournament.maxTables !== 2
  )
    throw new Error('El torneo local creado no coincide con el formulario.');
  const capture = {
    width: 1440,
    height: 640,
    duration: 16,
    frames,
    targets,
    blockedOrigins: [...new Set(blocked)],
    isolation:
      'Supabase desactivado; sesión ficticia del muestrario; perfil temporal; red limitada a localhost.',
  };
  writeFileSync(join(assets, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  writeFileSync(
    join(assets, 'capture.js'),
    `window.CREATE_CAPTURE = ${JSON.stringify(capture)};\n`,
  );
  writeCaptureCompositions(frames);
  console.log('Verificado: torneo ficticio creado localmente, sin peticiones a producción.');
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
