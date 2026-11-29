const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const freshHorse=()=>({energy:1,water:1,food:1});
export const validHorse=n=>!!n&&['energy','water','food'].every(k=>Number.isFinite(n[k])&&n[k]>=0&&n[k]<=1);
export function travelNeeds(n,dt,moving,run){const d=clamp(dt,0,.12);return {energy:clamp(n.energy+d*(moving?(run?-.014:-.00065):.024*Math.min(n.water,n.food))),water:clamp(n.water-d*(moving?(run?.0015:.00048):.00006)),food:clamp(n.food-d*(moving?(run?.00065:.00023):.000035))};}
export function travelSpeed(n,run){return n.energy<.025||n.water<.025||n.food<.025?0:run&&n.energy>.12&&n.water>.15&&n.food>.1?9.4:3.65;}
export function restoreNeed(n,k){return ['water','food'].includes(k)&&n[k]<.999?{...n,[k]:clamp(n[k]+.45)}:null;}
export function gait(species,phase,speed,fast=false){const bird=['chicken','duck'].includes(species),horse=species==='horse',amp=clamp(speed/(horse?3.65:.65))*(horse&&fast?.68:bird?.44:.32);const offsets=bird?[0,.5]:horse&&fast?[0,.42,.18,.68]:horse&&speed>2.4?[0,.5,.5,0]:[0,.25,.5,.75];return offsets.map(o=>{const t=(phase+o)*2*Math.PI;return {hip:Math.sin(t)*amp,knee:Math.max(0,Math.sin(t))*amp*(bird?.72:1.08)};});}
export const mountStages=Object.freeze({fetch:1.3,tack:1.5,foot:.75,lift:.85,swing:1.1,settle:.55,down:1.2});
export const smooth=t=>{const u=clamp(t);return u*u*(3-2*u);};
