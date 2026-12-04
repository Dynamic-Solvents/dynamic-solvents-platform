import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const definitions = [
  ["portal_role", "PORTAL_ROLES", "PortalRole"],
  ["client_membership_role", "CLIENT_MEMBERSHIP_ROLES", "ClientMembershipRole"],
  ["shipment_status", "SHIPMENT_STATUSES", "ShipmentStatus"],
];

export const ENUM_SQL = `
select jsonb_object_agg(q.name, q.labels)::text
from (
  select t.typname as name, jsonb_agg(e.enumlabel::text order by e.enumsortorder) as labels
  from pg_catalog.pg_type t
  join pg_catalog.pg_namespace n on n.oid=t.typnamespace
  join pg_catalog.pg_enum e on e.enumtypid=t.oid
  where n.nspname='public'
    and t.typname in ('portal_role','client_membership_role','shipment_status')
  group by t.typname
) q;
`;

export function renderDomainTypes(rows) {
  if (!rows || typeof rows !== "object") throw new Error("Local enum catalogue is empty; run supabase db reset first.");
  const declarations = definitions.map(([name, constant, type]) => {
    const labels = rows[name];
    if (!Array.isArray(labels) || labels.length === 0 ||
      labels.some((label) => typeof label !== "string" || !/^[a-z][a-z0-9_]*$/.test(label)) ||
      new Set(labels).size !== labels.length) {
      throw new Error(`Invalid or missing public.${name}; run supabase db reset first.`);
    }
    return `export const ${constant} = [\n${labels.map((label) => `  ${JSON.stringify(label)},`).join("\n")}\n] as const;\nexport type ${type} = (typeof ${constant})[number];`;
  });
  return `// Generated from local Supabase Postgres enums by npm run gen:types. Do not edit.\n\n${declarations.join("\n\n")}\n`;
}

export function generateDomainTypes() {
  // Intentionally refuse remote URLs and ambient PG settings. These are the
  // Supabase CLI's default disposable localhost settings, not deployed credentials.
  const result = spawnSync("psql", [
    "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1",
    "-p", "54322", "-d", "postgres", "-U", "postgres", "-w", "-c", ENUM_SQL,
  ], {
    encoding: "utf8", timeout: 15_000,
    env: { PATH: process.env.PATH, PGCONNECT_TIMEOUT: "5", PGPASSWORD: "postgres", PGSSLMODE: "disable" },
  });
  if (result.error || result.status !== 0) {
    throw new Error(`Could not query the local Supabase database: ${result.error?.message ?? result.stderr.trim()}`);
  }
  const rendered = renderDomainTypes(JSON.parse(result.stdout));
  writeFileSync(new URL("../lib/domain/generated.ts", import.meta.url), rendered, "utf8");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { generateDomainTypes(); }
  catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
