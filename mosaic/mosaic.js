(function(root){
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;}}
function shuffled(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const C=300,R=285,PI=Math.PI,TAU=2*PI;
const circle=Array.from({length:144},(_,i)=>[C+R*Math.cos(i*TAU/144),C+R*Math.sin(i*TAU/144)]);
function clip(poly,nx,ny,k){const result=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=a[0]*nx+a[1]*ny-k,db=b[0]*nx+b[1]*ny-k,ina=da<=1e-8,inb=db<=1e-8;if(ina)result.push(a);if(ina!==inb){const t=da/(da-db);result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return result;}
function cell(points,i){let poly=circle;const [x,y]=points[i];for(let j=0;j<points.length&&poly.length;j++){if(i===j)continue;const [a,b]=points[j],nx=a-x,ny=b-y,k=(a*a+b*b-x*x-y*y)/2;poly=clip(poly,nx,ny,k);}return poly;}
function centroid(p){let a=0,x=0,y=0;for(let i=0;i<p.length;i++){const [px,py]=p[i],[qx,qy]=p[(i+1)%p.length],cross=px*qy-qx*py;a+=cross;x+=(px+qx)*cross;y+=(py+qy)*cross;}return a?[x/(3*a),y/(3*a),Math.abs(a/2)]:[0,0,0];}
function clearance(p,x,y){let min=Infinity;for(let i=0;i<p.length;i++){const [a,b]=p[i],[c,d]=p[(i+1)%p.length],dx=c-a,dy=d-b;const l=Math.hypot(dx,dy);if(l>1e-6)min=Math.min(min,Math.abs(dx*(b-y)-dy*(a-x))/l);}return min;}
function make(count,seed){if(![25,40,60,80].includes(count))throw Error('Invalid game size');const r=rng(seed),rot=r()*TAU;let p=Array.from({length:count},(_,i)=>{const a=i*PI*(3-Math.sqrt(5))+rot+(r()-.5)*.25,rad=R*Math.sqrt((i+.5)/count)*(0.97+(r()-.5)*.04);return [C+Math.cos(a)*rad,C+Math.sin(a)*rad]});
 for(let k=0;k<4;k++)p=p.map((_,i)=>centroid(cell(p,i)).slice(0,2));
 const labels=shuffled(Array.from({length:count},(_,i)=>i+1),r);
 return p.map((_,i)=>{const poly=cell(p,i);const [x,y,area]=centroid(poly);const clear=clearance(poly,x,y);return {n:labels[i],poly,x,y,area,clear};});
}
const api={make,centroid,clearance};if(typeof module!=='undefined')module.exports=api;else root.Mosaic=api;
})(typeof globalThis!=='undefined'?globalThis:this);
