/**
 * Convierte los datos de una copia en el SQL que los devuelve a una base, y lo prueba en un Postgres
 * en memoria con todas las migraciones del repo. Lo usa `scripts/respaldo.mjs`.
 */
const TAG = '$respaldo$';
const ident = (name) => `"${name.replaceAll('"', '""')}"`;
const table = ({ schema, name }) => `${ident(schema)}.${ident(name)}`;
const literal = (text) => {
  if (text.includes(TAG)) throw new Error('Un dato contiene el separador del respaldo.');
  return `${TAG}${text}${TAG}`;
};

/**
 * SQL de restauración, en una sola transacción: o entra todo o no entra nada. Se niega a correr si
 * la base ya tiene cuentas, para no pisar datos por error.
 */
export function restoreSql(tables, data) {
  const publicTables = tables.filter((item) => item.schema === 'public');
  const inserts = tables.map((item) => {
    const columns = item.columns
      .filter((column) => !column.generated)
      .map(({ name }) => ident(name));
    const rows = JSON.stringify(data[`${item.schema}.${item.name}`]);
    return `insert into ${table(item)} (${columns.join(', ')}) overriding system value
select ${columns.join(', ')} from json_populate_recordset(null::${table(item)}, ${literal(rows)}::json);`;
  });
  // Los contadores siguen después del último número usado.
  const counters = tables.flatMap((item) =>
    item.columns
      .filter((column) => column.counter)
      .map(
        ({ name }) =>
          `select setval(pg_get_serial_sequence('${table(item)}', '${name}'), (select coalesce(max(${ident(name)}), 0) + 1 from ${table(item)}), false);`,
      ),
  );
  return `-- Restauración de EDH Tournaments. Cómo usarlo: docs/respaldos.md
begin;
do $$ begin
  if exists (select 1 from auth.users) then
    raise exception 'La base ya tiene cuentas: restaura solo en un proyecto nuevo.';
  end if;
end $$;
-- Sin disparadores: los datos entran tal como estaban.
set local session_replication_role = replica;
truncate ${publicTables.map(table).join(', ')};
${inserts.join('\n')}
${counters.join('\n')}
commit;
`;
}

/** Deja el sustituto de Auth de las pruebas con las mismas columnas que la base real. */
async function matchAuthTables(db, tables) {
  for (const item of tables.filter(({ schema }) => schema === 'auth')) {
    await db.exec(`create table if not exists ${table(item)} ()`);
    for (const { name, type } of item.columns)
      await db.exec(`alter table ${table(item)} add column if not exists ${ident(name)} ${type}`);
  }
}

/** Vuelve a crear cada llave foránea: falla si algún dato apunta a otro que no está. */
async function checkReferences(db) {
  const rows = await db.admin(`
    select conrelid::regclass::text as tabla, quote_ident(conname) as nombre,
      pg_get_constraintdef(oid) as regla
    from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace`);
  for (const { tabla, nombre, regla } of rows)
    await db.exec(
      `alter table ${tabla} drop constraint ${nombre}; alter table ${tabla} add constraint ${nombre} ${regla};`,
    );
  return rows.length;
}

/** Texto igual para objetos iguales: el orden de las claves de un `jsonb` no significa nada. */
const canonical = (value) =>
  JSON.stringify(value, (_, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  );

/** Filas comparables: sin las columnas que calcula la propia base y sin depender del orden. */
const comparable = ({ columns }, rows) => {
  const names = columns.filter((column) => !column.generated).map(({ name }) => name);
  return rows.map((row) => canonical(names.map((name) => row[name]))).sort();
};

/** Restaura en memoria y compara fila por fila con la copia. Falla si algo no coincide. */
export async function testRestore({ sql, tables, data }) {
  const { createDatabase } = await import('../tests/db/database.ts');
  const db = await createDatabase();
  try {
    await matchAuthTables(db, tables);
    await db.exec(sql);
    let total = 0;
    for (const item of tables) {
      const key = `${item.schema}.${item.name}`;
      const rows = await db.admin(
        `select coalesce(json_agg(t), '[]')::text as datos from ${table(item)} t`,
      );
      const restored = comparable(item, JSON.parse(rows[0].datos));
      const original = comparable(item, data[key]);
      if (restored.length !== original.length || restored.some((row, i) => row !== original[i]))
        throw new Error(`Los datos restaurados de ${key} no coinciden con la copia.`);
      total += restored.length;
    }
    return { rows: total, references: await checkReferences(db) };
  } finally {
    await db.close();
  }
}
