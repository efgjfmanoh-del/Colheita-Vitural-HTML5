// Bounded flight recorder: numeric subsystem timings, no saves, text input or personal identifiers.
export function createBlackBox({clock=()=>performance.now(),wall=()=>Date.now(),sink=()=>{},interval=2000,limit=64}={}){
 let events=[],stats=Object.create(null),frames=[],lastFrame=null,lastFlush=clock(),dropped=0;
 function event(type,data={}){if(events.length>=limit){events.shift();dropped++;}events.push({at:wall(),type,data});}
 function measure(name,fn,...args){const t=clock();try{return fn(...args);}finally{const ms=clock()-t,s=stats[name]??(stats[name]={calls:0,total:0,max:0});s.calls++;s.total+=ms;s.max=Math.max(s.max,ms);}}
 function frame(){const n=clock();if(lastFrame!==null){frames.push(n-lastFrame);if(frames.length>512)frames.shift();}lastFrame=n;}
 function flush(state={},force=false){const n=clock();if(!force&&n-lastFlush<interval)return null;const sorted=frames.slice().sort((a,b)=>a-b),sum=sorted.reduce((a,b)=>a+b,0),p95=sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:null;const report={schema:1,at:wall(),type:'sample',state,frames:{count:sorted.length,fps:sum>0?1000*sorted.length/sum:null,p95Ms:p95,maxMs:sorted.at(-1)??null,slow:sorted.filter(x=>x>33.33).length,ageMs:lastFrame===null?null:n-lastFrame},systems:stats,events,dropped};try{sink(report);}catch{return null;}events=[];stats=Object.create(null);frames=[];dropped=0;lastFlush=n;return report;}
 function resetFrame(){lastFrame=null;frames=[];}
 return {event,measure,frame,flush,resetFrame};
}
