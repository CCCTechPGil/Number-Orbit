import {games,verify} from './arcade-engine.mjs';
const mosaic=/^mosaic-(25|40|60|80)$/;
const mosaicSuper=/^mosaic-super-(25|40|60|80)$/;
const valid=g=>Object.hasOwn(games,g)||mosaic.test(g)||mosaicSuper.test(g);
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error=(error,status=400)=>json({error},status);
export function arcade(sql,clock=Date.now,atomic=f=>f()){
 sql.exec('CREATE TABLE IF NOT EXISTS arcade_runs (id TEXT PRIMARY KEY, game TEXT NOT NULL, alias TEXT NOT NULL, slug TEXT NOT NULL, owner TEXT NOT NULL, seed INTEGER NOT NULL, started INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)');
 sql.exec('CREATE INDEX IF NOT EXISTS arcade_run_owner ON arcade_runs(owner,started)');
 sql.exec('CREATE TABLE IF NOT EXISTS arcade_bests (game TEXT NOT NULL, slug TEXT NOT NULL, alias TEXT NOT NULL, value INTEGER NOT NULL, recordedAt INTEGER NOT NULL, PRIMARY KEY(game,slug))');
 const read=(q,...a)=>[...sql.exec(q,...a)];
 const order=g=>games[g]?.type==='score'||mosaicSuper.test(g)?'DESC':'ASC';
 const scores=g=>read('SELECT alias,value,recordedAt FROM arcade_bests WHERE game=? ORDER BY value '+order(g)+',recordedAt ASC,slug ASC LIMIT 20',g);
 return async req=>{let url=new URL(req.url),game=url.searchParams.get('game');
 if(!valid(game))return error('Unknown game.',404);
 if(req.method==='GET'&&url.pathname==='/api/arcade/leaderboard')return json({scores:scores(game)});
 if(req.method!=='POST'||!['/api/arcade/start','/api/arcade/finish'].includes(url.pathname))return error('Not found.',404);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return error('Expected JSON.',415);
 let now=clock(),body;try{const reader=req.body.getReader();let n=0,t='',d=new TextDecoder();for(;;){let {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>40000){await reader.cancel();return error('Request too large.',413)}t+=d.decode(value,{stream:true})}body=JSON.parse(t+d.decode())}catch{return error('Invalid request.')}
 if(typeof body?.key!=='string'||!/^[a-f0-9]{64}$/i.test(body.key))return error('Invalid player key.');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.key.toLowerCase()));const owner=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 if(url.pathname.endsWith('/start')){let alias=typeof body.alias==='string'?body.alias.trim().replace(/ +/g,' '):'';if(!/^[a-zA-Z0-9][a-zA-Z0-9 _-]{1,19}$/.test(alias))return error('Enter a username of 2–20 letters, numbers, spaces, hyphens or underscores.');
 if(read('SELECT COUNT(*) AS n FROM arcade_runs WHERE owner=? AND started>?',owner,now-60000)[0].n>=5)return error('Too many rounds. Try again in a minute.',429);
 sql.exec('DELETE FROM arcade_runs WHERE id IN (SELECT id FROM arcade_runs WHERE started<? LIMIT 100)',now-1800000);
 let id=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint32Array(1))[0];sql.exec('INSERT INTO arcade_runs(id,game,alias,slug,owner,seed,started) VALUES(?,?,?,?,?,?,?)',id,game,alias,alias.toLowerCase(),owner,seed,now);return json({id,seed});}
 let run=typeof body.id==='string'?read('SELECT * FROM arcade_runs WHERE id=? AND game=?',body.id,game)[0]:null;
 if(!run||run.owner!==owner)return error('Round not found.',404);
 if(run.used)return error('Round already recorded.',409);
 let elapsed=body.elapsed,server=now-run.started;
 if(!Number.isInteger(elapsed)||elapsed<1000||elapsed>1800000||elapsed>server+1000||(mosaicSuper.test(game)?server>1808000:server-elapsed>8000))return error('Timer could not be verified. Start a new round.',409);
 let value=null;
 if(mosaicSuper.test(game)){let count=Number(game.split('-')[2]),marks=body.actions;
 if(Array.isArray(marks)&&marks.length<=count&&marks.every((v,i)=>Array.isArray(v)&&v.length===2&&v[0]===i+1&&Number.isInteger(v[1])&&v[1]>=0&&v[1]<=elapsed&&(i===0?v[1]<3000:v[1]>marks[i-1][1]&&v[1]-marks[i-1][1]<3000))){const last=marks.at(-1)?.[1]??0;if(elapsed===(marks.length===count?last:last+3000))value=marks.length;}
 }else if(mosaic.test(game)){let count=Number(game.split('-')[1]),a=body.actions;
 if(elapsed>=3000&&Array.isArray(a)&&a.length===count&&a.every((v,i)=>Array.isArray(v)&&v[0]===i+1&&Number.isInteger(v[1])&&v[1]>=0&&v[1]<=elapsed&&(i===0||v[1]>a[i-1][1]))&&a.at(-1)[1]===elapsed)value=elapsed;
 }else value=verify(game,run.seed,body.actions,elapsed);
 if(value===null)return error('Round could not be verified.',409);
 const previous=read('SELECT * FROM arcade_bests WHERE game=? AND slug=?',game,run.slug)[0];let improved=!previous||(order(game)==='DESC'?value>previous.value:value<previous.value);
 atomic(()=>{sql.exec('UPDATE arcade_runs SET used=1 WHERE id=?',run.id);if(improved)sql.exec('INSERT INTO arcade_bests(game,slug,alias,value,recordedAt) VALUES(?,?,?,?,?) ON CONFLICT(game,slug) DO UPDATE SET value=excluded.value,recordedAt=excluded.recordedAt',game,run.slug,previous?.alias??run.alias,value,now)});
 let personal=read('SELECT alias,value,recordedAt FROM arcade_bests WHERE game=? AND slug=?',game,run.slug)[0];return json({improved,personal,scores:scores(game)});
 };
}
