const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const freshHorse=()=>({energy:1,water:1,food:1});
export const validPark=p=>!!p&&[p.x,p.z,p.yaw].every(Number.isFinite)&&Math.abs(p.x)<=10000&&Math.abs(p.z)<=10000&&Math.abs(p.yaw)<=Math.PI*4&&typeof p.tacked==='boolean';
export const validHorse=n=>!!n&&['energy','water','food'].every(k=>Number.isFinite(n[k])&&n[k]>=0&&n[k]<=1)&&(n.park===undefined||validPark(n.park))&&(n.exhausted===undefined||typeof n.exhausted==='boolean');
export function travelNeeds(n,dt,moving,run){const d=clamp(dt,0,.12);const energy=clamp(n.energy+d*(moving?(run?-.014:-.00065):.024*Math.min(n.water,n.food)));return {...n,energy,exhausted:energy<.025||(n.exhausted===true&&energy<.35),water:clamp(n.water-d*(moving?(run?.0015:.00048):.00006)),food:clamp(n.food-d*(moving?(run?.00065:.00023):.000035))};}
export function travelSpeed(n,run){return n.exhausted||n.energy<.025||n.water<.025||n.food<.025?0:run&&n.energy>.12&&n.water>.15&&n.food>.1?9.4:3.65;}
export function restoreNeed(n,k){return ['water','food'].includes(k)&&n[k]<.999?{...n,[k]:clamp(n[k]+.45)}:null;}
export function gait(species,phase,speed,fast=false){const bird=['chicken','duck'].includes(species),horse=species==='horse',amp=clamp(speed/(horse?3.65:.65))*(horse&&fast?.68:bird?.44:.32);const offsets=bird?[0,.5]:horse&&fast?[0,.42,.18,.68]:horse&&speed>2.4?[0,.5,.5,0]:[0,.25,.5,.75];return offsets.map(o=>{const t=(phase+o)*2*Math.PI;return {hip:Math.sin(t)*amp,knee:Math.max(0,Math.sin(t))*amp*(bird?.72:1.08)};});}
export const mountStages=Object.freeze({fetch:1.3,tack:1.5,foot:.65,lift:.85,swing:.85,settle:.40,down:1.65});
export const smooth=t=>{const u=clamp(t);return u*u*(3-2*u);};

/* Mirrored, continuous keyframes in horse-local metres. Ground height is
 * supplied by the free side; the same trajectory is reversed on dismount. */
export function mountFrame(phase,u,side,size,ground=0){
 const sign=side<0?-1:1,seat=1.27*size-.67;
 const keys=[
  [sign*(.65*size+.25),ground,0,0,0],
  [sign*.66*size,ground+.09,0,.16,.58],
  [sign*.50*size,seat+.14,0,.22,1],
  [0,seat+.10,0,.12,1],
  [0,seat,0,0,1]
 ];
 const names=['foot','lift','swing','settle'];
 let i=names.indexOf(phase),t=clamp(u);
 if(phase==='down'){const p=(1-t)*4;i=Math.min(3,Math.floor(p));t=p-i;}
 if(i<0){i=3;t=1;}
 const w=smooth(t),mix=(a,b)=>w===0?a:w===1?b:a+(b-a)*w;
 const k=keys[i].map((v,j)=>mix(v,keys[i+1][j]));
 const legs=[-1,1].map(s=>{
  const support=s===sign,spread=size*.43;
  const standing=[s*.13,.37,0,s*.13,.075,.05];
  const seated=[s*spread*.84,.35,.24,s*spread,.12,.05];
  const planted=support?[s*.16,.47,.20,s*.12,.35,.12]:standing;
  const lifted=support?[s*spread*.68,.36,.23,s*spread*.62,.15,.10]:[s*.13,.42,-.10,s*.19,.19,-.22];
  const poses=[standing,planted,lifted,seated,seated];
  const pose=poses[i].map((v,j)=>mix(v,poses[i+1][j]));
  if(i===2&&!support&&w>0&&w<1){const arc=Math.sin(Math.PI*w);pose[1]+=.30*arc;pose[4]+=.42*arc;pose[2]-=.15*arc;pose[5]-=.22*arc;}
  return {knee:pose.slice(0,3),ankle:pose.slice(3,6)};
 });
 return {position:k.slice(0,3),lean:k[3],grip:k[4],legs};
}
