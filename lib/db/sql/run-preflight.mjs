#!/usr/bin/env node
/**
 * Préflight d'intégrité PNIGVS — lecture seule.
 * Refuse toute URL distante. N'imprime aucun secret ni donnée personnelle.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const url = process.env.DATABASE_URL ?? "";
if (!url) {
  console.error("DATABASE_URL locale de test obligatoire.");
  process.exit(2);
}

let parsed;
try {
  parsed = new URL(url);
} catch {
  console.error("DATABASE_URL illisible.");
  process.exit(2);
}

const host = parsed.hostname;
const local = host === "127.0.0.1" || host === "localhost" || host === "::1";
if (!local || /neon\.tech|amazonaws|render\.com/i.test(url)) {
  console.error("Refus: le préflight LOT 3 n'accepte qu'une base locale jetable.");
  process.exit(2);
}

const sqlPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "preflight-integrity.sql");
const raw = fs.readFileSync(sqlPath, "utf8");
const statements = [];
{
  let current = "";
  let inSingle = false;
  for (const line of raw.split("\n")) {
    if (!inSingle && line.trim().startsWith("--")) continue;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === "'" && line[i - 1] !== "\\") inSingle = !inSingle;
      if (ch === ";" && !inSingle) {
        const stmt = current.trim();
        if (stmt) statements.push(stmt);
        current = "";
      } else {
        current += ch;
      }
    }
    current += "\n";
  }
  if (current.trim()) statements.push(current.trim());
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const db = await client.query(
    "select current_database() as db, host(inet_server_addr()) as addr, inet_server_port() as port",
  );
  const meta = db.rows[0];
  if (meta.addr && meta.addr !== "127.0.0.1" && meta.addr !== "::1") {
    throw new Error("Refus: serveur non local.");
  }
  console.log(JSON.stringify({ target: { db: meta.db, addr: meta.addr, port: meta.port } }));

  const partner = await client.query("select to_regclass('public.partner_promotions') as t");
  const hasPartner = Boolean(partner.rows[0].t);
  const fileNameCol = await client.query(
    "select 1 from information_schema.columns where table_schema='public' and table_name='documents' and column_name='file_name'",
  );
  const hasFileName = fileNameCol.rows.length > 0;

  for (const statement of statements) {
    if (!hasPartner && /orphan\.partner_promotions/.test(statement)) {
      const check = statement.includes("published_by")
        ? "orphan.partner_promotions.published_by"
        : "orphan.partner_promotions.created_by";
      console.log(JSON.stringify({ check_id: check, finding_count: null, detail: "table absente" }));
      continue;
    }
    if (!hasFileName && /documents\.file_name_null/.test(statement)) {
      console.log(JSON.stringify({ check_id: "documents.file_name_null", finding_count: null, detail: "colonne absente" }));
      continue;
    }
    const result = await client.query(statement);
    if (result.rows.length === 0) continue;
    if (result.rows[0].check_id) {
      for (const row of result.rows) {
        console.log(JSON.stringify(row));
      }
    } else {
      console.log(JSON.stringify({ duplicate_code_rows: result.rows }));
    }
  }
} finally {
  await client.end();
}
