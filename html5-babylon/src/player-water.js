// Player-only shallow traversal. Bridges, lakes, sea and NPC collision rules are unchanged.
export const MAX_WADE_DEPTH=.62;
export function wadeAllowed({edge,depth,bridge=false,east=false,gradient=0,shore=.40}){return !bridge&&!east&&Number.isFinite(edge)&&edge<=Math.max(.40,Math.min(1.2,shore))&&Number.isFinite(depth)&&depth>=-.45&&depth<=MAX_WADE_DEPTH&&Number.isFinite(gradient)&&gradient<=.35;}
export function clothingWetness(current,dt,{water=false,rain=false,sheltered=false}={}){const step=Math.max(0,Math.min(.12,Number.isFinite(dt)?dt:0)),value=Number.isFinite(current)?Math.max(0,Math.min(1,current)):0;return Math.max(0,Math.min(1,value+step*(water?.85:rain&&!sheltered?.065:sheltered?-.04:-.018)));}
export function wadeSpeed(depth){return Number.isFinite(depth)&&depth>0?Math.max(.48,1-depth*.9):1;}

// A shallow shelf leads to a gradual deep basin; only the lake admits swimming.
export const lakeBedDepth=edge=>.44+1.36*Math.max(0,Math.min(1,-edge/4))**2;
export function lakeAccess({id,edge,depth,bridge=false}){return id==='lake'&&!bridge&&Number.isFinite(edge)&&edge<=.40&&Number.isFinite(depth)&&depth>=-.45&&depth<=2.1;}
// Traversal margin is not a wet surface. Swimming requires the actual lake polygon.
export function canSwim({id,edge,depth,bridge=false}){return lakeAccess({id,edge,depth,bridge})&&edge<0&&depth>.62;}
export function swimBlend(depth){return Math.max(0,Math.min(1,(depth-.62)/.6));}
export function swimEnergy(current,dt,{moving=false,fast=false,inWater=true}={}){const t=Math.max(0,Math.min(.12,Number.isFinite(dt)?dt:0)),v=Number.isFinite(current)?Math.max(0,Math.min(1,current)):1;return Math.max(0,Math.min(1,v+t*(inWater&&moving&&fast?-.11:inWater&&moving?.012:.09)));}
export function swimSpeed(depth,fast,energy){const b=swimBlend(depth);return 5*wadeSpeed(Math.min(depth,.62))*(1-b)+(fast&&energy>.08?4.15:2.35)*b;}
export function swimStroke(phase,moving){const a=moving?Math.sin(phase):Math.sin(phase*.35)*.12;return {angles:[a*.38,-a*.38,-.45+a*.78,-.45-a*.78],bob:moving?Math.sin(phase*2)*.045:Math.sin(phase*.35)*.035};}

export function riverAccess({edge,depth,bridge=false,gradient=0,shore=.40}){return !bridge&&Number.isFinite(edge)&&edge<=Math.max(.40,Math.min(1.2,shore))&&Number.isFinite(depth)&&depth>=-.45&&depth<=2.1&&Number.isFinite(gradient)&&gradient<=.65;}
