// Player-only shallow traversal. Bridges, lakes, sea and NPC collision rules are unchanged.
export const MAX_WADE_DEPTH=.62;
export function wadeAllowed({edge,depth,bridge=false,east=false,gradient=0,shore=.40}){return !bridge&&!east&&Number.isFinite(edge)&&edge<=Math.max(.40,Math.min(1.2,shore))&&Number.isFinite(depth)&&depth>=-.45&&depth<=MAX_WADE_DEPTH&&Number.isFinite(gradient)&&gradient<=.35;}
export function clothingWetness(current,dt,{water=false,rain=false,sheltered=false}={}){const step=Math.max(0,Math.min(.12,Number.isFinite(dt)?dt:0)),value=Number.isFinite(current)?Math.max(0,Math.min(1,current)):0;return Math.max(0,Math.min(1,value+step*(water?.85:rain&&!sheltered?.065:sheltered?-.04:-.018)));}
export function wadeSpeed(depth){return Number.isFinite(depth)&&depth>0?Math.max(.48,1-depth*.9):1;}
