import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import { serve } from './local-server.mjs';
let frontend;
const backend=process.env.ORBIT_SPLIT_ORIGIN?await serve({pagesOrigin:()=>frontend?.url}):null;
frontend=await serve({apiOrigin:backend?.url});
const {server,db,url}=frontend;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
try {
  const [a,b]=await Promise.all([browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true}), browser.newContext({viewport:{width:1024,height:768}})]);
  const left=await a.newPage(), right=await b.newPage();
  const errors=[];
  for(const p of [left,right])p.on('pageerror',e=>errors.push(String(e)));
  await Promise.all([left.goto(url),right.goto(url)]);
  await left.getByRole('button',{name:'Start practice'}).click();
  await left.getByRole('button',{name:'Number 2',exact:true}).evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  assert.match(await left.locator('#found').innerText(),/^0/);
  for(let i=1;i<=50;i++)await left.getByRole('button',{name:'Number '+i,exact:true}).evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  assert.match(await left.locator('#status').innerText(),/Benchmark set/);
  const play=async(page,alias,waitMs)=>{
    await page.getByRole('textbox',{name:'Player nickname'}).fill(alias);
    await page.getByRole('button',{name:'Start ranked'}).click();
    await page.getByRole('button',{name:'Number 1',exact:true}).waitFor();
    const first=await page.locator('#tokens .token').first().getAttribute('transform');
    await new Promise(r=>setTimeout(r,waitMs));
    assert.notEqual(await page.locator('#tokens .token').first().getAttribute('transform'),first);
    for(let i=1;i<=50;i++){
      await page.getByRole('button',{name:'Number '+i,exact:true}).evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
      if(i<50)await new Promise(r=>setTimeout(r,3));
    }
    await page.getByRole('button',{name:'Share my time'}).waitFor();
  };
  await play(left,'Comet',7200);
  assert.match(await left.locator('#crown').innerText(),/Comet/);
  assert.ok(await left.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await left.getByRole('button',{name:'Share my time'}).click();
  const link=await left.locator('#sharelink').inputValue();
  assert.match(link,/#challenge=/);
  await right.goto(link);
  await right.getByText('Challenge from Comet:',{exact:false}).waitFor();
  await play(right,'Nova',5100);
  assert.match(await right.locator('#status').innerText(),/Challenge beaten/);
  assert.match(await right.locator('#crown').innerText(),/Nova/);
  await left.reload();
  await left.getByText('♛ Nova',{exact:false}).waitFor();
  await left.getByRole('button',{name:'Share my time'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Verified: mobile fit, practice rule, ranked runs, cross-browser leaderboard, crown takeover, challenge links, refresh and persistence.');
}finally{await browser.close(); await new Promise(r=>server.close(r)); db.close(); if(backend){await new Promise(r=>backend.server.close(r));backend.db.close();}}
