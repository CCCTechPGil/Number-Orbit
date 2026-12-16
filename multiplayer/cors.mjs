const methods = new Set(['GET','POST']);
export async function serveApi(request, respond, pagesOrigin){
  const origin=request.headers.get('Origin'), ownOrigin=new URL(request.url).origin;
  if(!origin||origin===ownOrigin)return respond(request);
  const denied=()=>Response.json({error:'Open the official Number Orbit page to play ranked.'},{status:403,headers:{'Cache-Control':'no-store','Vary':'Origin'}});
  if(origin!==pagesOrigin)return denied();
  const headers={
    'Access-Control-Allow-Origin':origin,
    'Vary':'Origin',
    'Cache-Control':'no-store'
  };
  if(request.method==='OPTIONS'){
    if(!methods.has(request.headers.get('Access-Control-Request-Method')))return denied();
    return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'}});
  }
  if(!methods.has(request.method))return denied();
  const result=await respond(request);
  const outgoing=new Headers(result.headers);
  for(const [key,value] of Object.entries(headers))outgoing.set(key,value);
  return new Response(result.body,{status:result.status,headers:outgoing});
}
