import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Client } = pg;

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

async function main() {
  const force = process.argv.includes("--force");
  loadEnvFile();

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error(
      "ERRO: DATABASE_URL não está definida no ambiente nem no arquivo .env.",
    );
    process.exit(1);
  }

  const sqlPath = path.resolve(process.cwd(), "prisma", "schema.sql");
  if (!fs.existsSync(sqlPath)) {
    console.error(`ERRO: arquivo SQL não encontrado em ${sqlPath}`);
    process.exit(1);
  }

  const sql = fs.readFileSync(sqlPath, "utf8").replace(/^\uFEFF/, "");
  if (!sql.trim()) {
    console.error("ERRO: prisma/schema.sql está vazio.");
    process.exit(1);
  }

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 10000,
  });

  try {
    await client.connect();
    const existing = await client.query(`SELECT to_regclass('"User"') AS tbl`);
    if (existing.rows[0]?.tbl && !force) {
      console.log(
        `Schema já inicializado (tabela "User" encontrada). Nada foi alterado. Use --force apenas se souber o que está fazendo.`,
      );
      const tablesRes = await client.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY table_name",
      );
      console.log(
        `Tabelas existentes (${tablesRes.rows.length}): ${tablesRes.rows.map((r) => r.table_name).join(", ")}`,
      );
      return;
    }

    const schemaRes = await client.query("SELECT current_schema() AS sch");
    const currentSchema = schemaRes.rows[0]?.sch;
    const effectiveSql =
      currentSchema === "public"
        ? sql.replace(/^\s*CREATE SCHEMA IF NOT EXISTS "public";\s*$/gm, "")
        : sql;

    console.log("Aplicando prisma/schema.sql em transação...");
    await client.query("BEGIN");
    try {
      await client.query(effectiveSql);
      await client.query("COMMIT");
    } catch (sqlErr) {
      await client.query("ROLLBACK").catch(() => {});
      throw sqlErr;
    }

    const tablesRes = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY table_name",
    );
    const tables = tablesRes.rows.map((r) => r.table_name);
    console.log(
      `Schema aplicado com sucesso! Tabelas (${tables.length}): ${tables.join(", ")}`,
    );
  } catch (err) {
    console.error("FALHA AO APLICAR prisma/schema.sql:");
    console.error(`  code: ${err?.code || "(sem código)"}`);
    console.error(`  message: ${err?.message || String(err)}`);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}

main();
