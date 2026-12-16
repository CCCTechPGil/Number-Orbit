import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serveApi } from '../cors.mjs';
test('only the legacy GitHub Pages origin gets cross-origin scoreboard access',async()=>{
  const good='https://ccctechpgil.github.io';
  const target='https://number-orbit.test/api/leaderboard';
  let calls=0;
  const serve=req=>serveApi(req,()=>{calls++;return Response.json({scores:[]});},good);
  const pre=await serve(new Request(target,{method:'OPTIONS',headers:{origin:good,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}}));
  assert.equal(pre.status,204);
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'),good);
  const ok=await serve(new Request(target,{headers:{origin:good}}));
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'),good);
  assert.deepEqual(await ok.json(),{scores:[]});
  assert.equal((await serve(new Request(target,{method:'POST',headers:{origin:'https://unrelated.test'}}))).status,403);
  assert.equal(calls,1);
  assert.equal((await serve(new Request(target,{headers:{origin:'https://number-orbit.test'}}))).status,200);
});
