import type { FestivalPreset } from "./festivals";

export type ArchivedAct = [name:string,time:string];
export type Archive = { edition:number; coverage:string; note:string; sources:{name:string;url:string}[]; days:{label:string;stages:{name:string;acts:ArchivedAct[]}[]}[] };
export type HistoricalAct = {id:string;name:string;listeners:number;genres:string[];day:number;stage:number;start:number;duration:number;historical:true;estimated:boolean;timingEstimated:boolean};
export type HistoricalPlan = {days:number;budget:number;genre:string;preset:string;name:string;acts:HistoricalAct[];stages:number[];stageNames:string[][];historical:true;historyNote:string};
export const HISTORY_CLOSE=1800; // Festival night continues until 6 AM the following morning.
export const historyKey=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
// Do not turn sports, film, workshops or other expressly non-music spaces into artist bookings.
const excludedStages=/humblewell|apocalypse museum|speakers forum|cinema|walkabouts|circus field|glebeland|astrolabe theatre|free university|cabaret|poetry&words|kidzfield|sportinsel|action & activity|designmarkt|sicheres wien|field of dreams/i;
const excludedActs=/^(?:discovery|game time|opening kidz party|tba|tbc|closing|stage change|soundcheck|break|pause|doors open)$/i;
const fallbackCosts:Record<string,number>={coachella:350000,glastonbury:50000,stagecoach:350000,ultra:350000,lollapalooza:350000,bonnaroo:350000,"burning-man":250000,"monsters-of-rock":200000,"woodstock-latest":650000,donauinselfest:50000,tomorrowland:200000,"rock-in-rio":250000,sxsw:100000};
const snap=(n:number)=>Math.round(n/5)*5;
function clock(s:string,meridiem?:string){
  const m=s.trim().match(/^(\d{1,2})(?:[:h.](\d{1,2}))?\s*(h|am|pm)?$/i);
  if(!m)return null;
  const marker=m[3]?.toLowerCase(),mer=marker==="am"||marker==="pm"?marker:meridiem;
  let h=Number(m[1]),min=Number(m[2]||0);
  if(min>=60||h>24||(mer&&h>12))return null;
  if(mer){h=h%12+(mer==="pm"?12:0)}
  return h*60+min;
}
export function parseHistoricalTime(text:string):{start:number;end:number|null}|null {
  const str=text.toLowerCase().replace(/\./g,"").replace(/\s+/g,"").trim();
  const m=str.match(/^(.+?)[–—-](.+)$/);
  const a=m?m[1]:str,b=m?.[2];
  const am=a.match(/(am|pm)$/)?.[1],bm=b?.match(/(am|pm)$/)?.[1];
  let start=clock(a,bm),end=b?clock(b,am):null;
  if(start===null)return null;
  // A bare start inherits the end's meridiem, except when that reverses the
  // range and the preceding half-day gives the natural short set.
  if(end!==null&&!am&&bm&&start>end&&start-end>0){const earlier=(start+720)%1440;if((end-earlier+1440)%1440<=240)start=earlier;}
  if(start<360)start+=1440;
  if(end!==null){while(end<=start)end+=1440;}
  return {start,end};
}
function fits(acts:HistoricalAct[],start:number,duration:number){
  return start>=0&&start+duration<=HISTORY_CLOSE&&!acts.some(a=>a.start<start+duration&&start<a.start+a.duration);
}
function free(acts:HistoricalAct[],start:number,duration:number){
  const preferred=Math.max(0,Math.min(HISTORY_CLOSE-duration,snap(start)));
  if(fits(acts,preferred,duration))return preferred;
  // Preserve the source time as closely as possible.
  for(let offset=5;offset<=HISTORY_CLOSE;offset+=5){for(const t of [preferred+offset,preferred-offset])if(fits(acts,t,duration))return t;}
  return null;
}
export function importArchive(preset:FestivalPreset,archive:Archive,counts:Record<string,number>,name:string,budget=preset.budget):HistoricalPlan{
  const acts:HistoricalAct[]=[],stageNames:string[][]=[],stages:number[]=[];
  let skipped=0,adjusted=0,serial=0;
  const defaultCost=fallbackCosts[preset.id]??200000;
  // Use the same per-artist snapshot/estimate across every repeated set,
  // regardless of day or stage. The budget is charged once per artist.
  for(let day=0;day<preset.dayNames.length;day++){
    const archiveDay=archive.days.find(d=>d.label===preset.dayNames[day]);
    const listed=archiveDay?.stages??[];
    const music=listed.filter(s=>!excludedStages.test(s.name));
    const selected=music.slice(0,preset.stageCap);
    skipped+=listed.filter(s=>!selected.includes(s)).reduce((n,s)=>n+s.acts.length,0);
    stageNames[day]=selected.map(s=>s.name);
    stages[day]=Math.max(1,selected.length);
    if(!stageNames[day].length)stageNames[day]=["Stage 1"];
    selected.forEach((s,stage)=>{
      const placed:HistoricalAct[]=[];
      const rows=s.acts.filter(a=>!excludedActs.test(a[0]));
      skipped+=s.acts.length-rows.length;
      // The Woodstock roster lists headliners first; reverse that order for
      // estimated schedule placement, without presenting invented times as fact.
      const ordered=preset.id==="woodstock-latest"&&rows.every(a=>!a[1])?[...rows].reverse():rows;
      let cursor=480;
      for(let index=0;index<ordered.length;index++){
        const [raw,t]=ordered[index],name=raw.trim().slice(0,100);
        if(!name){skipped++;continue;}
        const key=historyKey(raw),known=counts[key];
        const listeners=Number.isSafeInteger(known)&&known>=0?known:defaultCost;
        const timing=parseHistoricalTime(t),next=parseHistoricalTime(ordered[index+1]?.[1]||"");
        const originalDuration=timing?.end!=null?timing.end-timing.start:null;
        // For start-only listings, use a 45-minute estimate or the shorter gap.
        let duration=originalDuration==null?45:Math.max(15,Math.min(240,snap(originalDuration)));
        if(timing&&timing.end===null&&next&&next.start>timing.start)duration=Math.max(15,Math.min(45,snap(next.start-timing.start)));
        const preferred=timing?snap(timing.start):cursor;
        let start=free(placed,preferred,duration);
        // Very crowded programmes can include overlapping event listings.
        // Find a shorter slot before omitting any unplaceable entry.
        while(start===null&&duration>15){duration-=5;start=free(placed,preferred,duration);}
        if(start===null){skipped++;continue;}
        const timingEstimated=!timing||originalDuration===null||timing.start!==start||originalDuration!==duration;
        if(timingEstimated)adjusted++;
        const a:HistoricalAct={id:"archive-"+(serial++),name,listeners,genres:preset.id==="monsters-of-rock"?([["pantera","metallica"].includes(key)?"Metal":"Rock"]):[],day,stage,start,duration,historical:true,estimated:known===undefined,timingEstimated};
        placed.push(a);acts.push(a);cursor=Math.min(HISTORY_CLOSE-15,start+duration);
      }
    });
  }
  const info=[archive.coverage+".","Listener costs use a December 2026 ranking snapshot; unranked artists use labeled estimates. Repeat sets share one cost."];
  if(adjusted)info.push(adjusted.toLocaleString()+" "+(adjusted===1?"set has":"sets have")+" estimated or adjusted times.");
  if(skipped)info.push(skipped.toLocaleString()+" programme entries omitted (extra stages, non-music spaces, placeholders or infeasible slots).");
  if(preset.genre)info.push("Original historical artists are retained; new bookings must satisfy the genre lock.");
  return {days:preset.dayNames.length,budget,genre:preset.genre,preset:preset.id,name:name.trim().slice(0,65)||"My "+preset.name,acts,stages,stageNames,historical:true,historyNote:info.join(" ")};
}
