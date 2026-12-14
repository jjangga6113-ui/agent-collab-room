import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';
const source=readFileSync('sns-publisher/linkedin-publish-v2.html','utf8');
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
function validate(html){
 const chunks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(chunks.length,1,'one exact script');
 const hash=createHash('sha256').update(chunks[0][1],'utf8').digest('base64');
 const policy=html.match(/script-src 'sha256-([A-Za-z0-9+/=]+)'/);
 assert(policy&&policy[1]===hash,'CSP script hash mismatch');
 new Script(chunks[0][1]);
 for(const required of ['approve_schedule','cancel_schedule','approve_and_queue','renew_and_queue','ownerVerified','navigator.locks','authRequest("refresh_token"','rel="noopener noreferrer"','window.confirm','!$("ack").checked'])assert(html.includes(required),'missing '+required);
 assert(!/script-src[^;"]*unsafe-inline/.test(html),'unsafe inline scripting');
 assert(!/localStorage\.setItem\([^\n]*JSON\.stringify\(\{password/.test(html),'password persistence');
 return digest(html);
}
const baseline=validate(source),dir=mkdtempSync(join(tmpdir(),'sns-release-fixture-'));
const current=join(dir,'current.html'),candidate=join(dir,'candidate.html'),backup=join(dir,'backup.html');
try{
 writeFileSync(current,source);writeFileSync(backup,source);
 writeFileSync(candidate,source.replace('<title>','<title>CI rehearsal · '));
 validate(readFileSync(candidate,'utf8'));
 renameSync(candidate,current);assert.notEqual(digest(readFileSync(current,'utf8')),baseline);
 // Stage a deliberately damaged script. It must fail before promotion.
 writeFileSync(candidate,readFileSync(current,'utf8').replace('(()=>{"use strict";','(()=>{"use strict";window.__unexpected=true;'));
 assert.throws(()=>validate(readFileSync(candidate,'utf8')));assert.notEqual(digest(readFileSync(current,'utf8')),baseline);
 // Simulated rollback, exact safe backup restoration and verification.
 writeFileSync(candidate,readFileSync(backup,'utf8'));assert.equal(validate(readFileSync(candidate,'utf8')),baseline);renameSync(candidate,current);assert.equal(digest(readFileSync(current,'utf8')),baseline);
 console.log(JSON.stringify({status:'PASS',scope:'ISOLATED_FILESYSTEM_RELEASE_REHEARSAL',baseline_sha256:baseline,checks:6,provider_calls:0,production_deploy:false,rollback_verified:true}));
}finally{rmSync(dir,{recursive:true,force:true})}
