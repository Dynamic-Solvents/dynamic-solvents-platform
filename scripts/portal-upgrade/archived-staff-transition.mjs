#!/usr/bin/env node
/** Offline planner only. This program intentionally has no database, app, migration, or HTTP client. */
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { resolve, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAIN = '7832c4099b5243193028f132ae541bf174cce9f7';
const REHEARSAL = '0e56c56be44440620a334ae1daad965c5b500600';
const MAX_BYTES = 32768;
const SHA256 = /^[0-9a-f]{64}$/;
const SHA1 = /^[0-9a-f]{40}$/;
const PACKAGE = 'https://github.com/Dynamic-Solvents/dynamic-solvents-platform';

const CATALOG = ['roles', 'typedColumns', 'aclFingerprint', 'policies', 'routines'];
const SOURCE_KEYS = ['format', 'sha256', 'migrationCount', 'sharesBridgeBlob'];
const PACKET_KEYS = ['version', 'environment', 'candidateCommit', 'rehearsalCommit', 'sources', 'catalog'];
const approved = Object.freeze({
  clean: {
    sources: { format: 'git-tree-v1', sha256: 'b85f405bc4d94008f15c17fac08efc9e1e57162cc03d2051c8089666b72b7099', migrationCount: 17, sharesBridgeBlob: 'ef67c27cbfcb83957e9823bba6cee09026ebddc2' },
    catalog: {"roles":"fc8ed7ed137ce5d866e839b65258f3b119d67cc54a7418f7639e661ce3734a40","typedColumns":"c8e6620cf50e76f1b1146d665cbe46075afb9be1887d5abba939f048ea3185fc","aclFingerprint":"55b44dd0db7110f8604c13558151ce2105fd220f991804682ea41d84556636e9","policies":"06f4fddf7d1864e34ff934cde23e36c2fd362dc549627622619091e884ebff8b","routines":"56a96b6257cf038479048789afc8c0a5a0a85348bf10a8da2b9a3274a583ec1a"},
  },
  historical: {
    sources: { format: 'archived-hash-list-v1', sha256: '68f6317a2b31436a35d9654f7ba4e86849aa058575176b20e94eff50b87f4205', migrationCount: 61, sharesBridgeBlob: 'ef67c27cbfcb83957e9823bba6cee09026ebddc2' },
    catalog: {"roles":"5363775d9da0e1fb4131f4c4cf6686d3f26a9b4644b896ae88737819293e95c0","typedColumns":"61df8bfc9669c104da7a43d84bc36d6c4e000057c629c5d1bf17fa890d2a19fa","aclFingerprint":"93d8a171735c6dfe687e6c5ec872116d5cdfdf159a5bf8b720f72978d0d9fe2c","policies":"b5afacb96258fabc56098d7ef60efbcda43ece42908b19fb5879e08a94b99702","routines":"83e767a40b7fffc33a5dbb41081e78bc80da1b0f247dff43070f90cb905dc9d5"},
  },
});

function hasKeys(record, fields) {
  return !!record && typeof record === 'object' && !Array.isArray(record)
    && Object.keys(record).length === fields.length && fields.every(key => Object.hasOwn(record, key));
}
function valid(e) {
  return hasKeys(e, PACKET_KEYS) && e.version === 1 && e.environment === 'synthetic-pglite-pre-d034'
    && typeof e.candidateCommit === 'string' && SHA1.test(e.candidateCommit)
    && typeof e.rehearsalCommit === 'string' && SHA1.test(e.rehearsalCommit)
    && hasKeys(e.sources, SOURCE_KEYS)
    && ['git-tree-v1', 'archived-hash-list-v1'].includes(e.sources.format)
    && typeof e.sources.sha256 === 'string' && SHA256.test(e.sources.sha256)
    && Number.isSafeInteger(e.sources.migrationCount) && e.sources.migrationCount > 0 && e.sources.migrationCount <= 2000
    && typeof e.sources.sharesBridgeBlob === 'string' && SHA1.test(e.sources.sharesBridgeBlob)
    && hasKeys(e.catalog, CATALOG)
    && CATALOG.every(key => typeof e.catalog[key] === 'string' && SHA256.test(e.catalog[key]));
}
const noGo = Object.freeze({
  mode: 'offline-plan-only',
  decision: 'NO_GO',
  changesAuthorized: false,
  automaticActions: Object.freeze([]),
  evidence: Object.freeze({
    main: MAIN,
    rehearsal: REHEARSAL,
    combinedRehearsal: PACKAGE + '/blob/' + REHEARSAL + '/docs/release/portal-compatibility/RELEASE-RUNBOOK.md',
  }),
});

export function assessEvidence(packet) {
  if (!valid(packet)) return {...noGo, classification: 'invalid', next: 'supply-local-reviewed-evidence', gates: []};
  const exactSources = Object.entries(approved).find(([, v]) => SOURCE_KEYS.every(k => packet.sources[k] === v.sources[k]))?.[0];
  const exactCatalog = Object.entries(approved).find(([, v]) => CATALOG.every(k => packet.catalog[k] === v.catalog[k]))?.[0];
  const recognizedManifest = Object.values(approved).some(v => packet.sources.sha256 === v.sources.sha256);
  const pinned = packet.candidateCommit === MAIN && packet.rehearsalCommit === REHEARSAL;
  if (!exactSources || exactSources !== exactCatalog || !pinned) {
    const classification = exactSources || exactCatalog || recognizedManifest ? 'drift' : 'unknown';
    return {...noGo, classification, next: 'stop-and-reconcile-lineage', gates: [
      { id: 'pin-lineage', state: 'blocked', requirement: 'Require the same catalog and source lineage at both pinned commits; do not apply or mark a migration.' },
    ]};
  }
  const historical = exactSources === 'historical';
  return {
    ...noGo,
    classification: exactSources,
    next: historical ? 'design-archived-lineage-bridge' : 'verify-release-candidate-in-isolation',
    gates: [
      { id: 'pin-lineage', state: 'fixture-match-only', requirement: 'Exact reviewed pre-D034 synthetic source and catalog evidence; not a statement about any hosted database.' },
      { id: 'prove-forward-lineage', state: historical ? 'blocked' : 'not-run', requirement: historical
        ? 'Archived original WP-2 refuses with SQLSTATE 42704. Review a separate guarded bridge before this failure; never edit applied files or ledger IDs.'
        : 'Prove the clean candidate in an independent real isolated stack. The older clean fixture match does not attest to the current runtime.' },
      { id: 'verify-prechange-recovery', state: 'not-run', requirement: 'Restore a version-matched database, Auth and private Storage to a different isolated environment; confirm roles, objects, epochs and reconciliation.' },
      { id: 'freeze-and-drain', state: 'not-run', requirement: 'Confirm guarded empty retired tables and approved no-write window; reconcile legacy pending invitations, unknown receipts and generator/sender leases before replacing a writer.' },
      { id: 'verify-single-writer-transition', state: 'not-run', requirement: 'Recheck the ledger and catalogs while isolated traffic is fenced; test transactional role/provenance/audit changes, rollback and competing actor sessions; preserve driver and client lanes.' },
      { id: 'canonical-app-auth', state: 'not-ready', requirement: 'No production-approved canonical Auth readiness, app/session routing or verified new-owner activation is included in this slice. Staff issuance stays paused.' },
      { id: 'isolated-journeys-and-recovery', state: 'not-run', requirement: 'Witness exact-candidate onboarding/MFA, driver and client scope, concurrency, audit, recovery and provider failure in isolated real Postgres/Auth/Storage using a non-sending sink.' },
      { id: 'operator-pilot-and-release', state: 'not-authorized', requirement: 'Separate pilot evidence and explicit operator release decision. No automatic deploy or mutation is allowed.' },
    ],
  };
}

const CONNECTOR_ENV = /^(?:PG(?:HOST(?:ADDR)?|PORT|DATABASE|USER|PASSWORD|PASSFILE|SERVICE(?:FILE)?|OPTIONS|SSLMODE|SSLCERT|SSLKEY|SSLROOTCERT)|(?:DIRECT_|SHADOW_)?DATABASE_URL|DIRECT_URL|POSTGRES(?:QL)?(?:_[A-Z_]+)?|(?:NEXT_PUBLIC_)?SUPABASE_(?:URL|DB_URL|DB_PASSWORD|ACCESS_TOKEN|SERVICE_ROLE_KEY)|DB_(?:URL|DSN|HOST)|DSN)$/i;
const forbiddenEvidencePath = /^(?:(?:postgres(?:ql)?|https?|file|supabase):|[a-z][a-z0-9+.-]*:\/\/|\/\/|\\\\|(?:host(?:addr)?|port|dbname|user|password|service|sslmode)\s*=)/i;
const help = 'Offline use: node scripts/portal-upgrade/archived-staff-transition.mjs --evidence <local-json-file>\n'
  + 'Exit 3: reviewed synthetic plan, always NO-GO. Exit 2: invalid/offline boundary, unknown or drift. No database or app action.\n';

async function readPacket(file) {
  // Refuse symlinks, FIFO/device inputs and oversized packets without blocking or reading an unlimited file.
  const path = isAbsolute(file) ? file : resolve(file);
  const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
  const handle = await open(path, flags);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size === 0 || stat.size > MAX_BYTES) throw Error('offline evidence must be a bounded regular file');
    const bytes = Buffer.alloc(MAX_BYTES + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset > MAX_BYTES) throw Error('offline evidence is too large');
    return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(0, offset)));
  } finally {
    await handle.close();
  }
}

export async function main(args, env = process.env) {
  if (args.length === 1 && args[0] === '--help') return { exitCode: 0, output: help };
  const fail = (reason) => ({exitCode:2, output:JSON.stringify({...noGo, classification:'invalid', next:reason, gates:[]}, null, 2)+'\n'});
  if (Object.keys(env).some(key => CONNECTOR_ENV.test(key))) return fail('remove-database-connection-environment');
  if (args.length !== 2 || args[0] !== '--evidence' || typeof args[1] !== 'string' || !args[1] || args[1].trim() !== args[1] || args[1].startsWith('-')
      || forbiddenEvidencePath.test(args[1]) || args[1].includes('\0') || !args[1].endsWith('.json')) {
    return fail('supply-one-local-json-evidence-file-only');
  }
  let packet;
  try {
    packet = await readPacket(args[1]);
  } catch {
    return fail('read-a-valid-local-json-evidence-file');
  }
  const report = assessEvidence(packet);
  const matchedFixture = report.classification === 'clean' || report.classification === 'historical';
  return { exitCode: matchedFixture ? 3 : 2, output: JSON.stringify(report, null, 2) + '\n' };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const result = await main(process.argv.slice(2));
  process.stdout.write(result.output);
  process.exitCode = result.exitCode;
}
