import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(
  "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create schema storage;create table storage.buckets(id text primary key,name text,public bool,file_size_limit int,allowed_mime_types text[])",
);
await db.exec(
  readFileSync("supabase/migrations/202612200001_drive.sql", "utf8"),
);
const u = "'00000000-0000-4000-a000-000000000001'";
await db.exec(
  "insert into auth.users values(" + u + "); set role service_role",
);
await db.exec("select drive_grant(" + u + "," + u + ",'owner')");
await assert.rejects(
  db.exec("select drive_grant(" + u + "," + u + ",'owner')"),
);
await db.exec(
  "select drive_save(" +
    u +
    ',true,\'{}\',\'[{"id":"demo","kind":"project"}]\')',
);
assert.equal(
  (await db.query("select count(*)::int as n from drive_content")).rows[0].n,
  1,
);
await db.exec("reset role;set role anon");
await assert.rejects(db.exec("select * from drive_content"));
console.log(
  "SQL migration, single bootstrap, publish and private tables passed",
);
if (process.argv.includes("--types")) {
  await db.exec("reset role");
  const q = await db.query(
    "select table_name,column_name,data_type,is_nullable,column_default,is_identity from information_schema.columns where table_schema='public' and table_name like 'drive_%' order by table_name,ordinal_position",
  );
  const tables = new Map();
  for (const row of q.rows) {
    const n = row.table_name;
    if (!tables.has(n)) tables.set(n, []);
    const type = {
      uuid: "string",
      bigint: "number",
      integer: "number",
      boolean: "boolean",
      jsonb: "Json",
      text: "string",
      "timestamp with time zone": "string",
    }[row.data_type];
    if (!type) throw Error("unmapped column");
    tables
      .get(n)
      .push([
        row.column_name,
        type + (row.is_nullable === "YES" ? " | null" : ""),
        row.column_default !== null ||
          row.is_identity === "YES" ||
          row.is_nullable === "YES",
      ]);
  }
  const types = [...tables.entries()].map(([name, cols]) => {
    const fields = (kind) =>
      "{" +
      cols
        .map(
          ([key, type, optional]) =>
            key +
            ((kind === 1 && optional) || kind === 2 ? "?" : "") +
            ":" +
            type,
        )
        .join(";") +
      "}";
    return (
      name +
      ": {Row:" +
      fields(0) +
      "; Insert:" +
      fields(1) +
      "; Update:" +
      fields(2) +
      "; Relationships:[]}"
    );
  });
  const out = `// Generated with node scripts/db-test.mjs --types from the local migration fixture.
export type Json=string|number|boolean|null|{[key:string]:Json|undefined}|Json[]
export type Database={public:{Tables:{${types.join(";\n")}}
Views:Record<never,never>
Functions:{
drive_save:{Args:{p_actor:string,p_live:boolean,p_config:Json,p_items:Json};Returns:number}
drive_allow:{Args:{p_key:string,p_max:number};Returns:boolean}
drive_grant:{Args:{p_actor:string,p_target:string,p_role:string};Returns:undefined}
}
Enums:Record<never,never>; CompositeTypes:Record<never,never>}}
`;
  const fs = await import("node:fs");
  fs.writeFileSync("lib/database.types.ts", out);
}
await db.close();
