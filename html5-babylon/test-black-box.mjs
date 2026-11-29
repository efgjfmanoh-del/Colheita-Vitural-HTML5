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
