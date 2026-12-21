/** Device-local festival library. Saved IDs identify drafts, not names. */
export const LIBRARY_KEY="concertle-my-festivals-v1";
const LEGACY_KEY="concertle-v2";
const OLD_KEY="dream-festival-plan-v1";
type StorageLike=Pick<Storage,"getItem"|"setItem">;
export type SavedFestival<T>={id:string;plan:T;finished:boolean;updatedAt:number};
export type FestivalLibrary<T>=SavedFestival<T>[];
export const festivalId=()=>typeof crypto!=="undefined"&&typeof crypto.randomUUID==="function"?crypto.randomUUID():"festival-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
export function upsertFestival<T>(entries:FestivalLibrary<T>,id:string,plan:T,finished=false,updatedAt=Date.now()):FestivalLibrary<T>{
  return [{id,plan,finished,updatedAt},...entries.filter(x=>x.id!==id)];
}
export function removeFestival<T>(entries:FestivalLibrary<T>,id:string):FestivalLibrary<T>{
  return entries.filter(x=>x.id!==id);
}
export function writeFestivalLibrary<T>(storage:StorageLike,entries:FestivalLibrary<T>){
  storage.setItem(LIBRARY_KEY,JSON.stringify({version:1,entries}));
}
export function readFestivalLibrary<T>(storage:StorageLike,validate:(p:any)=>T,migrate:(p:any)=>T):{entries:FestivalLibrary<T>;migrated:boolean;warning?:string}{
  const raw=storage.getItem(LIBRARY_KEY);
  if(raw!==null){
    const data=JSON.parse(raw);
    if(data?.version!==1||!Array.isArray(data.entries))throw Error("Saved festivals could not be read.");
    const entries:FestivalLibrary<T>=[],seen=new Set<string>();let skipped=false;
    for(const row of data.entries){
      try{
        if(typeof row?.id!=="string"||!row.id||row.id.length>100||seen.has(row.id)||typeof row.finished!=="boolean"||!Number.isFinite(row.updatedAt))throw Error("Invalid saved festival");
        const plan=validate(row.plan);seen.add(row.id);entries.push({id:row.id,plan,finished:row.finished,updatedAt:row.updatedAt});
      }catch{skipped=true}
    }
    return {entries:entries.sort((a,b)=>b.updatedAt-a.updatedAt),migrated:false,warning:skipped?"Some older saved festivals could not be opened.":undefined};
  }
  // One-time migration; a deliberately empty library must never resurrect
  // an old single draft. Leave the original snapshot in place as a backup.
  const recent=storage.getItem(LEGACY_KEY),old=storage.getItem(OLD_KEY);
  if(recent||old){
    const p=recent?validate(JSON.parse(recent)):migrate(JSON.parse(old!));
    return {entries:upsertFestival([],festivalId(),p),migrated:true};
  }
  return {entries:[],migrated:false};
}
