// Espera las revisiones de GitHub y Vercel de un commit ya subido y resume el resultado.
// Uso: node scripts/verificar-publicacion.mjs [commit] [--espera <segundos>]
import { execFileSync } from 'node:child_process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const args = process.argv.slice(2);
const waitIndex = args.indexOf('--espera');
const seconds = waitIndex < 0 ? 100 : Number(args.splice(waitIndex, 2)[1]);
if (!Number.isFinite(seconds)) throw new Error('--espera necesita un número de segundos');

const sha = git('rev-parse', args[0] ?? 'HEAD');
const repo = git('remote', 'get-url', 'origin').match(/github\.com[:/](.+?)(?:\.git)?$/)?.[1];
if (!repo) throw new Error('El remoto origin no es de GitHub');

async function api(path) {
  const response = await fetch(`https://api.github.com/repos/${repo}/commits/${sha}/${path}`);
  if (!response.ok) throw new Error(`GitHub respondió ${response.status} en ${path}`);
  return response.json();
}

/** Revisiones de GitHub Actions y estados externos (Vercel); `null` = todavía en curso. */
async function results() {
  const [checks, status] = await Promise.all([api('check-runs?per_page=100'), api('status')]);
  return [
    ...checks.check_runs.map((run) => [run.name, run.conclusion]),
    ...status.statuses.map((item) => [item.context, item.state === 'pending' ? null : item.state]),
  ];
}

const deadline = Date.now() + seconds * 1000;
let list = await results();
// Al principio la lista puede venir incompleta: se espera a que estén Actions y Vercel.
const finished = () =>
  list.some(([name]) => name.startsWith('Formato')) &&
  list.some(([name]) => name === 'Vercel') &&
  list.every(([, result]) => result);
while (!finished() && Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  list = await results();
}

console.log(`${sha.slice(0, 7)} en ${repo}`);
for (const [name, result] of list) console.log(`  ${result ?? 'en curso'}: ${name}`);
const failed = list.some(
  ([, result]) => result && !['success', 'neutral', 'skipped'].includes(result),
);
if (failed) {
  console.log('Resultado: falló');
  process.exitCode = 1;
} else if (finished()) console.log('Resultado: correcto');
else {
  console.log('Resultado: sin terminar; vuelve a correrlo');
  process.exitCode = 2;
}
