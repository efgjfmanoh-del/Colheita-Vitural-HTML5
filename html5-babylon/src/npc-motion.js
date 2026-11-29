import {findRouteSteps} from './ecosystem-ai.js';
// Lightweight horizontal capsule approximation. Separation only permits escaping an existing overlap.
export const NPC_RADIUS=.25,PLAYER_RADIUS=.26;
export function bodyContact(next,from,other,radius=.51){
 if(Math.abs(next.y-other.y)>.75)return false;
 const d=(next.x-other.x)**2+(next.z-other.z)**2,limit=radius*radius;
 if(d>=limit)return false;
 if(!from||Math.abs(from.y-other.y)>.75)return true;
 const old=(from.x-other.x)**2+(from.z-other.z)**2;
 return !(old<limit&&d>old+1e-8);
}
export function approachPoint(target,origin,clear,maxRadius=1.35,id=0){
 const candidates=[{x:target.x,z:target.z}];for(const r of [.45,.85,1.2,1.35]){if(r>maxRadius)continue;for(let i=0;i<8;i++){const a=(i+id%8)*Math.PI/4;candidates.push({x:target.x+Math.cos(a)*r,z:target.z+Math.sin(a)*r});}}
 const valid=candidates.filter(p=>clear(p.x,p.z));valid.sort((a,b)=>Math.hypot(a.x-target.x,a.z-target.z)+.10*Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-target.x,b.z-target.z)-.10*Math.hypot(b.x-origin.x,b.z-origin.z));return valid[0]??null;
}
export function progressWatch(state,travel,dt){if(travel>.005)return 0;return Math.min(10,(state||0)+Math.max(0,dt));}

// A conversation suspends work; its duration is not productive time or a route timeout.
export function resumeAfterTalk(task,started,ended){if(!task||!Number.isFinite(started)||!Number.isFinite(ended)||ended<started)return task;return {...task,planned:task.planned+(ended-started),started:0,workSeconds:0};}

// Work requires uninterrupted simulation time at an accessible final work point.
export function advanceWorkTime(elapsed,dt,eligible){if(!eligible)return 0;return Math.min(1.8,(Number.isFinite(elapsed)?Math.max(0,elapsed):0)+(Number.isFinite(dt)?Math.max(0,Math.min(.16,dt)):0));}
// Use the same precision for waypoint advancement and movement arrival.
export function waypointReached(p,v,precise=false,groundY){const limit=precise?.08:.30;if(Math.hypot(p.x-v.x,p.z-v.z)>=limit)return false;const y=Number.isFinite(v.y)?v.y:typeof groundY==='function'?groundY(v.x,v.z):NaN;return Number.isFinite(y)&&Math.abs(p.y-y)<limit;}
// Rotate the traversal start so the first contracted worker does not monopolize the shared path budget.
export function fairWorkerOrder(items,cursor){if(!items.length)return [];const n=((cursor%items.length)+items.length)%items.length;return [...items.slice(n),...items.slice(0,n)];}

export function fieldGatePass(gate,inside,clear){if(!clear(gate.x,gate.z))return null;for(const radius of [.85,1.25,1.65,2.05])for(let i=0;i<16;i++){const a=i*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a),p={x:gate.x+dx*radius,z:gate.z+dz*radius},q={x:gate.x-dx*radius,z:gate.z-dz*radius};if(!inside(p.x,p.z)||inside(q.x,q.z))continue;let valid=true;const n=2*Math.ceil(radius*10);for(let j=0;j<=n;j++){const t=j/n;if(!clear(p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t)){valid=false;break;}}if(valid)return {inside:p,outside:q};}return null;}
export function greetEligible(distance,height,goal,now,next){return Number.isFinite(distance)&&distance>=.55&&distance<=1.55&&Math.abs(height)<.55&&['work','idle'].includes(goal)&&now>=next;}

// Survey the entire edge, not only grid endpoints. Thin fences must never disappear between samples.
export function walkableSegment(a,b,clear,spacing=.22){const length=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(length/spacing));for(let i=0;i<=n;i++){const t=i/n;if(!clear(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;}return true;}
export function roadNetwork(curves){const nodes=[],cells=new Map(),cell=3,key=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell),near=(p,r)=>{const out=[];for(let x=Math.floor((p.x-r)/cell);x<=Math.floor((p.x+r)/cell);x++)for(let z=Math.floor((p.z-r)/cell);z<=Math.floor((p.z+r)/cell);z++)for(const n of cells.get(x+':'+z)||[])if(Math.hypot(n.x-p.x,n.z-p.z)<=r)out.push(n);return out;},link=(a,b)=>{if(a!==b){a.edges.add(b);b.edges.add(a);}},add=p=>{const a=near(p,.18)[0];if(a)return a;const n={x:p.x,z:p.z,id:nodes.length,edges:new Set()};nodes.push(n);const k=key(n.x,n.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(n);return n;};
for(const curve of curves){let last=null;for(let i=0;i<curve.length;i++){const p=curve[i];if(last&&i!==curve.length-1&&Math.hypot(p.x-last.x,p.z-last.z)<1.7)continue;const n=add(p);if(last)link(last,n);last=n;}}
for(const n of nodes)for(const o of near(n,2.6))link(n,o);
return {nodes,near};}
export function routeOnRoads(network,start,goal,clear,findRoute,edgeCache=new Map()){const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),anchors=p=>network.near(p,10).sort((a,b)=>dist(a,p)-dist(b,p)).slice(0,14).filter(n=>walkableSegment(p,n,clear)).slice(0,4);const a=anchors(start),b=anchors(goal);if(!a.length||!b.length)return null;const origin={...start,id:-1},target={...goal,id:-2},ends=new Set(b);const neighbors=n=>{if(n===origin)return a;if(n===target)return [];const out=[];for(const o of n.edges){const k=n.id<o.id?n.id+':'+o.id:o.id+':'+n.id;if(!edgeCache.has(k))edgeCache.set(k,walkableSegment(n,o,clear));if(edgeCache.get(k))out.push(o);}if(ends.has(n))out.push(target);return out;};const path=findRoute(origin,target,neighbors,dist,n=>String(n.id),2200);return path?.slice(1).map(n=>({x:n.x,z:n.z}))??null;}

export function* routeOnRoadsSteps(network,start,goal,clear,edgeCache=new Map()){
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function* anchors(p){const out=[];for(const n of network.near(p,10).sort((a,b)=>dist(a,p)-dist(b,p)).slice(0,14)){yield;if(walkableSegment(p,n,clear)){out.push(n);if(out.length===4)break;}}return out;}
 const a=yield* anchors(start),b=yield* anchors(goal);if(!a.length||!b.length)return null;
 const origin={...start,id:-1},target={...goal,id:-2},ends=new Set(b);
 function* neighbors(n){if(n===origin){yield* a;return;}if(n===target)return;for(const o of n.edges){const k=n.id<o.id?n.id+':'+o.id:o.id+':'+n.id;if(!edgeCache.has(k))edgeCache.set(k,walkableSegment(n,o,clear));yield edgeCache.get(k)?o:null;}if(ends.has(n))yield target;}
 const path=yield* findRouteSteps(origin,target,neighbors,dist,n=>String(n.id),2200);return path?.slice(1).map(n=>({x:n.x,z:n.z}))??null;
}
export function advanceRouteSlice(job,now,budgetMs=3,maxSteps=96){const start=now();let step,count=0;do{step=job.next();count++;if(step.done)return {done:true,value:step.value,count};}while(count<maxSteps&&now()-start<budgetMs);return {done:false,count};}
