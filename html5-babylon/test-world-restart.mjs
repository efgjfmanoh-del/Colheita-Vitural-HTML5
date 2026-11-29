import {test} from 'node:test';import assert from 'node:assert/strict';
import {WORLD_KEYS,ARCHIVE,JOURNAL,captureWorld,archiveAvailable,scheduleWorldRestart,applyWorldRestart} from './src/world-restart.js';
const store=()=>{const map=new Map([['cv.wheat.v1','{"coins":927}'],['cv.pets.v1','{"name":"Lua"}'],['cv.audio.v1','{"volume":20}'],['unrelated','keep']]);return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
test('new world archives original and preserves preferences; swap preserves both worlds',()=>{const s=store(),old=captureWorld(s);scheduleWorldRestart(s,'new');assert.deepEqual(captureWorld(s),old);assert(applyWorldRestart(s));assert(WORLD_KEYS.every(k=>s.getItem(k)===null));assert(archiveAvailable(s));assert.equal(s.getItem('cv.audio.v1'),'{"volume":20}');assert.equal(s.getItem('unrelated'),'keep');s.setItem('cv.wheat.v1','{"coins":8}');const newWorld=captureWorld(s);assert.throws(()=>scheduleWorldRestart(s,'new'));scheduleWorldRestart(s,'swap');applyWorldRestart(s);assert.deepEqual(captureWorld(s),old);scheduleWorldRestart(s,'swap');applyWorldRestart(s);assert.deepEqual(captureWorld(s),newWorld);});
test('failed journal write never changes active world',()=>{const s=store(),old=captureWorld(s);s.setItem=()=>{throw Error('quota')};assert.throws(()=>scheduleWorldRestart(s,'new'));assert.deepEqual(captureWorld(s),old);});
test('interrupted restart recovers from durable journal on next boot',()=>{const s=store(),old=captureWorld(s);scheduleWorldRestart(s,'new');const remove=s.removeItem;s.removeItem=k=>{if(k==='cv.wheat.v1')throw Error('interrupted');remove(k)};assert.throws(()=>applyWorldRestart(s));assert(s.getItem(JOURNAL));s.removeItem=remove;applyWorldRestart(s);assert(!s.getItem(JOURNAL));assert.deepEqual(JSON.parse(s.getItem(ARCHIVE)).world,old);});
test('malformed archive/journal cannot overwrite gameplay',()=>{const s=store(),old=captureWorld(s);s.setItem(ARCHIVE,'{}');assert.throws(()=>scheduleWorldRestart(s,'swap'));s.setItem(JOURNAL,'{}');assert.throws(()=>applyWorldRestart(s));assert.deepEqual(captureWorld(s),old);});

import {worldSlots,scheduleSlotRestart,applySlotRestart,SLOT_JOURNAL} from './src/world-restart.js';
test('four independent worlds preserve legacy archive, exact bytes and preferences',()=>{
 const s=store(),first=captureWorld(s);scheduleWorldRestart(s,'new');applyWorldRestart(s);s.setItem('cv.wheat.v1','{"coins":2}');const second=captureWorld(s);
 assert.equal(worldSlots(s).filter(x=>x.occupied).length,2);
 scheduleSlotRestart(s,3,10);applySlotRestart(s);assert(WORLD_KEYS.filter(k=>k!=='cv.wheat.v1').every(k=>s.getItem(k)===null));assert.equal(JSON.parse(s.getItem('cv.wheat.v1')).starter,true);s.setItem('cv.wheat.v1','{"coins":3}');const third=captureWorld(s);
 scheduleSlotRestart(s,2,20);applySlotRestart(s);assert.deepEqual(captureWorld(s),first);
 scheduleSlotRestart(s,1,30);applySlotRestart(s);assert.deepEqual(captureWorld(s),second);
 scheduleSlotRestart(s,3,40);applySlotRestart(s);assert.deepEqual(captureWorld(s),third);assert.equal(s.getItem('unrelated'),'keep');
});
test('slot journal remains recoverable after partial key failure',()=>{
 const s=store(),first=captureWorld(s);scheduleSlotRestart(s,4,1);const remove=s.removeItem;s.removeItem=k=>{if(k==='cv.wheat.v1')throw Error('fixture');remove(k)};assert.throws(()=>applySlotRestart(s));assert(s.getItem(SLOT_JOURNAL));s.removeItem=remove;applySlotRestart(s);scheduleSlotRestart(s,1,2);applySlotRestart(s);assert.deepEqual(captureWorld(s),first);
});

test('slot switching includes final pagehide writes before durable application',()=>{const s=store();scheduleSlotRestart(s,3,10);s.setItem('cv.worldCalendar.v1','{"late":true}');s.setItem('cv.pets.v1','{"name":"Late"}');const latest=captureWorld(s);applySlotRestart(s);scheduleSlotRestart(s,1,11);applySlotRestart(s);assert.deepEqual(captureWorld(s),latest);});

import {deleteWorldSlot} from './src/world-restart.js';
test('delete only inactive slots, retain legacy original and global settings',()=>{const s=store();scheduleSlotRestart(s,2,1);applySlotRestart(s);assert.throws(()=>deleteWorldSlot(s,2));assert(deleteWorldSlot(s,1));assert(!worldSlots(s)[0].occupied);assert.equal(s.getItem('cv.audio.v1'),'{"volume":20}');});
