import assert from 'node:assert/strict';
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(new URL('./assets/saddle.json',import.meta.url),'utf8'));
assert.equal(data.schema,1);assert.deepEqual(data.parts.map(p=>p.name),['blanket','leather']);
let count=0;
for(const p of data.parts){
 const n=p.positions.length/3;
 assert(Number.isInteger(n)&&n>=100);assert.equal(p.uvs.length,2*n);
 assert(p.positions.every(Number.isFinite)&&p.uvs.every(v=>v>=0&&v<=1));
 assert(p.indices.length%3===0&&p.indices.every(i=>Number.isInteger(i)&&i>=0&&i<n));
 const edges=new Map();
 for(let k=0;k<p.indices.length;k+=3){const [a,b,c]=p.indices.slice(k,k+3);assert(new Set([a,b,c]).size===3);for(const [x,y] of [[a,b],[b,c],[c,a]]){const key=[x,y].sort((a,b)=>a-b).join(':');edges.set(key,(edges.get(key)||0)+1);}}
 assert([...edges.values()].every(n=>n===2));count+=p.indices.length/3;
}
assert(count<=1500);console.log('PASS closed 3D saddle meshes and mobile triangle budget',count);
