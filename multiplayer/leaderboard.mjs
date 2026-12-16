const maxRun = 30 * 60 * 1000;
const uuid = /^[a-f0-9-]{36}$/i;
const aliasPattern = /^[a-zA-Z0-9][a-zA-Z0-9 _-]{1,19}$/;
const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error = (message,status=400) => json({error:message},status);

export function createLeaderboard(sql, clock = Date.now, atomic = f => f()) {
  sql.exec(`CREATE TABLE IF NOT EXISTS runs (
    id TEXT PRIMARY KEY, alias TEXT NOT NULL, slug TEXT NOT NULL,
    owner TEXT NOT NULL, start_ms INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0
  )`);
  sql.exec(`CREATE INDEX IF NOT EXISTS runs_started ON runs(start_ms)`);
  sql.exec(`CREATE INDEX IF NOT EXISTS runs_owner ON runs(owner,start_ms)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY, alias TEXT NOT NULL, slug TEXT NOT NULL,
    elapsed_ms INTEGER NOT NULL, set_ms INTEGER NOT NULL
  )`);
  sql.exec(`CREATE TABLE IF NOT EXISTS players (
    slug TEXT PRIMARY KEY, owner TEXT NOT NULL, record_id TEXT NOT NULL
  )`);
  const read=(query,...args)=>[...sql.exec(query,...args)];
  const view=`SELECT r.id, r.alias, r.elapsed_ms AS elapsed, r.set_ms AS recordedAt
    FROM records r INNER JOIN players p ON p.record_id=r.id
    ORDER BY elapsed_ms,set_ms,r.id LIMIT 20`;
  const scores=()=>read(view);
  const record=id=>read('SELECT id, alias, elapsed_ms AS elapsed, set_ms AS recordedAt FROM records WHERE id=?',id)[0]??null;
  return async req => {
    const url=new URL(req.url);
    if(req.method==='GET' && url.pathname==='/api/leaderboard') return json({scores:scores()});
    if(req.method==='GET' && url.pathname==='/api/challenge'){
      const id=url.searchParams.get('id')??'';
      const challenge=uuid.test(id)?record(id):null;
      return challenge?json({challenge}):error('That challenge could not be found.',404);
    }
    if(req.method!=='POST'||!['/api/start','/api/finish'].includes(url.pathname)) return error('Not found.',404);
    if(req.headers.has('origin') && req.headers.get('origin')!==url.origin) return error('Open the game directly to post a score.',403);
    if(!(req.headers.get('content-type')??'').startsWith('application/json')) return error('Expected JSON.',415);
    const acceptedAt=clock();
    let body;
    try{
      const reader=req.body.getReader(), decoder=new TextDecoder();
      let n=0,str='';
      for(;;){
        const {value,done}=await reader.read();
        if(done) break;
        n+=value.byteLength;
        if(n>4096){await reader.cancel();return error('Request too large.',413);}
        str+=decoder.decode(value,{stream:true});
      }
      body=JSON.parse(str+decoder.decode());
    }catch{return error('Invalid request.');}
    if(!body||typeof body.key!=='string'||!/^[a-f0-9]{64}$/i.test(body.key)) return error('Your browser could not verify the player key.');
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.key.toLowerCase()));
    const owner=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
    if(url.pathname==='/api/start'){
      const alias=typeof body.alias==='string'?body.alias.trim().replace(/ +/g,' '):'';
      if(!aliasPattern.test(alias)) return error('Use 2–20 letters, numbers, spaces, hyphens or underscores.');
      const slug=alias.toLowerCase();
      const player=read('SELECT owner FROM players WHERE slug=?',slug)[0];
      if(player&&player.owner!==owner) return error('That nickname belongs to another player. Pick a different one.',409);
      const now=clock();
      if(read('SELECT COUNT(*) AS n FROM runs WHERE owner=? AND start_ms>?',owner,now-60_000)[0].n>=5) return error('Too many new rounds. Try again in a minute.',429);
      sql.exec('DELETE FROM runs WHERE id IN (SELECT id FROM runs WHERE start_ms<? LIMIT 100)',now-maxRun);
      const id=crypto.randomUUID();
      sql.exec('INSERT INTO runs(id,alias,slug,owner,start_ms) VALUES(?,?,?,?,?)',id,alias,slug,owner,now);
      return json({id});
    }
    const id=typeof body.id==='string'?body.id:'';
    const elapsed=body.elapsed;
    if(!uuid.test(id)||!Number.isInteger(elapsed)||elapsed<5_000||elapsed>maxRun) return error('That time is outside the accepted range.');
    const marks=body.marks;
    if(!Array.isArray(marks)||marks.length!==50||marks[49]!==elapsed||marks.some((x,i)=>!Number.isInteger(x)||x<0||(i>0&&x<=marks[i-1]))) return error('All 50 numbers must be found in order.');
    const run=read('SELECT * FROM runs WHERE id=?',id)[0];
    if(!run||run.owner!==owner) return error('That round could not be verified.',404);
    if(run.used) return error('That round has already been recorded.',409);
    const serverMs=acceptedAt-run.start_ms;
    if(serverMs<0||serverMs>maxRun+3000||elapsed>serverMs+1000||serverMs-elapsed>5000) return error('The timer could not be verified. Start a fresh round.',409);
    const previous=read('SELECT p.owner,r.id,r.elapsed_ms FROM players p JOIN records r ON r.id=p.record_id WHERE p.slug=?',run.slug)[0];
    if(previous&&previous.owner!==owner) return error('That nickname has already been claimed. Pick a different one.',409);
    const improved=!previous||previous.elapsed_ms>elapsed;
    atomic(()=>{
      sql.exec('UPDATE runs SET used=1 WHERE id=?',id);
      if(!improved)return;
      sql.exec('INSERT INTO records(id,alias,slug,elapsed_ms,set_ms) VALUES(?,?,?,?,?)',id,run.alias,run.slug,elapsed,acceptedAt);
      sql.exec('INSERT INTO players(slug,owner,record_id) VALUES(?,?,?) ON CONFLICT(slug) DO UPDATE SET record_id=excluded.record_id',run.slug,owner,id);
    });
    if(!improved) return json({improved:false,personal:record(previous.id),scores:scores()});
    return json({improved:true,personal:record(id),scores:scores()});
  };
}
