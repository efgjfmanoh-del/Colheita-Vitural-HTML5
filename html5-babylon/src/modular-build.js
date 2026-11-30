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
 step:{group:'Estrutura',name:'Degrau',icon:'▰',size:[1.2,.24,.45],cost:[1,0],walk:true},
 door:{group:'Paredes',name:'Porta de madeira',icon:'🚪',size:[.95,2.1,.12],cost:[2,0]},
 chest:{group:'Mobília e decoração',name:'Baú de materiais',icon:'📦',size:[1.1,.65,.65],cost:[3,0]},
 bridge:{group:'Pontes',name:'Tablado de ponte',icon:'🌉',size:[2,.20,2],cost:[3,0],walk:true},
 window:{group:'Paredes',name:'Janela de madeira e vidro',icon:'▧',size:[1.2,.9,.14],cost:[1,1]},
 table:{group:'Mobília e decoração',name:'Mesa',icon:'▤',size:[1.3,.78,.8],cost:[2,0]},
 stairs:{group:'Estrutura',name:'Escada reta',icon:'🪜',size:[1.2,2.5,4.5],cost:[8,0],walk:true},
 slopeRoof:{group:'Pisos e coberturas',name:'Telhado inclinado',icon:'⌂',size:[2.2,1.0,2.2],cost:[3,1]},
 warehouseSign:{group:'Estações funcionais',name:'Balcão de armazém',icon:'📦',size:[.8,.95,.5],cost:[3,0]},
 trough:{group:'Cercas e recintos',name:'Comedouro',icon:'🌾',size:[1.1,.45,.5],cost:[2,0]},
 rail:{group:'Pontes',name:'Guarda-corpo',icon:'▤',size:[2,.95,.10],cost:[1,0]},
 pier:{group:'Pontes',name:'Pilar de ponte',icon:'🪵',size:[.3,1.5,.3],cost:[2,1]}
});
const count=n=>Number.isSafeInteger(n)&&n>=0;
export const freshModular=()=>({schema:1,next:1,pieces:[]});
export const top=p=>p.y+PARTS[p.kind].size[1];
export function local(p,x,z){const a=p.yaw,c=Math.cos(a),s=Math.sin(a),dx=x-p.x,dz=z-p.z;return {x:dx*c-dz*s,z:dx*s+dz*c};}
export function contains(p,x,z,margin=0){const q=local(p,x,z),[w,,d]=PARTS[p.kind].size;return Math.abs(q.x)<=w/2+margin&&Math.abs(q.z)<=d/2+margin;}
export function corners(p){const [w,,d]=PARTS[p.kind].size,c=Math.cos(p.yaw),s=Math.sin(p.yaw);return [[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]].map(([x,z])=>({x:p.x+x*c+z*s,z:p.z-x*s+z*c}));}
function horizontalOverlap(a,b){const aa=corners(a),bb=corners(b);return [a.yaw,b.yaw].every(t=>[[Math.cos(t),-Math.sin(t)],[Math.sin(t),Math.cos(t)]].every(([x,z])=>{const u=aa.map(p=>p.x*x+p.z*z),v=bb.map(p=>p.x*x+p.z*z);return Math.min(Math.max(...u),Math.max(...v))-Math.max(Math.min(...u),Math.min(...v))>.015;}));}
export function overlap(a,b){return Math.min(top(a),top(b))-Math.max(a.y,b.y)>.015&&horizontalOverlap(a,b);}
export function validModular(s){if(s?.schema!==1||!count(s.next)||s.next<1||!Array.isArray(s.pieces)||s.pieces.length>400||s.removedBridges!==undefined&&(!Array.isArray(s.removedBridges)||new Set(s.removedBridges).size!==s.removedBridges.length||s.removedBridges.some(id=>!['home','north_middle','northeast'].includes(id))))return false;const seen=new Map();for(const p of s.pieces){if(!p||!Object.hasOwn(PARTS,p.kind)||!count(p.id)||p.id<1||p.id>=s.next||seen.has(p.id)||![p.x,p.y,p.z,p.yaw].every(Number.isFinite)||Math.abs(p.x)>1000||Math.abs(p.z)>1000||Math.abs(p.y)>100||p.color!==undefined&&!Object.hasOwn(MODULAR_PALETTE,p.color)||p.open!==undefined&&(p.kind!=='door'||typeof p.open!=='boolean')||p.stock!==undefined&&(p.kind!=='chest'||!p.stock||Object.keys(p.stock).some(k=>!['wood','stone'].includes(k))||!Object.values(p.stock).every(count))||p.support!==null&&(!seen.has(p.support)||Math.abs(top(seen.get(p.support))-p.y)>.025||!horizontalOverlap(seen.get(p.support),p)))return false;if([...seen.values()].some(q=>overlap(q,p)))return false;seen.set(p.id,p);}return true;}
export function candidate(s,kind,x,z,yaw,ground,stack=false){if(!Object.hasOwn(PARTS,kind)||![x,z,yaw,ground].every(Number.isFinite))return null;const p={id:s.next,kind,x,z,y:ground,yaw,support:null};if(stack){const support=s.pieces.filter(q=>horizontalOverlap(q,p)&&['foundation','column','beam','floor','wall','step','bridge','pier','stairs'].includes(q.kind)).sort((a,b)=>top(b)-top(a))[0];if(!support)return null;p.y=top(support);p.support=support.id;}return p;}
export function placeModular(state,p){const s=state.modular??freshModular(),d=PARTS[p?.kind];if(!d||!validModular(s)||p.id!==s.next||s.pieces.length>=400||!count(state.nature.wood)||!count(state.nature.stone)||state.nature.wood<d.cost[0]||state.nature.stone<d.cost[1])return null;const modular={...s,next:s.next+1,pieces:[...s.pieces,{...p}]};if(!validModular(modular))return null;return {...state,nature:{...state.nature,wood:state.nature.wood-d.cost[0],stone:state.nature.stone-d.cost[1]},modular};}
export function removeModular(state,id){const s=state.modular??freshModular(),p=s.pieces.find(q=>q.id===id);if(!p||!validModular(s)||s.pieces.some(q=>q.support===id)||Object.values(p.stock??{}).some(n=>n>0))return null;if(state.extraPens?.some(q=>q.modularIds?.includes(id)))return null;const d=PARTS[p.kind];return {...state,nature:{...state.nature,wood:state.nature.wood+d.cost[0],stone:state.nature.stone+d.cost[1]},modular:{...s,pieces:s.pieces.filter(q=>q.id!==id)}};}
export function walkHeight(p,x,z){if(p.kind!=='stairs')return top(p);const l=local(p,x,z),n=10;return p.y+Math.max(1,Math.min(n,Math.floor((l.z+2.25)/4.5*n)+1))*2.5/n;}
export function walkTop(pieces,x,z,y,ground){let h=ground;for(const p of pieces){if(!PARTS[p.kind].walk||!contains(p,x,z))continue;const t=walkHeight(p,x,z);if(t<=y+.34&&t>=y-.34)h=Math.max(h,t);}return h;}
export function doorPose(p){if(p.kind!=='door'||!p.open)return p;const w=PARTS.door.size[0]/2,c=Math.cos(p.yaw),s=Math.sin(p.yaw),a=p.yaw+Math.PI/2;return {...p,x:p.x-w*c+w*Math.cos(a),z:p.z+w*s-w*Math.sin(a),yaw:a};}
export function solidAt(pieces,x,z,y){return pieces.some(p=>contains(doorPose(p),x,z,.18)&&walkHeight(p,x,z)>y+.34&&p.y<y+1.65);}

