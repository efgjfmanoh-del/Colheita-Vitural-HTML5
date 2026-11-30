// Persistent, in-game mission chains and starter property progression. No wall-clock expiry.
const int=n=>Number.isSafeInteger(n)&&n>=0;
const events=[['till','plant','water','harvest','sell','grass','fish','fertilize','treat','irrigate'],['grass','fish','chop','mine','repair','paint','build'],['plant','water','harvest','sell','fish','grass','repair','care','social']];
export const DORM_TIERS=[{level:3,cost:250,cols:2,floors:1,rooms:4},{level:7,cost:900,cols:4,floors:1,rooms:8},{level:12,cost:2200,cols:6,floors:2,rooms:24}];
const fieldSpec={milho:[1,150],arroz:[2,250],tomate:[3,350],alface:[3,350],cenoura:[4,450],ervilha:[4,450],ervas:[5,550],batata:[5,600],cebola:[6,650],alho:[6,650],mandioca:[7,750],feijao:[7,750],abobora:[8,850],melancia:[9,950],melao:[9,950],pepino:[10,1100],frutiferas:[6,700]};
export const fieldOffer=id=>id==='trigo'?{level:1,cost:100}:fieldSpec[id]?{level:fieldSpec[id][0],cost:fieldSpec[id][1]}:null;
export const careerLevel=p=>Math.max(0,Math.floor((1+Math.sqrt(1+Math.max(0,p.xp)*.08))/2)-1);
export const freshCareer=(starter=false)=>({schema:1,starter,worldLayout:starter?2:1,fields:[],dorm:starter?0:3,lanes:[0,0,0],tasks:['till','grass','plant'],done:[0,0,0],completed:0,pending:0});
export function validCareer(c){return c?.schema===1&&typeof c.starter==='boolean'&&(c.worldLayout===undefined||[1,2].includes(c.worldLayout))&&Array.isArray(c.fields)&&new Set(c.fields).size===c.fields.length&&c.fields.every(id=>!!fieldOffer(id))&&int(c.dorm)&&c.dorm<=3&&Array.isArray(c.lanes)&&c.lanes.length===3&&c.lanes.every(int)&&(c.tasks===undefined||Array.isArray(c.tasks)&&c.tasks.length===3&&c.tasks.every(e=>events.some(pool=>pool.includes(e))))&&Array.isArray(c.done)&&c.done.length===3&&c.done.every(n=>int(n)&&n<=3)&&int(c.completed)&&int(c.pending);}
export const starterFarm=p=>p?.career?.starter===true;
export const fieldOwned=(p,id)=>!starterFarm(p)||id==='trigo'||p.career.fields.includes(id);
export const bedOwned=(p,field,bed,index)=>!starterFarm(p)||(field==='trigo'?(p.career.fields.includes('trigo')||index<2):fieldOwned(p,field));
export function buyField(s,id){const c=s.progress.career,a=fieldOffer(id);if(!c?.starter||!a||c.fields.includes(id)||careerLevel(s.progress)<a.level||s.coins<a.cost)return false;s.coins-=a.cost;c.fields.push(id);return true;}
export const dormSpec=p=>DORM_TIERS[(p?.career?.dorm??3)-1]??null;
export function allowedRooms(p){const t=dormSpec(p);if(!t)return [];if(t.floors===2)return Array.from({length:24},(_,i)=>i);return [...Array.from({length:t.cols},(_,i)=>i),...Array.from({length:t.cols},(_,i)=>12+i)];}
export const hireLimit=p=>!starterFarm(p)?24:Math.min(allowedRooms(p).length,careerLevel(p)<3?0:careerLevel(p)<4?1:careerLevel(p)<7?2:careerLevel(p)<12?8:24);
export function upgradeDorm(s){const c=s.progress.career,t=DORM_TIERS[c?.dorm??3];if(!c?.starter||!t||careerLevel(s.progress)<t.level||s.coins<t.cost)return false;s.coins-=t.cost;c.dorm++;return true;}
function nextTask(p,i,n){const pool=events[i].filter(e=>!starterFarm(p)||!['care','social','build','paint','fertilize','treat','irrigate','repair'].includes(e)||careerLevel(p)>=2);return pool[n%pool.length];}
export function careerMissions(p){const c=p.career;if(!c)return [];return events.map((pool,i)=>{const n=c.lanes[i],event=c.tasks?.[i]??nextTask(p,i,n),target=1+Math.min(2,Math.floor(n/pool.length));return {id:'career-'+i,event,target,done:c.done[i],reward:12+target*8};});}
export function careerRecord(p,event,units){const c=p.career;if(!c||!int(units)||!units)return;const active=careerMissions(p);c.tasks??=active.map(m=>m.event);for(const [i,m] of active.entries()){if(m.event!==event)continue;c.done[i]+=Math.min(units,m.target-c.done[i]);if(c.done[i]>=m.target){c.done[i]=0;c.lanes[i]++;c.tasks[i]=nextTask(p,i,c.lanes[i]);c.completed++;c.pending+=m.reward;}}}
export function settleCareer(s){const c=s.progress?.career;if(c?.pending&&int(s.coins+c.pending)){s.coins+=c.pending;c.pending=0;}return s;}
export function hygiene(home,elapsed,minute=5000){const since=k=>Math.max(0,elapsed-(home?.[k]??0))/minute;return {hygiene:Math.max(0,Math.round(100-since('lastWash')/6)),bladder:Math.min(100,Math.round(since('lastToilet')/3))};}

export const zoneLevel=id=>({chicken:2,barn:3,duck:4,pig:5,cow:6,sheep:7,horse:8}[id]??0);
export const zoneUnlocked=(p,id)=>!starterFarm(p)||careerLevel(p)>=zoneLevel(id);
export function skipCareer(p,id){const c=p.career,i=Number(String(id).replace('career-',''));if(!c||!Number.isInteger(i)||i<0||i>2||id!=='career-'+i)return false;c.tasks??=careerMissions(p).map(m=>m.event);c.lanes[i]++;c.done[i]=0;c.tasks[i]=nextTask(p,i,c.lanes[i]);return true;}
