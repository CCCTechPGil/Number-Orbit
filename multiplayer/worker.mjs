import {DurableObject} from 'cloudflare:workers';
import {createLeaderboard} from './leaderboard.mjs';
import {serveApi} from './cors.mjs';

export class OrbitLeaderboard extends DurableObject {
  constructor(ctx, env) {
    super(ctx,env);
    const sql=ctx.storage.sql;
    const execute=createLeaderboard(sql, Date.now, f=>ctx.storage.transactionSync(f));
    this.handle=execute;
  }
  fetch(req){return this.handle(req);}
}
export default {
  fetch(req,env) {
    const path=new URL(req.url).pathname;
    if(path.startsWith('/api/')) return serveApi(req,request=>env.LEADERBOARD.getByName('number-orbit-v1').fetch(request),env.PAGES_ORIGIN);
    return env.ASSETS.fetch(req);
  }
};
