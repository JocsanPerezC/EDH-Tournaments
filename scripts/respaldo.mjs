/**
 * Copia de seguridad de la base y las imágenes, fuera del repositorio. Solo lee: no cambia nada en
 * Supabase. Requiere `npx supabase login` una vez. Uso: `npm run respaldo` (ver docs/respaldos.md).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { restoreSql, testRestore } from './respaldo-restaurar.mjs';

const PROJECT = 'efxqjxrxoryakoipovtn';
const FOLDER = join(homedir(), 'EDH-respaldos');

/** Consulta de solo lectura con la herramienta oficial de Supabase. */
function query(sql) {
  const temp = mkdtempSync(join(tmpdir(), 'edh-respaldo-'));
  try {
    const file = join(temp, 'consulta.sql');
    writeFileSync(file, sql);
    const command = `npx -y supabase db query --remote=${PROJECT} --read-only --agent no --output-format json --file "${file}"`;
    const output = execFileSync(command, {
      shell: true,
      encoding: 'utf8',
      maxBuffer: 512 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return JSON.parse(output);
  } finally {
    rmSync(temp, { recursive: true });
  }
}

/** Todas las tablas de la app, más las cuentas y su forma de entrar. */
const TABLES = `
select n.nspname as schema, c.relname as name, json_agg(json_build_object(
  'name', a.attname,
  'type', format_type(a.atttypid, a.atttypmod),
  'generated', a.attgenerated <> '',
  'counter', pg_get_serial_sequence(format('%I.%I', n.nspname, c.relname), a.attname) is not null
) order by a.attnum) as columns
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
where c.relkind = 'r'
  and (n.nspname = 'public' or (n.nspname = 'auth' and c.relname in ('users', 'identities')))
group by 1, 2 order by 1, 2`;

/** Una sola consulta: todas las tablas quedan del mismo instante, aunque alguien esté jugando. */
const dataSql = (tables) =>
  `select json_build_object(${tables
    .map(
      ({ schema, name }) =>
        `'${schema}.${name}', (select coalesce(json_agg(t), '[]') from "${schema}"."${name}" t)`,
    )
    .join(',\n')}) as data`;

async function downloadImages(folder) {
  const images = query('select bucket_id, name from storage.objects order by 1, 2');
  const failed = [];
  for (const { bucket_id: bucket, name } of images) {
    const target = resolve(folder, bucket, name);
    if (!target.startsWith(resolve(folder) + sep)) throw new Error(`Ruta inválida: ${name}`);
    const path = [bucket, ...name.split('/')].map(encodeURIComponent).join('/');
    const response = await fetch(`https://${PROJECT}.supabase.co/storage/v1/object/public/${path}`);
    if (!response.ok) {
      failed.push(`${bucket}/${name}`);
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, Buffer.from(await response.arrayBuffer()));
  }
  return { total: images.length, failed };
}

const summary = (data, tested) =>
  `  ${data['auth.users'].length} cuentas, ${data['public.tournaments'].length} torneos, ${tested.rows} filas
  Restaurada en una base de prueba: todo coincide (${tested.references} relaciones revisadas)`;

async function backup() {
  const name = new Date().toLocaleString('sv').replace(' ', '_').replaceAll(':', '-');
  // Se llama «-incompleta» hasta probarla: solo una copia que se puede restaurar queda con su nombre.
  const partial = join(FOLDER, `${name}-incompleta`);
  mkdirSync(partial, { recursive: true });

  console.log('Leyendo la base…');
  const tables = query(TABLES);
  const { data } = query(dataSql(tables))[0];
  const sql = restoreSql(tables, data);
  writeFileSync(join(partial, 'datos.json'), JSON.stringify({ tables, data }));
  writeFileSync(join(partial, 'restaurar.sql'), sql);

  console.log('Descargando las imágenes…');
  const images = await downloadImages(join(partial, 'imagenes'));

  console.log('Probando que se pueda restaurar…');
  const tested = await testRestore({ sql, tables, data });

  const folder = join(FOLDER, name);
  renameSync(partial, folder);
  console.log(`\nCopia lista: ${folder}\n${summary(data, tested)}
  ${images.total - images.failed.length} de ${images.total} imágenes

Contiene correos y contraseñas cifradas: no la compartas ni la subas a un sitio público.`);
  if (images.failed.length)
    throw new Error(`No se pudieron descargar:\n  ${images.failed.join('\n  ')}`);
}

/** Vuelve a probar una copia guardada, por ejemplo con las migraciones de hoy. */
async function check(folder) {
  const { tables, data } = JSON.parse(readFileSync(join(folder, 'datos.json'), 'utf8'));
  const sql = readFileSync(join(folder, 'restaurar.sql'), 'utf8');
  console.log(`La copia sirve:\n${summary(data, await testRestore({ sql, tables, data }))}`);
}

const [option, folder] = process.argv.slice(2);
try {
  if (option === '--probar' && folder) await check(folder);
  else if (option) throw new Error('Uso: npm run respaldo [-- --probar <carpeta>]');
  else await backup();
} catch (error) {
  // Solo el mensaje: el error completo de la base puede traer datos de las cuentas.
  console.error(`\n${error.message.slice(0, 600)}`);
  process.exitCode = 1;
}
