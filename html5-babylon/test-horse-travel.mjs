import test from 'node:test';import assert from 'node:assert/strict';import {freshHorse,validHorse,travelNeeds,travelSpeed,restoreNeed,gait,mountStages,smooth,mountFrame} from './src/horse-travel.js';
test('fatigue, rest and food/water',()=>{let n=freshHorse();assert(travelSpeed(n,true)>travelSpeed(n,false));for(let i=0;i<800;i++)n=travelNeeds(n,.12,true,true);assert.equal(n.energy,0);assert.equal(travelSpeed(n,true),0);for(let i=0;i<400;i++)n=travelNeeds(n,.12,false,false);assert(n.energy>.5);assert(validHorse(n));assert(restoreNeed(n,'water').water>n.water);assert.equal(travelSpeed({...n,water:0},false),0);});
test('individual leg and knee motion',()=>{for(const s of ['horse','cow','pig','sheep','chicken','duck']){assert.notDeepEqual(gait(s,.13,.8),gait(s,.31,.8));assert(gait(s,.13,0).every(v=>v.hip===0&&v.knee===0));}assert.notDeepEqual(gait('horse',.13,3.65),gait('horse',.13,9,true));assert.equal(smooth(0),0);assert.equal(smooth(1),1);assert.equal(Object.keys(mountStages).length,7);});

test('exhaustion requires sustained rest, parked state survives JSON',()=>{let n={...freshHorse(),energy:.01,park:{x:10,z:20,yaw:1,tacked:true}};n=travelNeeds(n,.1,false,false);assert(n.exhausted);assert.equal(travelSpeed(n,false),0);for(let i=0;i<200;i++)n=travelNeeds(n,.1,false,false);assert(!n.exhausted);assert(travelSpeed(n,false)>0);assert(validHorse(JSON.parse(JSON.stringify(n))));assert(!validHorse({...n,park:{x:Infinity,z:0,yaw:0,tacked:false}}));});

test('mount transitions are continuous, mirrored and reversible',()=>{
 const phases=['foot','lift','swing','settle'],size=1.48,ground=.08;
 for(const side of [-1,1]){
  for(let i=0;i<phases.length-1;i++)assert.deepEqual(mountFrame(phases[i],1,side,size,ground),mountFrame(phases[i+1],0,side,size,ground));
  assert.deepEqual(mountFrame('down',0,side,size,ground),mountFrame('settle',1,side,size,ground));
  assert.deepEqual(mountFrame('down',1,side,size,ground),mountFrame('foot',0,side,size,ground));
  for(const phase of [...phases,'down'])for(let i=0;i<=20;i++){
   const f=mountFrame(phase,i/20,side,size,ground),other=mountFrame(phase,i/20,-side,size,ground);
   assert(Math.abs(f.position[0]+other.position[0])<1e-9);
   assert(Math.abs(f.position[1]-other.position[1])<1e-9);
   for(let j=0;j<2;j++)for(const k of ['knee','ankle']){const p=f.legs[j][k],q=other.legs[1-j][k];assert(p.every(Number.isFinite));assert(Math.abs(p[0]+q[0])<1e-9);assert(Math.abs(p[1]-q[1])<1e-9);assert(Math.abs(p[2]-q[2])<1e-9);}
  }
 }
});
