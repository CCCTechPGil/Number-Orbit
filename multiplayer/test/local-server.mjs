import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { createLeaderboard } from '../leaderboard.mjs';
import { serveApi } from '../cors.mjs';
export function connect(db, now=Date.now){
  return createLeaderboard({
    exec(query,...bindings){
      const stmt=db.prepare(query);
      return /^SELECT/i.test(query.trim())?stmt.all(...bindings):[...(stmt.run(...bindings),[])];
    }
  },now,fn=>{
    db.exec('BEGIN IMMEDIATE');
    try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}
  });
}
export function serve({port=0,path=':memory:',pagesOrigin=null,apiOrigin=''}={}) {
  const db=new DatabaseSync(path);
  const api=connect(db);
  const server=createServer(async (req,res)=>{
    try{
      const url='http://'+req.headers.host+req.url;
      if(req.url.startsWith('/api/')){
        const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});
        const response=await serveApi(request,api,typeof pagesOrigin==='function'?pagesOrigin():pagesOrigin);
        res.writeHead(response.status,Object.fromEntries(response.headers));
        return res.end(Buffer.from(await response.arrayBuffer()));
      }
      if(new URL(url).pathname!=='/'){res.writeHead(404);return res.end();}
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
      const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
      res.end(html.replace('<meta name="orbit-api-origin" content="">','<meta name="orbit-api-origin" content="'+apiOrigin+'">'));
    }catch(e){console.error(e);if(!res.headersSent) res.writeHead(500);res.end('Could not complete request.');}
  });
  return new Promise(resolve=>server.listen(port,'127.0.0.1',()=>resolve({server,db,url:'http://127.0.0.1:'+server.address().port})));
}
if(import.meta.main) {
  const {url}=await serve({port:Number(process.env.PORT||8787),path:process.env.ORBIT_DB||'orbit-local.sqlite'});
  console.log('Number Orbit is running at '+url);
}
