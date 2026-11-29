// Safe single archive, restart journal, and exact raw values. Never clear localStorage.
export const WORLD_KEYS=Object.freeze(['cv.worldCalendar.v1','cv.ornamentalGarden.v1','cv.wheat.v1','cv.build.v1','cv.fenceCare.v1','cv.ranch.v1','cv.pets.v1']);
export const ARCHIVE='cv.worldArchive.v1', JOURNAL='cv.worldRestart.v1';
const keysOk=o=>o&&typeof o==='object'&&Object.keys(o).length===WORLD_KEYS.length&&WORLD_KEYS.every(k=>Object.hasOwn(o,k)&&(o[k]===null||typeof o[k]==='string'));
const parse=raw=>{const o=JSON.parse(raw);if(o?.schema!==1||!keysOk(o.world))throw Error('Arquivo de progresso inválido');return o.world;};
export const captureWorld=storage=>Object.fromEntries(WORLD_KEYS.map(k=>[k,storage.getItem(k)]));
const writeVerified=(storage,k,v)=>{storage.setItem(k,v);if(storage.getItem(k)!==v)throw Error('Falha na verificação do arquivo');};
export function archiveAvailable(storage){const raw=storage.getItem(ARCHIVE);if(raw===null)return false;parse(raw);return true;}
export function scheduleWorldRestart(storage,mode){
 if(storage.getItem(JOURNAL)!==null)throw Error('Reinício pendente; reabra o jogo');
 const current=captureWorld(storage),raw=storage.getItem(ARCHIVE);
 if(mode==='new'&&raw!==null)throw Error('Já existe um mundo arquivado. Use Trocar mundo para preservá-lo.');
 if(mode==='swap'&&raw===null)throw Error('Não existe mundo arquivado');
 if(!['new','swap'].includes(mode))throw Error('Operação inválida');
 const target=mode==='new'?Object.fromEntries(WORLD_KEYS.map(k=>[k,null])):parse(raw);
 // Journal holds both worlds before any key is touched. Only applied on next boot,
 // after the previous document has completed all pagehide saves.
 const journal=JSON.stringify({schema:1,target,archive:current});
 writeVerified(storage,JOURNAL,journal);
 return true;
}
export function applyWorldRestart(storage){
 const raw=storage.getItem(JOURNAL);if(raw===null)return false;
 const j=JSON.parse(raw);if(j?.schema!==1||!keysOk(j.target)||!keysOk(j.archive))throw Error('Reinício pendente inválido; progresso não alterado');
 // Persist the archived world before replacing active keys. Reapplying after
 // an interrupted boot is idempotent; journal is removed only after verification.
 writeVerified(storage,ARCHIVE,JSON.stringify({schema:1,world:j.archive}));
 for(const k of WORLD_KEYS){const v=j.target[k];if(v===null)storage.removeItem(k);else storage.setItem(k,v);if(storage.getItem(k)!==v)throw Error('Não foi possível concluir reinício seguro');}
 storage.removeItem(JOURNAL);return true;
}

