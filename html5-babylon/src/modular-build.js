// Independent structural elements, saved with their exact world transform and material cost.
export const PARTS=Object.freeze({
 foundation:{group:'Fundação',name:'Fundação de pedra',icon:'🧱',size:[2,.22,2],cost:[0,2],walk:true},
 column:{group:'Estrutura',name:'Coluna de madeira',icon:'🪵',size:[.26,2.5,.26],cost:[2,0]},
 beam:{group:'Estrutura',name:'Viga',icon:'🪵',size:[2,.24,.24],cost:[1,0]},
 wall:{group:'Paredes',name:'Parede de madeira',icon:'▥',size:[2,2.5,.16],cost:[2,0]},
 floor:{group:'Pisos e coberturas',name:'Piso de madeira',icon:'▦',size:[2,.18,2],cost:[2,0],walk:true},
 roof:{group:'Pisos e coberturas',name:'Cobertura',icon:'⌂',size:[2.2,.18,2.2],cost:[2,0]},
 fence:{group:'Cercas e recintos',name:'Módulo de cerca',icon:'▤',size:[1.8,1,.12],cost:[1,0]},
 bench:{group:'Mobília e decoração',name:'Banco de madeira',icon:'🪑',size:[1.25,.48,.45],cost:[1,0]},
 planter:{group:'Mobília e decoração',name:'Jardineira de pedra',icon:'🪴',size:[.75,.45,.65],cost:[0,1]},
 step:{group:'Estrutura',name:'Degrau',icon:'▰',size:[1.2,.24,.45],cost:[1,0],walk:true}
});
const count=n=>Number.isSafeInteger(n)&&n>=0;
export const freshModular=()=>({schema:1,next:1,pieces:[]});
export const top=p=>p.y+PARTS[p.kind].size[1];
export function local(p,x,z){const a=p.yaw,c=Math.cos(a),s=Math.sin(a),dx=x-p.x,dz=z-p.z;return {x:dx*c-dz*s,z:dx*s+dz*c};}
export function contains(p,x,z,margin=0){const q=local(p,x,z),[w,,d]=PARTS[p.kind].size;return Math.abs(q.x)<=w/2+margin&&Math.abs(q.z)<=d/2+margin;}
export function corners(p){const [w,,d]=PARTS[p.kind].size,c=Math.cos(p.yaw),s=Math.sin(p.yaw);return [[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]].map(([x,z])=>({x:p.x+x*c+z*s,z:p.z-x*s+z*c}));}
function horizontalOverlap(a,b){const aa=corners(a),bb=corners(b);return [a.yaw,b.yaw].every(t=>[[Math.cos(t),-Math.sin(t)],[Math.sin(t),Math.cos(t)]].every(([x,z])=>{const u=aa.map(p=>p.x*x+p.z*z),v=bb.map(p=>p.x*x+p.z*z);return Math.min(Math.max(...u),Math.max(...v))-Math.max(Math.min(...u),Math.min(...v))>.015;}));}
export function overlap(a,b){return Math.min(top(a),top(b))-Math.max(a.y,b.y)>.015&&horizontalOverlap(a,b);}
export function validModular(s){if(s?.schema!==1||!count(s.next)||s.next<1||!Array.isArray(s.pieces)||s.pieces.length>400)return false;const seen=new Map();for(const p of s.pieces){if(!p||!Object.hasOwn(PARTS,p.kind)||!count(p.id)||p.id<1||p.id>=s.next||seen.has(p.id)||![p.x,p.y,p.z,p.yaw].every(Number.isFinite)||Math.abs(p.x)>1000||Math.abs(p.z)>1000||Math.abs(p.y)>100||p.support!==null&&(!seen.has(p.support)||Math.abs(top(seen.get(p.support))-p.y)>.025||!horizontalOverlap(seen.get(p.support),p)))return false;if([...seen.values()].some(q=>overlap(q,p)))return false;seen.set(p.id,p);}return true;}
export function candidate(s,kind,x,z,yaw,ground,stack=false){if(!Object.hasOwn(PARTS,kind)||![x,z,yaw,ground].every(Number.isFinite))return null;const p={id:s.next,kind,x,z,y:ground,yaw,support:null};if(stack){const support=s.pieces.filter(q=>horizontalOverlap(q,p)&&['foundation','column','beam','floor','wall','step'].includes(q.kind)).sort((a,b)=>top(b)-top(a))[0];if(!support)return null;p.y=top(support);p.support=support.id;}return p;}
export function placeModular(state,p){const s=state.modular??freshModular(),d=PARTS[p?.kind];if(!d||!validModular(s)||p.id!==s.next||s.pieces.length>=400||!count(state.nature.wood)||!count(state.nature.stone)||state.nature.wood<d.cost[0]||state.nature.stone<d.cost[1])return null;const modular={schema:1,next:s.next+1,pieces:[...s.pieces,{...p}]};if(!validModular(modular))return null;return {...state,nature:{...state.nature,wood:state.nature.wood-d.cost[0],stone:state.nature.stone-d.cost[1]},modular};}
export function removeModular(state,id){const s=state.modular??freshModular(),p=s.pieces.find(q=>q.id===id);if(!p||!validModular(s)||s.pieces.some(q=>q.support===id))return null;const d=PARTS[p.kind];return {...state,nature:{...state.nature,wood:state.nature.wood+d.cost[0],stone:state.nature.stone+d.cost[1]},modular:{...s,pieces:s.pieces.filter(q=>q.id!==id)}};}
export function walkTop(pieces,x,z,y,ground){let h=ground;for(const p of pieces){if(PARTS[p.kind].walk&&contains(p,x,z)&&top(p)<=y+.34&&top(p)>=y-.34)h=Math.max(h,top(p));}return h;}
export function solidAt(pieces,x,z,y){return pieces.some(p=>contains(p,x,z,.18)&&top(p)>y+.34&&p.y<y+1.65);}