export function indexPieces(pieces,cell=4){const map=new Map();for(const p of pieces){const c=corners(p),pad=p.kind==='door'?1.25:.25;for(let x=Math.floor((Math.min(...c.map(q=>q.x))-pad)/cell);x<=Math.floor((Math.max(...c.map(q=>q.x))+pad)/cell);x++)for(let z=Math.floor((Math.min(...c.map(q=>q.z))-pad)/cell);z<=Math.floor((Math.max(...c.map(q=>q.z))+pad)/cell);z++){const k=x+':'+z;if(!map.has(k))map.set(k,[]);map.get(k).push(p);}}return {at:(x,z)=>map.get(Math.floor(x/cell)+':'+Math.floor(z/cell))??[],cells:map.size};}
export function toggleModularDoor(s,id,canOpen=()=>true){const p=s.modular?.pieces.find(q=>q.id===id);if(p?.kind!=='door')return null;const next={...p,open:!p.open};if(!canOpen(doorPose(next)))return null;return {...s,modular:{...s.modular,pieces:s.modular.pieces.map(q=>q.id===id?next:q)}};}
export function transferChest(s,id,key,qty,direction){const p=s.modular?.pieces.find(q=>q.id===id);if(p?.kind!=='chest'||!['wood','stone'].includes(key)||!Number.isSafeInteger(qty)||qty<1||!['put','take'].includes(direction))return null;const stored=p.stock?.[key]??0,held=s.nature[key],delta=direction==='put'?qty:-qty;if(!count(held)||!count(stored+delta)||!count(held-delta)||stored+delta>9999)return null;const next={...p,stock:{...p.stock,[key]:stored+delta}};return {...s,nature:{...s.nature,[key]:held-delta},modular:{...s.modular,pieces:s.modular.pieces.map(q=>q.id===id?next:q)}};}

