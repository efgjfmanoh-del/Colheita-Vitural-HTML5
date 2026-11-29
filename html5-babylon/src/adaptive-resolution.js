// One decision per four-second window. Recover resolution after sustained headroom.
export function adaptiveResolution() {
 const heights=[720,900,1080,1260,1440];
 let level=heights.length-1, fastWindows=0;
 return {
  get height(){return heights[level];},
  reset(){level=heights.length-1;fastWindows=0;},
  sample(p95){
   if(!Number.isFinite(p95)||p95<=0)return false;
   const previous=level;
   fastWindows=p95<16?fastWindows+1:0;
   if(p95>24)level=Math.max(0,level-1);
   if(fastWindows>=3){level=Math.min(heights.length-1,level+1);fastWindows=0;}
   return previous!==level;
  }
 };
}
