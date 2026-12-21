// Era bounds are inclusive; year 1 is the "before 1900" bucket.
export type Era = {from:number;to:number};
export type EraEvidence = Era & {source:"Wikidata"|"MusicBrainz"|"ConcertLe catalog";note?:string};
export const CURRENT_YEAR=new Date().getFullYear();
export const validEra=(e:unknown):e is Era=>!!e&&typeof e==="object"&&Number.isSafeInteger((e as Era).from)&&Number.isSafeInteger((e as Era).to)&&(e as Era).from>=1&&(e as Era).to<=CURRENT_YEAR&&(e as Era).from<=(e as Era).to;
export const overlapsEra=(a:Era,b:Era)=>a.from<=b.to&&b.from<=a.to;
export function eraLabel(e:Era){
  if(e.from===1&&e.to===1899)return "Before 1900";
  if(e.from===e.to)return String(e.from);
  if(e.from>=1900&&e.from%10===0&&e.to===Math.min(CURRENT_YEAR,e.from+9))return e.from+"s";
  return (e.from===1?"Before 1900":e.from)+"–"+e.to;
}
export const DECADES=[{from:1,to:1899},...Array.from({length:Math.floor((CURRENT_YEAR-1900)/10)+1},(_,i)=>({from:1900+i*10,to:Math.min(CURRENT_YEAR,1909+i*10)}))];
export const bucketOf=(year:number)=>year<1900?0:Math.min(DECADES.length-1,1+Math.floor((year-1900)/10));
export function validEvidence(e:unknown):e is EraEvidence{return validEra(e)&&["Wikidata","MusicBrainz","ConcertLe catalog"].includes((e as EraEvidence).source)}
