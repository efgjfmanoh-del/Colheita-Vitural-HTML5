import test from 'node:test';import assert from 'node:assert/strict';import {createBlackBox,diagnosticHistory} from './src/black-box.js';
test('bounded event queue, timing and slow frames; flush has no save data',()=>{let t=0;const out=[],q=createBlackBox({clock:()=>t,wall:()=>123,sink:r=>out.push(r),limit:3});q.frame();t=20;q.frame();t=120;q.frame();for(let i=0;i<5;i++)q.event('action',{i});q.measure('workers',()=>{t+=7;});assert.equal(q.flush(),null);t=2000;const r=q.flush({workers:24});assert.equal(r.events.length,3);assert.equal(r.dropped,2);assert.equal(r.frames.slow,1);assert.equal(r.frames.p95Ms,100);assert.equal(r.systems.workers.max,7);assert.equal(r.state.workers,24);assert.equal(out.length,1);assert.equal(q.flush({},true).events.length,0);});
test('error propagates through measured subsystem and pause excludes idle gap',()=>{let t=0;const q=createBlackBox({clock:()=>t,wall:()=>0});assert.throws(()=>q.measure('render',()=>{t+=5;throw Error('fixture');}));q.frame();q.resetFrame();t=10000;q.frame();const r=q.flush({},true);assert.equal(r.frames.count,0);assert.equal(r.systems.render.max,5);});
test('sobrecarga mantém ordem e uma falha de escrita permite recuperar a amostra',()=>{
 let now=0, fail=true;
 const box=createBlackBox({clock:()=>now,limit:4,sink:()=>{if(fail)throw Error('fixture');}});
 box.frame();
 for(let i=1;i<=640;i++){now+=i;box.frame();box.event('fixture',{i});}
 assert.equal(box.flush({},true),null);
 fail=false;
 const report=box.flush({},true);
 assert.equal(report.frames.count,512);
 assert.equal(report.frames.p99Ms,635);
 assert.equal(report.dropped,636);
 assert.deepEqual(report.events.map(e=>e.data.i),[637,638,639,640]);
 assert.equal(report.events.at(-1).monotonicMs,now);
 assert.equal(box.flush({},true).frames.p99Ms,null);
});

test('exportação conserva as últimas sessões de amostragem em ordem',()=>{
 const history=diagnosticHistory(2);
 for (let n=0;n<5;n++) history.record({n});
 assert.deepEqual(history.exportReport().samples,[{n:3},{n:4}]);
});

import {adaptiveResolution} from './src/adaptive-resolution.js';
test('QHD reage à carga e recupera resolução após três janelas estáveis',()=>{
 const q=adaptiveResolution();
 for(let i=0;i<10;i++)q.sample(40);
 assert.equal(q.height,720);
 q.sample(15);q.sample(22);q.sample(15);q.sample(15);
 assert.equal(q.height,720);assert(q.sample(15));assert.equal(q.height,900);
 q.reset();assert.equal(q.height,1440);
});

import {createActorMonitor} from './src/black-box.js';
test('sampled actors distinguish waiting, movement, overlap, pause and invalid coordinates',()=>{
 let now=0;const out=[],monitor=createActorMonitor({clock:()=>now,interval:1000,stuckMs:3000,cooldown:10000,emit:(type,data)=>out.push({type,data})});
 const a={id:'worker-1',kind:'worker',position:{x:1,y:0,z:2},expected:true,upright:true,goal:'work'};
 const b={...a,id:'worker-2',expected:false};
 monitor.sample([a,b]);assert.equal(out[0].type,'actor-overlap');
 for(now=1000;now<=5000;now+=1000)monitor.sample([a,b]);
 assert.equal(out.filter(x=>x.type==='actor-stuck').length,1);
 assert.equal(out.find(x=>x.type==='actor-stuck').data.id,a.id);
 monitor.sample([],false);now=8000;monitor.sample([a]);
 assert.equal(out.filter(x=>x.type==='actor-stuck').length,1);
 now=9000;monitor.sample([{...a,position:{x:NaN,y:0,z:0}}]);assert.equal(out.at(-1).type,'invalid-position');
});
test('classification, recurrence and FPS minimum preserve report schema',()=>{
 let now=0;const box=createBlackBox({clock:()=>now});
 box.event('js-error');box.event('js-error');box.event('webgl-context-lost');
 box.frame();now=20;box.frame();now=120;box.frame();
 const r=box.flush({},true);assert.equal(r.schema,1);assert.equal(r.frames.minFps,10);
 assert.deepEqual(r.events.map(e=>[e.severity,e.occurrence]),[['error',1],['error',2],['critical',1]]);
});

