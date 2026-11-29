// Ecological cells are independent of meshes and the existing farm economy.
// Only disturbances are saved; untouched terrain is deterministic.
export const GROUND_CELL=4,MAX_GROUND_CELLS=512,GROUND_DAY=7200000;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export function cellKey(x,z){return Math.floor(x/GROUND_CELL)+':'+Math.floor(z/GROUND_CELL);}
export function cellCenter(key){const [x,z]=key.split(':').map(Number);return {x:(x+.5)*GROUND_CELL,z:(z+.5)*GROUND_CELL};}
export function cellRandom(x,z,salt=0){let n=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(salt|0,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
export function validGroundMap(o){return !!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length<=MAX_GROUND_CELLS&&Object.entries(o).every(([k,v])=>/^-?\d{1,5}:-?\d{1,5}$/.test(k)&&v&&Number.isSafeInteger(v.at)&&v.at>=0&&['grass','wear'].every(n=>Number.isFinite(v[n])&&v[n]>=0&&v[n]<=1));}
export function groundClimate(w={},season=0,history=[]){const wet=[w,...history].reduce((n,v,i)=>n+(v?.rain?[.38,.18,.08][i]??0:0),0),temp=Number.isFinite(w.temperature)?w.temperature:21;return {moisture:clamp(.24+wet+(season===0?.06:season===2?-.06:0)-(temp>28?.07:0)),growth:[.95,.68,.35,1][season]??.8,heat:clamp((temp-15)/22)};}
export function groundSample(map,key,now,climate){const [x,z]=key.split(':').map(Number),base=.52+.42*cellRandom(x,z,1),old=map[key],days=old?Math.max(0,now-old.at)/GROUND_DAY:0,wear=old?clamp(old.wear-days*.045):0,grass=old?Math.min(base,old.grass+days*(.22+.8*climate.moisture)*climate.growth):base;return {grass:clamp(grass*(1-.30*wear)),rawGrass:grass,wear,moisture:climate.moisture,flower:cellRandom(x,z,2)>.73&&climate.growth>.5&&grass>.45,soil:climate.moisture>.70?'mud':climate.moisture>.48?'damp':'dry'};}
export function disturbGround(map,key,now,climate,kind){const q=groundSample(map,key,now,climate);let grass=q.rawGrass,wear=q.wear;if(kind==='cut'){if(grass<.22)return null;grass=.08;}else if(kind==='graze'){if(grass<.15)return null;grass=Math.max(.08,grass-.075);}else if(kind==='step'){wear=clamp(wear+.045);}else return null;return {at:Math.floor(now),grass,wear};}
export function mergeGround(map,changes){const out={...map,...changes},entries=Object.entries(out);if(entries.length>MAX_GROUND_CELLS){entries.sort((a,b)=>b[1].at-a[1].at||a[0].localeCompare(b[0]));return Object.fromEntries(entries.slice(0,MAX_GROUND_CELLS));}return out;}
export function visibleEcology(weather={},climate={},habitat={},quality='equilibrado'){
 const cap={economico:5,equilibrado:9,alto:12,qhd:12}[quality]??9,night=!!weather.night,wet=!!weather.rain,storm=weather.kind==='storm',water=!!habitat.water,green=!!habitat.green,moist=climate.moisture??0;
 const choices=[];
 if(night&&!storm&&green&&moist>.33)choices.push('firefly','firefly','cricket');
 if(water&&!storm)choices.push('fish',...(night||wet?['frog']:['dragonfly','capybara']), 'fish',...(!night&&!wet?['dragonfly']:[]));
 if(green&&!night&&!wet)choices.push('ant','ladybug','butterfly','ant');
 if(green&&moist>.48&&!storm)choices.push('worm');if(green&&night&&!storm)choices.push('armadillo','rodent');if(green&&!night&&!wet&&!storm)choices.push('rabbit');
 return choices.slice(0,cap);
}
export function climateDetails(weather,calendar,climate){const hour=calendar.hour+calendar.minute/60,dawn=Math.max(0,1-Math.abs(hour-6)/2),fog=clamp(dawn*(.3+climate.moisture*.65)+(weather.kind==='rain'?.12:weather.kind==='storm'?.20:0)),dew=dawn*climate.moisture;return {fog,dew,flash:weather.kind==='storm'&&calendar.minute%19===0&&cellRandom(calendar.absoluteDay,calendar.hour,calendar.minute)>.42};}

// Ecological services are simulated independently of visibility/camera and never require actor meshes.
export const POLLINATOR_CROPS=Object.freeze(['strawberry','sunflower','melon','watermelon','pumpkin','cucumber']);
export function ecologyServices(soil,crop,weather,calendar,hours,flowering){const dt=Math.max(0,hours),day=calendar.hour>=6&&calendar.hour<18,active=day&&!weather.rain&&weather.kind!=='storm'&&weather.temperature>=13&&weather.temperature<=34,moisture=soil.moisture??.4;const beneficial=clamp((soil.beneficial??0)+dt*(active&&moisture>.28&&moisture<.90?.11:-.035));const pollination=clamp((soil.pollination??0)+(flowering&&active&&POLLINATOR_CROPS.includes(crop)?.22*dt:0));const worms=moisture>.48&&moisture<.92?dt*.004:0;return {beneficial,pollination,pestControl:beneficial*(active?.012:.003)*dt,fertilityGain:worms};}

export function validDiscoveries(list){return Array.isArray(list)&&list.length<=64&&new Set(list).size===list.length&&list.every(k=>typeof k==='string'&&/^(area|fauna):[a-z][a-z0-9-]{0,31}$/.test(k));}
export function addDiscoveries(list,keys){if(!validDiscoveries(list))return list;return [...new Set([...list,...keys.filter(k=>validDiscoveries([k]))])].slice(0,64);}

// Destinations stay on existing terrain and never bypass collision tests.
export function animalIntent(weather,condition){return weather.kind==='storm'||weather.rain?'shelter':weather.night?'rest':condition<70?'feed':'wander';}
export function shelterTarget(pen,origin,id,clear){const width=pen.id==='barn'?7:pen.extra?3.4:pen.species==='cow'?6.4:pen.species==='sheep'?6:pen.species==='chicken'?4.4:5,front=pen.z+pen.hz-4.35,points=[];for(const dz of [-.42,-.72,-1.05,-1.40])for(let i=0;i<9;i++){const x=pen.x+(((i+id)%9)-4)*Math.min(.58,width/10),z=front+dz;if(Math.abs(x-pen.x)<pen.hx-.65&&Math.abs(z-pen.z)<pen.hz-.65&&clear(x,z))points.push({x,z});}points.sort((a,b)=>Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-origin.x,b.z-origin.z));return points[0]??null;}
export function seasonalLitter(season,wind,moisture){return {leaves:clamp(([.25,.90,.42,.18][season]??.3)+wind*.035),dew:clamp(moisture),drift:clamp(wind/10)};}

// Mammals use stable world-space territories, not player-relative spawn points.
export function mammalHabitat(kind,site){if(!site||!site.clear||site.built||site.road)return false;return kind==='capybara'?site.bank>=.65&&site.bank<=3:kind==='armadillo'?site.woodland&&site.bank>2:kind==='rodent'?site.woodland&&site.bank>1:kind==='rabbit'?site.woodland&&site.bank>2:false;}
export function mammalHome(kind,sites,player,previous){const dist=p=>Math.hypot(p.x-player.x,p.z-player.z);if(previous&&mammalHabitat(kind,previous)&&dist(previous)<=24)return previous;return sites.filter(s=>mammalHabitat(kind,s)&&dist(s)>=8&&dist(s)<=20).sort((a,b)=>a.x-b.x||a.z-b.z)[0]??null;}
export function ecologyScanDue(forced,ready,remaining,changed,since){return forced||!ready||remaining<=0||(changed&&since>=.65);}
export function grassCutFrame(age){const t=Math.max(0,Math.min(1,age/.9)),swing=(1-Math.cos(t*Math.PI*2))/2;return {swing,impact:t>=.5,done:t>=1};}

// Write only changed Float32 matrix values, preserving the existing scale/lean transform.
export function writeEcologyMatrix(buffer,index,x,y,z,sx,sy,sz,leanX=0,leanZ=0){const o=index*16,values=[sx,leanX*sy,sy,leanZ*sy,sz,x,y,z,1],slots=[0,4,5,6,10,12,13,14,15];let changed=false;for(let i=0;i<slots.length;i++){const value=Math.fround(values[i]??1);if(buffer[o+slots[i]]!==value){buffer[o+slots[i]]=value;changed=true;}}return changed;}
