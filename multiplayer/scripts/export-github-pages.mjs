import { readFile, writeFile } from 'node:fs/promises';
const [api,out]=process.argv.slice(2);
if(!api||!out)throw new Error('Usage: node scripts/export-github-pages.mjs https://your-verified-worker.workers.dev output.html');
const url=new URL(api);
if(url.protocol!=='https:'||url.href!==url.origin+'/'||!url.hostname.endsWith('.workers.dev'))throw new Error('Use a verified HTTPS Cloudflare Workers origin.');
const response=await fetch(new URL('/api/leaderboard',url),{
  headers:{Origin:'https://ccctechpgil.github.io'},
  signal:AbortSignal.timeout(10000),
});
if(!response.ok||response.headers.get('access-control-allow-origin')!=='https://ccctechpgil.github.io'||!Array.isArray((await response.json()).scores)){
  throw new Error('The public leaderboard is not ready for the original GitHub Pages origin.');
}
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
await writeFile(out,html.replace('<meta name="orbit-api-origin" content="">','<meta name="orbit-api-origin" content="'+url.origin+'">'));
console.log('Exported GitHub Pages entry after verifying shared leaderboard connectivity.');
