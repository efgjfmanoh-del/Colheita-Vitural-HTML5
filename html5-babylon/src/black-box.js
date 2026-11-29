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
 function event(type, data={}) {
  if (events.add({at:wall(), monotonicMs:clock(), type, data})) dropped++;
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
  const report = {schema:1,at:wall(),monotonicMs:now,type:'sample',state,
   frames:{count,fps:total>0?1000*count/total:null,p95Ms:percentile(.95),p99Ms:percentile(.99),
    maxMs:sorted.at(-1)??null,slow:sorted.filter(ms=>ms>33.33).length,ageMs:lastFrame===null?null:now-lastFrame},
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
  exportReport() {
   return {schema:1, title:'EFG Black Box — Colheita Vitural', samples:samples.snapshot()};
  }
 };
}