export const SLOT_INDEX='cv.worldSlots.v1', SLOT_JOURNAL='cv.worldSlotRestart.v1', MAX_SLOTS=4;
const slotKey=id=>'cv.worldSlot.v1.'+id;
const emptyWorld=()=>({...Object.fromEntries(WORLD_KEYS.map(k=>[k,null])),'cv.wheat.v1':JSON.stringify({schema:1,seeds:24,grain:0,plots:{},starter:true,installations:{}})});
const slotId=id=>Number.isInteger(id)&&id>=1&&id<=MAX_SLOTS;
function readSlot(storage,id){const raw=storage.getItem(slotKey(id));if(raw===null)return null;const v=JSON.parse(raw);if(v?.schema!==1||!keysOk(v.world)||!Number.isFinite(v.updated)||v.updated<0)throw Error('Slot inválido; dados preservados');return v;}
function activeSlot(storage){const raw=storage.getItem(SLOT_INDEX);if(raw===null)return 1;const v=JSON.parse(raw);if(v?.schema!==1||!slotId(v.active))throw Error('Índice de mundos inválido');return v.active;}
export function worldSlots(storage){
 const active=activeSlot(storage);
 return Array.from({length:MAX_SLOTS},(_,i)=>{const id=i+1;let s=id===active?{world:captureWorld(storage),updated:null}:readSlot(storage,id);if(!s&&id===2&&storage.getItem(SLOT_INDEX)===null&&storage.getItem(ARCHIVE)!==null)s={world:parse(storage.getItem(ARCHIVE)),updated:null};
 let name='Fazenda '+id;try{const v=JSON.parse(s?.world['cv.ranch.v1']??'null');if(typeof v?.name==='string'&&v.name.trim())name=v.name.trim().slice(0,32);}catch{}
 let played=0;try{played=Math.max(0,JSON.parse(s?.world['cv.wheat.v1']??'null')?.progress?.playSeconds||0);}catch{}return {id,active:id===active,occupied:!!s,name,updated:s?.updated??null,played};});
}
export function scheduleSlotRestart(storage,id,now=Date.now()){
 if(!slotId(id)||!Number.isFinite(now)||now<0||storage.getItem(JOURNAL)!==null||storage.getItem(SLOT_JOURNAL)!==null||storage.getItem('cv.resourceCraft.v1')!==null)throw Error('Operação de mundo indisponível');
 const from=activeSlot(storage);if(from===id)throw Error('Este mundo já está ativo');
 // Copy the legacy archive once without removing its original bytes.
 if(storage.getItem(SLOT_INDEX)===null){const raw=storage.getItem(ARCHIVE);if(raw!==null&&!readSlot(storage,2))writeVerified(storage,slotKey(2),JSON.stringify({schema:1,world:parse(raw),updated:now}));}
 const old=captureWorld(storage),target=readSlot(storage,id)?.world??emptyWorld();
 writeVerified(storage,SLOT_JOURNAL,JSON.stringify({schema:1,phase:'prepared',from,to:id,before:old,target,updated:now}));
 return true;
}
export function applySlotRestart(storage){
 const raw=storage.getItem(SLOT_JOURNAL);if(raw===null)return false;
 const j=JSON.parse(raw);
 if(j?.schema!==1||!['prepared','applying'].includes(j.phase)||!slotId(j.from)||!slotId(j.to)||j.from===j.to||!keysOk(j.before)||!keysOk(j.target)||!Number.isFinite(j.updated)||j.updated<0)throw Error('Troca de slot inválida; dados preservados');
 const current=captureWorld(storage);
 if(j.phase==='prepared'){
  // The departing document can finish pagehide saves after scheduling the swap.
  // Freeze the final outgoing bytes before touching active keys; replay uses them.
  if(activeSlot(storage)!==j.from)throw Error('Slot ativo mudou; dados preservados');
  j.before=current;j.phase='applying';writeVerified(storage,SLOT_JOURNAL,JSON.stringify(j));
 }
 if(WORLD_KEYS.some(k=>current[k]!==j.before[k]&&current[k]!==j.target[k]))throw Error('Conflito de mundo; dados preservados');
 // The outgoing snapshot and journal are durable before any active key changes.
 writeVerified(storage,slotKey(j.from),JSON.stringify({schema:1,world:j.before,updated:j.updated}));
 for(const k of WORLD_KEYS){const v=j.target[k];if(v===null)storage.removeItem(k);else storage.setItem(k,v);if(storage.getItem(k)!==v)throw Error('Troca de mundo interrompida');}
 writeVerified(storage,SLOT_INDEX,JSON.stringify({schema:1,active:j.to}));
 storage.removeItem(SLOT_JOURNAL);return true;
}

export function deleteWorldSlot(storage,id){
 if(!slotId(id)||id===activeSlot(storage)||storage.getItem(JOURNAL)!==null||storage.getItem(SLOT_JOURNAL)!==null)throw Error('Não é possível excluir o mundo ativo ou durante uma troca.');
 if(storage.getItem(SLOT_INDEX)===null){
  const raw=storage.getItem(ARCHIVE);if(raw!==null&&!readSlot(storage,2))writeVerified(storage,slotKey(2),JSON.stringify({schema:1,world:parse(raw),updated:Date.now()}));
  writeVerified(storage,SLOT_INDEX,JSON.stringify({schema:1,active:1}));
 }
 if(!readSlot(storage,id))return false;
 storage.removeItem(slotKey(id));if(storage.getItem(slotKey(id))!==null)throw Error('Não foi possível excluir o slot.');
 return true;
}