export const originalBridgeIds=['home','north_middle','northeast'];
export function toggleOriginalBridge(state,id){if(!originalBridgeIds.includes(id))return null;const s=state.modular??freshModular(),removed=s.removedBridges??[],restore=removed.includes(id),delta=restore?-6:6;if(!count(state.nature.wood+delta))return null;return {...state,nature:{...state.nature,wood:state.nature.wood+delta},modular:{...s,removedBridges:restore?removed.filter(x=>x!==id):[...removed,id]}};}
// Validate actual boundary coverage, not a decorative sign or arbitrary piece count.
// Logical (closed) door footprint is used; opening a door does not invalidate a registered room.
export function enclosure(pieces,x,z,y,hx,hz,kinds=['fence','door']){const pool=pieces.filter(p=>kinds.includes(p.kind)&&Math.abs(p.y-y)<.35),used=new Set();for(const axis of ['x','z']){const half=axis==='x'?hx:hz,other=axis==='x'?hz:hx;for(const side of [-1,1])for(let d=-half;d<=half+.001;d+=.20){const px=axis==='x'?x+d:x+side*other,pz=axis==='x'?z+side*other:z+d;const p=pool.find(p=>contains(p,px,pz,.16));if(!p)return null;used.add(p.id);}}return pool.some(p=>used.has(p.id)&&p.kind==='door')?[...used]:null;}
export function warehouseReady(pieces,sign){if(sign?.kind!=='warehouseSign')return false;const {x,z,y}=sign;if(!enclosure(pieces,x,z,y,2,2,['wall','door']))return false;for(const dx of [-1.5,0,1.5])for(const dz of [-1.5,0,1.5]){if(!pieces.some(p=>['foundation','floor'].includes(p.kind)&&Math.abs(top(p)-y)<.35&&contains(p,x+dx,z+dz,.03)))return false;if(!pieces.some(p=>['roof','slopeRoof','floor'].includes(p.kind)&&p.y>=y+2.05&&p.y<=y+3.5&&contains(p,x+dx,z+dz,.03)))return false;}return true;}

