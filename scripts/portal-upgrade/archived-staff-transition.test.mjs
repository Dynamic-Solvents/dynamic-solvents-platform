import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { assessEvidence, main } from './archived-staff-transition.mjs';

const example = file => new URL('./fixtures/'+file+'-pre-d034.json', import.meta.url);
const packet = async kind => JSON.parse(await readFile(example(kind), 'utf8'));
const fixtureFile = name => fileURLToPath(example(name));
const bin = fileURLToPath(new URL('./archived-staff-transition.mjs', import.meta.url));
const clone = (value) => structuredClone(value);
const noGos = (result) => {
  assert.equal(result.decision,'NO_GO');
  assert.equal(result.changesAuthorized,false);
  assert.deepEqual(result.automaticActions,[]);
};
test('clean versus archived are exact matches, but have distinct first blocked action', async () => {
  const clean=assessEvidence(await packet('clean')), legacy=assessEvidence(await packet('historical'));
  noGos(clean);noGos(legacy);
  assert.equal(clean.classification,'clean');
  assert.equal(clean.next,'verify-release-candidate-in-isolation');
  assert.equal(legacy.classification,'historical');
  assert.equal(legacy.next,'design-archived-lineage-bridge');
  assert.match(legacy.gates[1].requirement,/SQLSTATE 42704/);
});
test('every recognized input orders recovery, pause and writer fence before app/Auth or pilot', async () => {
 for(const name of ['clean','historical']){
   const result=assessEvidence(await packet(name));
   assert.deepEqual(result.gates.map(g=>g.id),['pin-lineage','prove-forward-lineage','verify-prechange-recovery','freeze-and-drain',
      'verify-single-writer-transition','canonical-app-auth','isolated-journeys-and-recovery','operator-pilot-and-release']);
   assert.equal(result.gates.find(g=>g.id==='canonical-app-auth').state,'not-ready');
   assert.equal(result.gates.find(g=>g.id==='operator-pilot-and-release').state,'not-authorized');
   assert.equal(result.gates.filter(g=>g.state==='passed').length,0);
   assert.equal(result.evidence.rehearsal,'0e56c56be44440620a334ae1daad965c5b500600');
 }
});
test('one changed catalog digest, source sha/count, bridge or commit is drift', async () => {
 const e=await packet('historical');
 for(const path of [['catalog','roles'],['catalog','typedColumns'],['catalog','aclFingerprint'],['catalog','policies'],['catalog','routines'],
    ['sources','sha256'],['sources','sharesBridgeBlob'],['sources','migrationCount'],['candidateCommit'],['rehearsalCommit']]){
   const p=clone(e);
   if(path.length===1)p[path[0]]='2'.repeat(40);
   else {
     const prior=p[path[0]][path[1]];
     p[path[0]][path[1]]=typeof prior==='number'?prior+1:'3'.repeat(prior.length);
   }
   const r=assessEvidence(p);noGos(r);assert.equal(r.classification,'drift',path.join('.'));
   assert.deepEqual(r.gates.map(g=>g.id),['pin-lineage']);
 }
});
test('mixed reviewed lineages are drift; fully unreviewed packet is unknown', async () => {
 const c=await packet('clean'),h=await packet('historical');
 assert.equal(assessEvidence({...c,catalog:h.catalog}).classification,'drift');
 assert.equal(assessEvidence({...h,sources:c.sources}).classification,'drift');
 const unknown=clone(c);
 unknown.sources.sha256='4'.repeat(64);
 for(const k of Object.keys(unknown.catalog))unknown.catalog[k]='5'.repeat(64);
 const r=assessEvidence(unknown);noGos(r);
 assert.equal(r.classification,'unknown');
 assert.equal(r.next,'stop-and-reconcile-lineage');
});
test('invalid evidence cannot declare itself hosted, approved or executable, or leak supplied data', async () => {
 const e=await packet('clean');
 const placeholder='postgresql://do-not-emit-fixture@example.invalid/db';
 for(const p of [null,[],{}, {...e,version:2},{...e,environment:'hosted'},{...e,databaseUrl:placeholder},
   {...e,gates:['approved']},{...e,sources:{...e.sources,dsn:placeholder}},{...e,catalog:{...e.catalog,roles:placeholder}},
   {...e,sources:{...e.sources,migrationCount:0}}, {...e,rehearsalCommit:'main'}]){
   const r=assessEvidence(p);noGos(r);assert.equal(r.classification,'invalid');
   assert.ok(!JSON.stringify(r).includes(placeholder));
 }
});
test('only one regular JSON file is accepted; connection flags, URIs, env and help never run work', async () => {
 const fake='postgresql://test-fixture@example.invalid/unused';
 const all=[
   [['--db-url',fake],{}],[['--evidence',fake],{}],[['--evidence','https://example.invalid/body.json'],{}],
   [['--evidence','file:///tmp/body.json'],{}],[['--evidence','//server/work/evidence.json'],{}],
   [['--evidence','postgres:dbname=fixture.json'],{}],[['--evidence','host=example.invalid dbname=fixture.json'],{}],
   [['--evidence',' postgres://example.invalid/body.json'],{}],
   [['--evidence',fixtureFile('clean'),'--apply'],{}],
 ];
 for(const key of ['PGHOST','PGSERVICE','PGOPTIONS','DATABASE_URL','DIRECT_URL','SUPABASE_DB_URL','NEXT_PUBLIC_SUPABASE_URL',
   'SUPABASE_SERVICE_ROLE_KEY','POSTGRES_CONNECTION_STRING','DB_DSN']){
   all.push([['--evidence',fixtureFile('clean')],{[key]:fake}]);
 }
 for(const [args,env] of all){
   const r=await main(args,env);assert.equal(r.exitCode,2);assert.ok(!r.output.includes(fake));noGos(JSON.parse(r.output));
 }
 const help=await main(['--help'],{});assert.equal(help.exitCode,0);assert.match(help.output,/No database or app action/);
});
test('CLI reads bounded regular files and refuses missing/bad/oversized/symlink evidence', async (t) => {
 const dir=await mkdtemp(join(tmpdir(),'portal-upgrade-fixture-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const tooBig=join(dir,'big.json'),garbled=join(dir,'garbled.json'),link=join(dir,'link.json');
 await writeFile(tooBig,' '.repeat(33000));
 await writeFile(garbled,'{"unclosed":');
 const inputs=[tooBig,garbled,join(dir,'missing.json')];
 if (process.platform!=='win32'){
   await symlink(fixtureFile('clean'),link);
   inputs.push(link);
 }
 for(const specimen of inputs){
   const r=await main(['--evidence',specimen],{});assert.equal(r.exitCode,2);
   assert.equal(JSON.parse(r.output).next,'read-a-valid-local-json-evidence-file');
   assert.ok(!r.output.includes(specimen));
 }
 for(const name of ['clean','historical']){
   const call=spawnSync(process.execPath,[bin,'--evidence',fixtureFile(name)],{encoding:'utf8',env:{}});
   assert.equal(call.status,3);assert.equal(call.stderr,'');
   const result=JSON.parse(call.stdout);assert.equal(result.classification,name);noGos(result);
 }
});
