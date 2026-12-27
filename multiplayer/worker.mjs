import {DurableObject} from 'cloudflare:workers';
import {createLeaderboard} from './leaderboard.mjs';
import {arcade} from './arcade.mjs';
import {serveApi} from './cors.mjs';

export class OrbitLeaderboard extends DurableObject {
  constructor(ctx, env) {
    super(ctx,env);
    const sql=ctx.storage.sql;
    const execute=createLeaderboard(sql, Date.now, f=>ctx.storage.transactionSync(f));
    this.handle=execute;
    this.arcade=arcade(sql,Date.now,f=>ctx.storage.transactionSync(f));
  }
  fetch(req){return new URL(req.url).pathname.startsWith('/api/arcade/')?this.arcade(req):this.handle(req);}
}
export default {
  fetch(req,env) {
    const path=new URL(req.url).pathname;
    if(path.startsWith('/api/')) {
      const game=new URL(req.url).searchParams.get('game')||'';
      const name=path.startsWith('/api/arcade/')&&/^(sum|rush|recall|maze|missing|mosaic-(super-)?(25|40|60|80))$/.test(game)?'arcade-v1-'+game:'number-orbit-v1';
      return serveApi(req,request=>env.LEADERBOARD.getByName(name).fetch(request),env.PAGES_ORIGIN);
    }
    return env.ASSETS.fetch(req);
  }
};
