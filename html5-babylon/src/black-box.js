// Fixed storage, with chronological snapshots only when exporting a sample.
function ring(capacity) {
 const values = new Array(capacity);
 let cursor = 0, count = 0;
 return {
  add(value) {
   const overwritten = count === capacity;
   values[cursor] = value;
   cursor = (cursor + 1) % capacity;
   count = Math.min(count + 1, capacity);
   return overwritten;
  },
  snapshot() {
   return Array.from({length: count}, (_, i) => values[(cursor - count + i + capacity) % capacity]);
  },
  clear() { values.fill(undefined); cursor = count = 0; }
 };
}

export function createBlackBox({clock=()=>performance.now(),wall=()=>Date.now(),sink=()=>{},interval=2000,limit=64}={}) {
 const events = ring(limit), frames = ring(512);
 let stats = Object.create(null), lastFrame = null, lastFlush = clock(), dropped = 0;
 const recurrence=new Map();let slowWindows=0;
 function event(type, data={}) {
  const severity=/crash|webgl-context-lost/.test(type)?'critical':/error|invalid-position|render-stalled/.test(type)?'error':/stuck|overlap|slow-frames|teleport/.test(type)?'warning':'info';
  const key=type+':'+String(data.id??'').slice(0,64);
  if(!recurrence.has(key)&&recurrence.size>=128)recurrence.delete(recurrence.keys().next().value);
  const occurrence=(recurrence.get(key)??0)+1;recurrence.set(key,occurrence);
  if (events.add({at:wall(), monotonicMs:clock(), type, severity, occurrence, data})) dropped++;
 }
 function measure(name, fn, ...args) {
  const start = clock();
  try { return fn(...args); }
  finally {
   const ms = clock() - start;
   const metric = stats[name] ??= {calls:0,total:0,max:0};
   metric.calls++;
   metric.total += ms;
   metric.max = Math.max(metric.max, ms);
  }
 }
 function frame() {
  const now = clock();
  if (lastFrame !== null) frames.add(now - lastFrame);
  lastFrame = now;
 }
 function flush(state={}, force=false) {
  const now = clock();
  if (!force && now-lastFlush < interval) return null;
  const sorted = frames.snapshot().sort((a,b)=>a-b);
  const count = sorted.length, total = sorted.reduce((sum,ms)=>sum+ms,0);
  const percentile = p => sorted[Math.ceil(count*p)-1] ?? null;
  if(!state.hidden&&!state.title&&!state.regional&&state.ready&&count>=8&&percentile(.95)>33.33){slowWindows++;if(slowWindows===1||slowWindows%5===0)event('slow-frames',{p95Ms:percentile(.95),count,consecutive:slowWindows,hotSystems:Object.entries(stats).sort((a,b)=>b[1].total-a[1].total).slice(0,5).map(([name,v])=>({name,totalMs:v.total,maxMs:v.max,calls:v.calls}))});}else slowWindows=0;
  const report = {schema:1,at:wall(),monotonicMs:now,type:'sample',state,
   frames:{count,fps:total>0?1000*count/total:null,p95Ms:percentile(.95),p99Ms:percentile(.99),
    minMs:sorted[0]??null,minFps:sorted.at(-1)>0?1000/sorted.at(-1):null,maxMs:sorted.at(-1)??null,slow:sorted.filter(ms=>ms>33.33).length,ageMs:lastFrame===null?null:now-lastFrame},
   systems:stats,events:events.snapshot(),dropped};
  try { sink(report); } catch { return null; }
  events.clear(); frames.clear(); stats=Object.create(null); dropped=0; lastFlush=now;
  return report;
 }
 function resetFrame() { lastFrame=null; frames.clear(); }
 return {event,measure,frame,flush,resetFrame};
}

export function diagnosticHistory(limit=60) {
 const samples=ring(limit);
 return {
  record(sample) { samples.add(sample); },
  clear() { samples.clear(); },
  exportNDJSON(maxChars=240000) {
   const rows=[];let size=0;for(const data of samples.snapshot().reverse()){const line=JSON.stringify({type:"web-fallback",at:data.at,data})+"\n";if(size+line.length>maxChars){if(!rows.length)continue;break;}rows.unshift(line);size+=line.length;}return rows.join("");
  },
  exportReport() {
   return {schema:1, title:'EFG Black Box — Colheita Vitural',diagnosticSchema:2, samples:samples.snapshot()};
  }
 };
}

/** Local sampled symptoms only, not inferred root causes. Bounded state and alert rate. */
export function createActorMonitor({clock=()=>performance.now(),interval=2000,stuckMs=10000,cooldown=30000,limit=96,emit=()=>{}}={}){
 const actors=new Map(),alerts=new Map();let last=-Infinity;
 function report(type,id,data,now){
  const key=type+':'+id,old=alerts.get(key);
  if(old!==undefined&&now-old<cooldown)return;
  if(!alerts.has(key)&&alerts.size>=limit*3)alerts.delete(alerts.keys().next().value);
  alerts.set(key,now);emit(type,{id,...data});
 }
 function sample(items,active=true){
  const now=clock();
  if(!active){actors.clear();last=-Infinity;return false;}
  if(now-last<interval)return false;last=now;
  const seen=new Set(),valid=[];
  for(const a of items.slice(0,limit)){
   const id=String(a.id),p=a.position;seen.add(id);
   if(!p||![p.x,p.y,p.z].every(Number.isFinite)){actors.delete(id);report('invalid-position',id,{kind:a.kind},now);continue;}
   const old=actors.get(id),moving=!!a.expected,still=old&&Math.hypot(p.x-old.x,p.y-old.y,p.z-old.z)<.08;
   const since=moving&&still&&old.expected?old.since:now;
   const data={kind:a.kind,goal:a.goal??null,task:a.task??null,position:{x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10,z:Math.round(p.z*10)/10}};
   if(moving&&now-since>=stuckMs)report('actor-stuck',id,{...data,durationMs:now-since},now);
   if(a.trackMotion&&old&&now-old.at<=5000&&Math.hypot(p.x-old.x,p.z-old.z)>20)report('actor-teleport-suspected',id,data,now);
   actors.set(id,{x:p.x,y:p.y,z:p.z,since,expected:moving,at:now});
   if(a.kind==='worker'&&a.upright)valid.push({id,p,data});
  }
  for(const id of actors.keys())if(!seen.has(id))actors.delete(id);
  for(let i=0;i<valid.length;i++)for(let j=i+1;j<valid.length;j++){
   const a=valid[i],b=valid[j];
   if(Math.abs(a.p.y-b.p.y)<.4&&Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)<.18)report('actor-overlap',[a.id,b.id].sort().join('/'),{kind:'worker',position:a.data.position},now);
  }
  return true;
 }
 return {sample};
}
