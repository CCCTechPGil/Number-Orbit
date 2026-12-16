import {DurableObject} from 'cloudflare:workers';
import {createLeaderboard} from './leaderboard.mjs';

export class OrbitLeaderboard extends DurableObject {
  constructor(ctx, env) {
    super(ctx,env);
    const sql=ctx.storage.sql;
    const execute=createLeaderboard(sql, Date.now, f=>ctx.storage.transactionSync(f));
    this.handle=async req=>execute(req);
  }
  fetch(req){return this.handle(req);}
}
export default {
  fetch(req,env) {
    const path=new URL(req.url).pathname;
    if(path.startsWith('/api/')) return env.LEADERBOARD.getByName('number-orbit-v1').fetch(req);
    return env.ASSETS.fetch(req);
  }
};
