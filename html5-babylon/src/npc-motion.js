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
