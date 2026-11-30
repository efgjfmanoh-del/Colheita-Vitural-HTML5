// Independent diagnostic trail; no save writes, networking or unbounded queues.
export const LEVELS=Object.freeze(['minimal','normal','diagnostic','deep']);
const clip=(v,n=100)=>String(v??'').slice(0,n);
const number=v=>Number.isFinite(v)?Math.round(v*100)/100:null;
const pos=p=>p?{x:number(p.x),y:number(p.y),z:number(p.z)}:null;
const take=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]!==undefined).map(k=>[k,o[k]]));
const keys=['schema','id','kind','type','species','crop','state','job','action','goal','phase','x','y','z','yaw','support','open','color','stock','wood','stone','seeds','grain','coins','xp','level','done','target','claimed','cycle','end','paidUntil','nextAt','penId','hunger','thirst','energy','hygiene','affinity','health','life','needs','width','style','a','b','at','wateredAt','durationMs','stage','capacity','modularIds','food','water','fish','compost','treatments','temperature','hour','minute','day','month','year','season','ready','active','count','reason','result','saved','ok','ms','bytes','from','to','position','revision','route','length','value','mode','part','stack','snap','moveId','roadStyle','roadWidth','roadStart','category','sub','cost','valid','input','dx','dz','travel','blocked','requested','run','swim','depth','fov','slot','tool','selected','panel','control','gesture','pointer','button','checked','disabled','viewport','rect','message','stackTrace','comment','before','after','changes','hash','operation','status','source','time','sections','truncated','sample','key','events','seq','session','levelName','fps','frameMs','minFps','p95Ms','p99Ms','routeSearches','routeCompleted','meshes','activeMeshes','materials','drawCalls','particles','textures','jsHeapBytes','nativePssKb'];
const allow=new Set(keys);
export function clean(value,depth=0){
 if(value===null||value===undefined)return null;
 if(typeof value==='number')return number(value);
 if(typeof value==='boolean')return value;
 if(typeof value==='string')return clip(value,depth===0?160:480);
 if(depth>=5)return null;
 if(Array.isArray(value))return value.slice(0,100).map(v=>clean(v,depth+1));
 if(typeof value==='object'){const out={};for(const k of Object.keys(value).slice(0,100))if(allow.has(k))out[k]=clean(value[k],depth+1);return out;}return null;
}
const rows=(o,fields,n=80)=>Object.entries(o??{}).slice(0,n).map(([id,v])=>({id:clip(id,64),...take(v,fields)}));
const pieces=s=>s?.modular?.pieces??[];
export function worldProjection(s={},detail=false){
 const out={schema:s.schema??null,coins:s.coins??null,xp:s.progress?.xp??null,seeds:s.seeds??null,grain:s.grain??null,compost:s.compost??null,treatments:s.treatments??null,nature:take(s.nature,['wood','stone']),fish:s.fishery?.fish??null,counts:{plots:Object.keys(s.plots??{}).length,pieces:pieces(s).length,roads:s.roadEdits?.paths?.length??0,workers:s.workers?.items?.length??0,animals:s.husbandry?.animals?.length??0,land:s.progress?.land?.length??0,missions:Object.keys(s.progress?.missions??{}).length,pens:s.extraPens?.length??0},stocks:rows(s.stocks,['seeds','grain'],40)};
 if(detail){out.plots=rows(s.plots,['crop','state','wateredAt','durationMs']);out.missions=rows(s.progress?.missions,['done','target','claimed','cycle','end'],40);out.pieces=pieces(s).slice(0,80).map(p=>take(p,['id','kind','x','y','z','yaw','support','open','stock','color']));out.roads=(s.roadEdits?.paths??[]).slice(0,50).map(p=>take(p,['id','a','b','style','width']));out.removedRoads=(s.roadEdits?.removed??[]).slice(0,80);out.removedBridges=(s.modular?.removedBridges??[]).slice(0,20);out.workers=(s.workers?.items??[]).slice(0,30).map(w=>({...take(w,['id','job','paidUntil','nextAt']),life:take(w.life,['goal','hunger','thirst','energy','hygiene','affinity'])}));out.animals=(s.husbandry?.animals??[]).slice(0,60).map(a=>take(a,['id','species','penId','hunger','thirst','health','affinity','needs']));out.household=take(s.household,['hunger','thirst','energy','hygiene']);out.land=(s.progress?.land??[]).slice(0,100);out.installations=rows(s.installations,['stage'],40);out.pens=(s.extraPens??[]).slice(0,20).map(p=>take(p,['id','species','x','z','modularIds']));out.truncated=out.pieces.length<out.counts.pieces||out.plots.length<out.counts.plots||out.roads.length<out.counts.roads;}
 return out;
}
export function stateDiff(before,after){const changes=[];for(const k of new Set([...Object.keys(before??{}),...Object.keys(after??{})])){if(JSON.stringify(before?.[k])!==JSON.stringify(after?.[k]))changes.push({key:k,before:before?.[k]??null,after:after?.[k]??null});}return changes;}
export function fingerprint(raw){let h=2166136261;for(let i=0;i<raw.length;i+=Math.max(1,Math.floor(raw.length/4096))){h=Math.imul(h^raw.charCodeAt(i),16777619);}return (h>>>0).toString(16);}
export function createGameTrail({clock=()=>performance.now(),wall=()=>Date.now(),session='game-'+Date.now(),limit=240,byteLimit=80000,context=()=>({})}={}){
 let level='normal',seq=0,events=[],pending=[],bytes=0,dropped=0,lastDrain=0;const last=new Map();
 function event(type,data={},options={}){try{
  if(level==='minimal'&&!options.important)return null;
  if(options.deep&&level!=='deep'&&level!=='diagnostic')return null;
  const now=clock(),key=options.throttleKey??type;
  if(options.throttle&&now-(last.get(key)??-Infinity)<options.throttle)return null;
  if(options.throttle){last.set(key,now);if(last.size>128)last.delete(last.keys().next().value);}
  let ctx={};try{ctx=clean(context());}catch{}
  const row={seq:++seq,session,at:wall(),monotonicMs:number(now),type:clip(type,72),data:clean(data),context:ctx};
  const size=JSON.stringify(row).length;if(size>16000){row.data={truncated:true};}
  const n=JSON.stringify(row).length;events.push(row);pending.push(row);bytes+=n;
  while(events.length>limit||bytes>byteLimit){const removed=events.shift();bytes-=JSON.stringify(removed).length;dropped++;}
  if(pending.length>limit){const excess=pending.length-limit;pending.splice(0,excess);dropped+=excess;}
  return row;
 }catch{return null;}}
 function drain(max=17000){const list=[];let size=0;while(pending.length){const row=pending[0],n=JSON.stringify(row).length;if(n+size>max){if(!list.length){pending.shift();dropped++;continue;}break;}pending.shift();list.push(row);size+=n;}lastDrain=clock();return {schema:2,session,level,events:list,dropped,seq,pending:pending.length};}
 function mark(comment=''){return event('manual-marker',{comment:clip(comment,160)},{important:true});}
 function recent(n=100){return events.slice(-n);}
 function clear(){events=[];pending=[];bytes=0;dropped=0;last.clear();}
 return {event,drain,mark,recent,clear,setLevel(v){if(LEVELS.includes(v)){level=v;return true;}return false;},get level(){return level;},get seq(){return seq;},get session(){return session;}};
}
export function captureUI(doc,trail){
 const control=target=>target?.closest?.('button,select,input,summary,[role=button],canvas,#joystick');
 const identity=el=>clip(el.id||el.dataset?.action||el.dataset?.trade||el.dataset?.transfer||el.dataset?.appearance||el.dataset?.slot||(el.tagName+':'+Array.from(el.parentElement?.children??[]).indexOf(el)+':'+fingerprint(el.textContent??'')),100);
 const context=el=>({control:identity(el),panel:el.closest('dialog,[id$="-panel"],[id$="-menu"]')?.id??null,disabled:!!el.disabled});
 const touch=e=>{const el=control(e.target);if(!el)return;trail.event('ui-'+e.type,{...context(el),gesture:e.pointerType??'keyboard',pointer:e.pointerId??null,x:number(e.clientX/Math.max(1,doc.defaultView.innerWidth)),z:number(e.clientY/Math.max(1,doc.defaultView.innerHeight))},{deep:e.type==='pointercancel',throttle:e.type==='click'?0:30,throttleKey:e.type+':'+(e.pointerId??'mouse')});};
 for(const name of ['pointerdown','pointerup','pointercancel','click'])doc.addEventListener(name,touch,true);
 doc.addEventListener('change',e=>{const el=control(e.target);if(!el)return;const safe=el.tagName==='SELECT'||['range','number','checkbox','radio'].includes(el.type);trail.event('ui-change',{...context(el),value:safe?clip(el.value,80):null,checked:!!el.checked});},true);
 doc.addEventListener('scroll',e=>{const el=e.target;if(el?.id)trail.event('ui-scroll',{control:clip(el.id),x:number(el.scrollLeft),z:number(el.scrollTop)},{deep:true,throttle:250,throttleKey:'scroll:'+el.id});},true);
 doc.addEventListener('close',e=>trail.event('ui-close',{panel:e.target?.id??null}),true);
}

