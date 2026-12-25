import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Client } = pg;

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return false;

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
  return true;
}

function describeConnectionTarget(connectionString) {
  try {
    const url = new URL(connectionString);
    const socketHost = url.searchParams.get("host");
    const host = socketHost || url.hostname || "(vazio)";
    const port = url.port || (socketHost ? "unix-socket" : "5432");
    const database = url.pathname.replace(/^\//, "") || "(padrão)";
    const schema = url.searchParams.get("schema") || "public";
    const sslmode = url.searchParams.get("sslmode") || "(não definido)";
    return {
      protocol: url.protocol.replace(/:$/, ""),
      user: url.username ? decodeURIComponent(url.username) : "(não definido)",
      host,
      port,
      database,
      schema,
      sslmode,
      viaUnixSocket: Boolean(socketHost) || host.startsWith("/"),
    };
  } catch {
    return {
      protocol: "(URL não padrão)",
      user: "(oculto)",
      host: "(não foi possível parsear)",
      port: "-",
      database: "-",
      schema: "-",
      sslmode: "-",
      viaUnixSocket: false,
    };
  }
}

async function main() {
  const fromEnv = process.env.DATABASE_URL !== undefined;
  const loadedDotEnv = loadEnvFile();
  const source = fromEnv
    ? "process.env (shell/cPanel)"
    : loadedDotEnv && process.env.DATABASE_URL
      ? ".env"
      : "ausente";

  const connectionString = process.env.DATABASE_URL;
  console.log("=== Diagnóstico de conexão PostgreSQL (pg) ===");
  console.log(`Node.js: ${process.version}`);
  console.log(`Origem DATABASE_URL: ${source}`);

  if (!connectionString) {
    console.error(
      "ERRO: DATABASE_URL não está definida no ambiente nem no arquivo .env.",
    );
    process.exit(1);
  }

  const target = describeConnectionTarget(connectionString);
  console.log(`Tipo: ${target.viaUnixSocket ? "Unix Socket" : "TCP"}`);
  console.log(`Usuário: ${target.user}`);
  console.log(`Host/Socket: ${target.host}`);
  console.log(`Porta: ${target.port}`);
  console.log(`Banco: ${target.database}`);
  console.log(`Schema (param): ${target.schema}`);
  console.log(`sslmode: ${target.sslmode}`);

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 10000,
  });

  try {
    await client.connect();
    const ping = await client.query(
      "SELECT 1 AS ok, current_database() AS db, current_user AS usr, current_schema() AS sch, version() AS pg_version",
    );
    const row = ping.rows[0];
    console.log("\nConexão OK!");
    console.log(`  ok: ${row.ok}`);
    console.log(`  current_database: ${row.db}`);
    console.log(`  current_user: ${row.usr}`);
    console.log(`  current_schema: ${row.sch}`);
    console.log(`  versão: ${String(row.pg_version).split(",")[0]}`);

    const tablesRes = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY table_name",
    );
    const tables = tablesRes.rows.map((r) => r.table_name);
    console.log(
      `\nTabelas no schema '${row.sch}' (${tables.length}): ${tables.length ? tables.join(", ") : "(nenhuma tabela ainda)"}`,
    );
  } catch (err) {
    console.error("\nFALHA AO CONECTAR VIA pg:");
    console.error(`  code: ${err?.code || "(sem código)"}`);
    console.error(`  message: ${err?.message || String(err)}`);
    console.error("\nDicas de diagnóstico:");
    if (fromEnv) {
      console.error(
        "  - DATABASE_URL veio de process.env (shell ou painel cPanel), sobrescrevendo o .env.",
      );
      console.error(
        "    Verifique as variáveis cadastradas em Setup Node.js App no cPanel.",
      );
    }
    if (target.host === "localhost") {
      console.error(
        "  - Tente trocar 'localhost' por '127.0.0.1' (TCP) ou '?host=/var/run/postgresql' (socket).",
      );
    }
    console.error(
      "  - Se o servidor local não usa TLS, experimente adicionar '?sslmode=disable' (ou '&sslmode=disable').",
    );
    console.error(
      "  - Se houver senha com caracteres especiais, garanta URL-encoding na DATABASE_URL.",
    );
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}

main();
