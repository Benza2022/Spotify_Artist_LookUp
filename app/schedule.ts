/** Pure scheduling operations shared by the builder and its tests. */
export const SET_GAP=15;
type Slot={id:string;day:number;stage:number;start:number;duration:number};
export function slotFits(acts:Slot[],day:number,stage:number,start:number,duration:number,close:number,except?:string,gap=0){
  return start>=0&&start+duration<=close&&duration>=15&&duration<=240&&
    !acts.some(a=>a.id!==except&&a.day===day&&a.stage===stage&&a.start<start+duration+gap&&start<a.start+a.duration+gap);
}
export function findFreeSlot(acts:Slot[],day:number,stage:number,duration:number,preferred:number,close:number,except?:string,gap=0){
  for(let start=Math.max(0,preferred);start+duration<=close;start+=5)if(slotFits(acts,day,stage,start,duration,close,except,gap))return start;
  return null;
}
// Defaults remain empty so stage numbers automatically follow stage position.
export function normalizeStageNames(stages:number[],value:unknown):string[][]|undefined{
  if(!Array.isArray(value))return undefined;
  const names=stages.map((count,d)=>Array.from({length:count},(_,s)=>{
    const v=Array.isArray(value[d])?value[d][s]:undefined;
    return typeof v==="string"?v.trim().slice(0,120):"";
  }));
  return names.some(day=>day.some(Boolean))?names:undefined;
}
export function withStageName(stages:number[],names:string[][]|undefined,day:number,stage:number,name:string){
  if(!Number.isInteger(day)||!Number.isInteger(stage)||day<0||day>=stages.length||stage<0||stage>=stages[day])return names;
  const next=stages.map((n,d)=>Array.from({length:n},(_,s)=>names?.[d]?.[s]||""));
  const title=name.trim().slice(0,120);
  next[day][stage]=title==="Stage "+(stage+1)?"":title;
  return normalizeStageNames(stages,next);
}
export function withoutStage<T extends Slot>(p:{acts:T[];stages:number[];stageNames?:string[][]},day:number,stage:number){
  if(!Number.isInteger(day)||!Number.isInteger(stage)||day<0||day>=p.stages.length||p.stages[day]<=1||stage<0||stage>=p.stages[day])return null;
  const stages=[...p.stages];stages[day]--;
  const acts=p.acts.filter(a=>a.day!==day||a.stage!==stage).map(a=>a.day===day&&a.stage>stage?{...a,stage:a.stage-1}:a);
  const stageNames=normalizeStageNames(stages,p.stageNames?.map((list,i)=>i===day?list.filter((_,j)=>j!==stage):list));
  return {stages,acts,stageNames};
}