// Keep native samples below the bridge's 64 KiB UTF-8 limit. The full recent trail remains in memory.
export function boundReport(report,maxBytes=60000){
 const size=()=>new TextEncoder().encode(JSON.stringify(report)).length;
 if(size()<=maxBytes)return report;
 report.state.truncated=true;
 const world=report.state.world;
 if(world)for(const k of ['plots','pieces','roads','workers','animals','missions','pens','installations','stocks']){if(Array.isArray(world[k])){world[k]=world[k].slice(0,12);world.truncated=true;}}
 if(Array.isArray(report.state.actors))report.state.actors=report.state.actors.slice(0,16);
 if(size()<=maxBytes)return report;
 if(report.state.marker?.preceding)report.state.marker.preceding=report.state.marker.preceding.slice(-30);
 if(report.trail?.events)while(report.trail.events.length>1&&size()>maxBytes){report.trail.events.shift();report.trail.dropped++;}
 if(size()>maxBytes&&report.state.world)report.state.world={schema:world.schema,coins:world.coins,xp:world.xp,counts:world.counts,truncated:true};
 if(size()>maxBytes)report.events=report.events.slice(-8);
 return report;
}
export function scalarProjection(s){
 const flat={};for(const k of ['schema','coins','xp','seeds','grain','compost','treatments','fish'])flat[k]=s[k]??null;
 for(const k of Object.keys(s.nature??{}))flat['nature:'+k]=s.nature[k];
 for(const k of Object.keys(s.counts??{}))flat['count:'+k]=s.counts[k];
 for(const row of s.stocks??[])for(const k of ['seeds','grain'])flat['stock:'+row.id+':'+k]=row[k]??null;
 return flat;
}