test('slow-frame diagnosis includes measured system costs',()=>{let now=0;const b=createBlackBox({clock:()=>now});for(let i=0;i<10;i++){b.frame();b.measure('example',()=>{now+=12});now+=38;}const r=b.flush({ready:true},true);assert(r.events.some(e=>e.type==='slow-frames'&&e.data.hotSystems[0].name==='example'));});

 test('Android fallback preserves manual marker and bounded valid NDJSON',()=>{const h=diagnosticHistory(3);h.record({at:1,events:[]});h.record({at:2,events:[{type:'manual-marker'}]});const rows=h.exportNDJSON().trim().split('\n').map(JSON.parse);assert.equal(rows.length,2);assert.equal(rows[1].data.events[0].type,'manual-marker');assert.equal(rows[1].type,'web-fallback');assert.equal(h.exportNDJSON(1),'');});

import {createGameTrail,worldProjection,stateDiff,fingerprint,clean} from './src/game-diagnostics.js';
test('game trail maintains chronological sequence, bounded retention, levels and privacy',()=>{let now=0;const q=createGameTrail({clock:()=>now,wall:()=>now,limit:4,context:()=>({panel:'world',name:'private'})});for(let i=0;i<8;i++){now++;q.event('click',{id:i,name:'private'});}assert.deepEqual(q.recent().map(e=>e.seq),[5,6,7,8]);assert(!JSON.stringify(q.recent()).includes('private'));q.setLevel('minimal');assert.equal(q.event('click'),null);q.mark('fixture');assert.equal(q.recent().at(-1).type,'manual-marker');assert(q.drain().events.length<=4);assert.equal(q.drain().events.length,0);});
test('world snapshots and changes keep canonical save intact and do not expose names',()=>{const s={schema:1,coins:20,progress:{xp:10,land:['wheat']},modular:{pieces:[{id:1,kind:'beam',x:2,y:3,z:4}]},workers:{items:[{id:1,name:'private',job:'wheat'}]}};const raw=JSON.stringify(s),before=worldProjection(s,true);assert.equal(before.pieces[0].kind,'beam');assert(!JSON.stringify(before).includes('private'));assert.equal(JSON.stringify(s),raw);assert.equal(stateDiff(before,{...before,coins:30})[0].key,'coins');assert.equal(fingerprint(raw),fingerprint(raw));assert.equal(clean({password:'secret',id:'safe'}).id,'safe');});
test('throttling and error markers remain bounded',()=>{let n=0;const q=createGameTrail({clock:()=>n});q.event('move',{x:1},{throttle:500});n=100;q.event('move',{x:2},{throttle:500});n=600;q.event('move',{x:3},{throttle:500});assert.equal(q.recent().length,2);q.clear();assert.equal(q.recent().length,0);});

import {boundReport,scalarProjection} from './src/game-diagnostics.js';
test('oversized report preserves marker and reduces snapshot before Android delivery',()=>{const report={state:{world:{pieces:Array.from({length:80},()=>({kind:'木'.repeat(1000)})),coins:10,counts:{pieces:80}},marker:{comment:'fixture',preceding:Array.from({length:100},(_,seq)=>({seq,type:'click'}))}},trail:{events:[],dropped:0},events:[]};boundReport(report);assert(new TextEncoder().encode(JSON.stringify(report)).length<=60000);assert.equal(report.state.marker.comment,'fixture');assert(report.state.truncated);});
test('resource delta retains inventory counts rather than empty object summaries',()=>{const a=scalarProjection(worldProjection({nature:{wood:7},stocks:{corn:{seeds:5,grain:2}}})),b=scalarProjection(worldProjection({nature:{wood:3},stocks:{corn:{seeds:6,grain:2}}}));assert(stateDiff(a,b).some(x=>x.key==='nature:wood'&&x.before===7&&x.after===3));assert(stateDiff(a,b).some(x=>x.key==='stock:corn:seeds'&&x.after===6));});