// Optional cosmetic metadata; schema 1, geometry, supports and inventories remain unchanged.
export const MODULAR_PALETTE=Object.freeze({natural:null,terracotta:'#c86b44',slate:'#98a19c',lime:'#ece8da',moss:'#6d945c',barn_red:'#ad443c',thatch:'#dfc06b'});
export function paintModular(state,id,color){const s=state.modular;if(!Object.hasOwn(MODULAR_PALETTE,color)||!validModular(s)||!s.pieces.some(p=>p.id===id))return null;return {...state,modular:{...s,pieces:s.pieces.map(p=>{if(p.id!==id)return p;const n={...p};if(color==='natural')delete n.color;else n.color=color;return n;})}};}
export function searchParts(query='',group='Todos',favorites=[]){const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();const q=normalize(String(query));return Object.entries(PARTS).filter(([id,d])=>(group==='Todos'||group==='Favoritos'&&favorites.includes(id)||d.group===group)&&normalize(d.name+' '+d.group).includes(q));}

// Editor operations: keep legacy IDs, sizes, costs and the schema 1 contract.
export function snapPosition(pieces,kind,x,z,yaw,mode='free',exclude=null){
 if(!Object.hasOwn(PARTS,kind)||![x,z,yaw].every(Number.isFinite))return null;
 if(mode==='free')return {x,z,yaw};
 const grid={x:Math.round(x*4)/4,z:Math.round(z*4)/4,yaw};
 if(mode!=='smart')return grid;
 const [w,,d]=PARTS[kind].size;let best=null,dist=.55;
 for(const p of pieces){if(p.id===exclude||!PARTS[p.kind]||Math.hypot(x-p.x,z-p.z)>5)continue;const [pw,,pd]=PARTS[p.kind].size,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
 const offsets=[[0,0],[(pw+w)/2,0],[-(pw+w)/2,0],[0,(pd+d)/2],[0,-(pd+d)/2]];
 // Only change position; the user's selected rotation is never overridden.
 const aligned=Math.abs(Math.sin(yaw-p.yaw))<.01;
 if(!aligned)offsets.splice(1);
 for(const [u,v] of offsets){const nx=p.x+u*c+v*s,nz=p.z-u*s+v*c,n=Math.hypot(x-nx,z-nz);if(n<dist){best={x:nx,z:nz,yaw};dist=n;}}
 }
 return best??grid;
}
export function movablePiece(state,id){const s=state.modular,p=s?.pieces.find(q=>q.id===id);return p&&!s.pieces.some(q=>q.support===id)&&!Object.values(p.stock??{}).some(n=>n>0)&&!state.extraPens?.some(q=>q.modularIds?.includes(id))?p:null;}
export function moveCandidate(state,id,x,z,yaw,ground,stack=false){
 const p=movablePiece(state,id);if(!p)return null;
 // Existing save validation requires supports to precede the dependent in array order.
 const i=state.modular.pieces.findIndex(q=>q.id===id),prior=state.modular.pieces.slice(0,i);
 const c=candidate({...state.modular,pieces:prior},p.kind,x,z,yaw,ground,stack);
 return c?{...p,x:c.x,y:c.y,z:c.z,yaw:c.yaw,support:c.support}:null;
}
export function moveModular(state,p){const s=state.modular,old=movablePiece(state,p?.id);if(!old||old.kind!==p.kind||!validModular(s))return null;
 const next={...old,x:p.x,y:p.y,z:p.z,yaw:p.yaw,support:p.support};
 const modular={...s,pieces:s.pieces.map(q=>q.id===old.id?next:q)};
 return validModular(modular)?{...state,modular}:null;
}
export function copyStyle(p){return p?{kind:p.kind,yaw:p.yaw,color:p.color??null}:null;}
export function filterParts(query,group,favorites,material='all',purpose='all'){
 return searchParts(query,group,favorites).filter(([id,d])=>(material==='all'||(material==='wood'?d.cost[0]>0:d.cost[1]>0))&&(purpose==='all'||(purpose==='walk'?!!d.walk:purpose==='interactive'?['door','chest','warehouseSign','trough'].includes(id):purpose==='structural'?!['door','chest','warehouseSign','trough','bench','table','planter'].includes(id)&&!d.walk:false)));
}
