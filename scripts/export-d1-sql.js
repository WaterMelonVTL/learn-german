import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const args = process.argv.slice(2);
const getArg = (name) => {
  const idx = args.indexOf(`--${name}`);
  if (idx === -1) {
    return null;
  }
  return args[idx + 1] ?? null;
};

const defaultDbPath = path.resolve(
  ".wrangler/state/v3/d1/miniflare-D1DatabaseObject/e987a51ee0324fbd74f030eccca7a3a03f2607b523faa961f631889468c58b76.sqlite"
);
const dbPath = path.resolve(getArg("db") ?? defaultDbPath);
const outPath = path.resolve(getArg("out") ?? "data/local-to-main.sql");

if (!fs.existsSync(dbPath)) {
  console.error(`Local DB not found: ${dbPath}`);
  console.error("Pass --db <path> to point at the local sqlite file.");
  process.exit(1);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });

const db = new Database(dbPath, { readonly: true, fileMustExist: true });
const out = fs.createWriteStream(outPath, { encoding: "utf8" });

const writeLine = (line = "") => {
  out.write(`${line}\n`);
};

const sqlValue = (value) => {
  if (value === null || value === undefined) {
    return "NULL";
  }
  if (Buffer.isBuffer(value)) {
    return `X'${value.toString("hex")}'`;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "NULL";
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value === "boolean") {
    return value ? "1" : "0";
  }
  return `'${String(value).replace(/'/g, "''")}'`;
};

writeLine("PRAGMA foreign_keys=OFF;");

const tables = db
  .prepare(
    "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
  )
  .all();

for (const table of tables) {
  if (table.sql) {
    writeLine(table.sql.trim().replace(/;?$/, ";"));
  }
}

for (const table of tables) {
  const rows = db.prepare(`SELECT * FROM "${table.name}"`).all();
  if (rows.length === 0) {
    continue;
  }

  const columns = Object.keys(rows[0]);
  const columnList = columns.map((col) => `"${col}"`).join(", ");

  for (const row of rows) {
    const values = columns.map((col) => sqlValue(row[col])).join(", ");
    writeLine(`INSERT INTO "${table.name}" (${columnList}) VALUES (${values});`);
  }
}

out.end(() => {
  db.close();
  console.log(`SQL export written to ${outPath}`);
});
