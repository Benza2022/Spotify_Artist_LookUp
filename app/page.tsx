"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, PointerEvent as ReactPointerEvent } from "react";
import { ArrowRight, ArrowLeft, ArrowDown, ArrowUp, Search, X, Plus, Music2, Headphones, ChevronDown, Home, Check, Share2, Copy, CalendarDays, Lock, GripHorizontal, Clock3, ListMusic, ExternalLink, CircleAlert, Sparkles, Minus, Layers, Trash2, Shuffle, FolderOpen, Pencil } from "lucide-react";

import { FestivalPoster } from "./festival-poster";
import { catalogArtist, catalogOrigin, countriesNeedingDiscovery, datedActivity, instantMatches, keyOf, randomPool } from "./artist-catalog";
import type { CatalogArtist } from "./artist-catalog";
import { EraPicker } from "./era-picker";
import { GeographyPicker } from "./geography-picker";
import { GenrePicker } from "./genre-picker";
import { GENRES, categories, canBookGenre, normalizeGenres, selectedGenres } from "./genres";
import type { GenreSelection } from "./genres";
import { geographyLabel, normalizeGeography, validGeoEvidence, geographyMatches, canBookGeography } from "./geography";
import type { GeographySelection, GeoEvidence } from "./geography";
import { eraLabel, validEra, validEvidence, overlapsEra } from "./era";
import type { Era, EraEvidence } from "./era";
import { FestivalHistory } from "./festival-history";
import { importArchive, HISTORY_CLOSE, historyKey } from "./history-import";
import type { Archive } from "./history-import";
import { SET_GAP, slotFits, findFreeSlot, withoutStage, normalizeStageNames, withStageName } from "./schedule";
import { festivalId, readFestivalLibrary, writeFestivalLibrary, upsertFestival, removeFestival } from "./saved-festivals";
import type { SavedFestival, FestivalLibrary } from "./saved-festivals";
import { FESTIVALS, festivalById, festivalGenre, stageLimit } from "./festivals";
import type { FestivalPreset } from "./festivals";

type Days = number;
type Rules = { days: Days; budget: number; genre: string; genres?:GenreSelection; preset?: string; era?:Era; geo?:GeographySelection };
type Artist = { id: string; name: string; listeners: number; genres: string[]; image?: string; manual?: boolean; special?: boolean; historical?: boolean; estimated?: boolean; timingEstimated?: boolean; spotifyId?: string; eraEvidence?:EraEvidence; geoEvidence?:GeoEvidence; day: number; stage: number; start: number; duration: number };
type Candidate = Omit<Artist, "stage" | "start" | "duration">;
type Plan = Rules & { name: string; acts: Artist[]; stages: number[]; historical?: boolean; stageNames?: string[][]; historyNote?: string };
type Result = { id: string; name: string; image?: string; local?:boolean; geoEvidence?:GeoEvidence; verifiedGenres?:string[] };
const localResult=(a:CatalogArtist):Result=>({id:a.id||"local:"+a.name,name:a.name,local:!a.id,geoEvidence:a.id&&a.geoEvidence?a.geoEvidence:undefined,verifiedGenres:a.id&&a.geoEvidence?a.genres:undefined});
function mergeSuggestions(q:string,remote:Result[]=[],previous:Result[]=[]){
  const key=normalize(q),seen=new Set<string>(),ids=new Set<string>();
  if(key.length<2)return [];
  const matched=remote.filter(r=>plausible(q,r)).concat(previous.filter(r=>!r.local&&normalize(r.name).startsWith(key)));
  const remoteNames=new Set(matched.map(r=>normalize(r.name)));
  const local=instantMatches(q).filter(a=>!remoteNames.has(normalize(a.name))).map(localResult);
  // Exact and prefix results first; remote metadata wins for the same name.
  const all=[...matched,...local].sort((a,b)=>Number(normalize(b.name)===key)-Number(normalize(a.name)===key)||Number(normalize(b.name).startsWith(key))-Number(normalize(a.name).startsWith(key)));
  return all.filter(r=>{const n=normalize(r.name);if(ids.has(r.id)||seen.has(n)&&r.local)return false;ids.add(r.id);seen.add(n);return true}).slice(0,6);
}
type CacheEntry<T>={until:number;task:Promise<T>};
function memoFetch<T>(cache:Map<string,CacheEntry<T>>,key:string,ttl:number,load:()=>Promise<T>){
  const hit=cache.get(key);if(hit&&hit.until>Date.now())return hit.task;
  const task=load();cache.set(key,{until:Date.now()+ttl,task});
  if(cache.size>160)cache.delete(cache.keys().next().value!);
  void task.catch(()=>{if(cache.get(key)?.task===task)cache.delete(key)});
  return task;
}
const artistCache=new Map<string,CacheEntry<any>>();
const eraCache=new Map<string,CacheEntry<any>>();
const geoCache=new Map<string,CacheEntry<GeoEvidence>>();
const discoveryCache=new Map<string,CacheEntry<CatalogArtist[]>>();
const randomMisses=new Map<string,number>();
async function getArtist(id:string){
  return memoFetch(artistCache,id,5*60_000,async()=>{
    const response=await fetch("/api/artist?id="+encodeURIComponent(id)),data=await response.json();
    if(!response.ok)throw Error(typeof data.error==="string"?data.error:"Artist details unavailable.");
    return data;
  });
}
async function getEra(id:string,era:Era){
  return memoFetch(eraCache,id+":"+era.from+":"+era.to,60*60_000,async()=>{
    const response=await fetch("/api/era?id="+encodeURIComponent(id)+"&from="+era.from+"&to="+era.to),report=await response.json();
    if(!response.ok||(!report.eligible&&report.reason!=="outside"&&!validEvidence(report.evidence)))throw Error("Could not verify artist activity for "+eraLabel(era)+".");
    return report;
  });
}
async function getGeography(id:string):Promise<GeoEvidence>{
  return memoFetch(geoCache,id,60*60_000,async()=>{
    const response=await fetch("/api/geography?id="+encodeURIComponent(id)),report=await response.json();
    if(!response.ok||!validGeoEvidence(report.evidence))throw Error("Artist origin could not be verified.");
    return report.evidence;
  });
}
async function getCountryDiscovery(country:string):Promise<CatalogArtist[]>{
  return memoFetch(discoveryCache,country,60*60_000,async()=>{
    const response=await fetch("/api/discovery?country="+encodeURIComponent(country)),data=await response.json();
    if(!response.ok)throw Error("Country discovery temporarily unavailable.");
    return (Array.isArray(data.artists)?data.artists:[]).filter((a:any)=>typeof a.name==="string"&&/^[A-Za-z0-9]{22}$/.test(a.id)&&validGeoEvidence(a.geoEvidence)&&geographyMatches(a.geoEvidence,country)&&Array.isArray(a.genres)&&Array.isArray(a.eras)) as CatalogArtist[];
  });
}
type Track = { id: string; name: string; streams: number };
type PlaylistGroup = { artist: Artist; tracks: Track[]; error?: string };
type PlaylistEntry = { artist: Artist; track?: Track; error?: string; custom?: string };
function mixPlaylist(groups:PlaylistGroup[]):PlaylistEntry[]{
  const entries:PlaylistEntry[]=groups.flatMap<PlaylistEntry>(g=>g.tracks.length?g.tracks.map(track=>({artist:g.artist,track})):[{artist:g.artist,error:g.error}]);
  // Shuffle once per generation. Manual edits and rerenders keep the same order.
  for(let i=entries.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[entries[i],entries[j]]=[entries[j],entries[i]]}
  return entries;
}
const DAILY = 100_000_000;
const MAX = 1_000_000_000;
const PRESET_MAX = 10_000_000_000;
const COLORS: Record<string,string> = {Pop:"#ff595e",Rock:"#ff9340","Hip Hop":"#ffce3a","R&B / Soul":"#b79af5",Electronic:"#42a5ff",Indie:"#66d172",Alternative:"#8fafff",Country:"#ffbb59",Metal:"#d2d2d2",Jazz:"#75d6a1",Folk:"#b2d866",Latin:"#ff7452",Reggae:"#7fd358",Classical:"#d0bbf9",Blues:"#77b8ff",Punk:"#f78283",World:"#ffca5e",Other:"#c7c7c7"};
const OPEN=0,DEFAULT_START=480,CLOSE=1440,SCALE=2;
const names=(d:Days,preset?:string)=>festivalById(preset)?.dayNames??(d===1?["Saturday"]:d===2?["Friday","Saturday"]:["Friday","Saturday","Sunday"]);
const label=(d:Days,preset?:string)=>preset?d+(d===1?" day":" days"):d===1?"One day":d===2?"Two days":"Full weekend";
const num=(n:number)=>n.toLocaleString("en-US");
const compact=(n:number)=>new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:2}).format(n);
const normalize=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const aliases=new Set(["king chainz","emperor chainz","mc chain","matt xu","kingchainz"]);
const artistKey=(a:Artist|Candidate)=>historyKey(a.name);
const uniqueCost=(acts:Artist[])=>{const seen=new Set<string>();return acts.reduce((sum,a)=>{const k=artistKey(a);if(seen.has(k))return sum;seen.add(k);return sum+a.listeners},0)};
const cost=(p:Plan)=>uniqueCost(p.acts);
const closeOf=(p:Plan)=>p.historical?HISTORY_CLOSE:CLOSE;
const stageTitle=(p:Plan,d:number,s:number)=>p.stageNames?.[d]?.[s]||"Stage "+(s+1);
const setCount=(p:Plan,a:Artist)=>p.acts.filter(x=>artistKey(x)===artistKey(a)).length;
const costLabel=(a:Artist)=>a.special?"Free · 0 listeners":num(a.listeners)+(a.estimated?" estimated":"")+" listeners";
const defaultDuration=(listeners:number,budget:number)=>listeners>=budget*.15 && listeners>0?90:listeners>=budget*.03&&listeners>0?45:30;
const clampDuration=(n:number)=>Math.max(15,Math.min(240,Math.round(n/5)*5));
const snap=(n:number)=>Math.round(n/5)*5;
const time=(n:number)=>{const h=Math.floor(n/60)%24;return (h%12||12)+":"+String(n%60).padStart(2,"0")+(h>=12?" PM":" AM")+(n>=1440?" +1":"")};
const times=Array.from({length:(HISTORY_CLOSE-OPEN)/5+1},(_,i)=>OPEN+i*5);
const hourTicks=Array.from({length:(HISTORY_CLOSE-OPEN)/60+1},(_,i)=>OPEN+i*60);
const genreOf=(a:Artist)=>categories(a.genres)[0]||"Other";
function posterGenre(p:Plan){
  const seen=new Set<string>(),totals=new Map<string,{artists:number;minutes:number}>();
  for(const a of p.acts){
    if(a.special)continue;
    const genre=genreOf(a);
    if(genre==="Other")continue;
    const key=artistKey(a),old=totals.get(genre)||{artists:0,minutes:0};
    if(!seen.has(key)){seen.add(key);old.artists++}
    old.minutes+=a.duration;totals.set(genre,old);
  }
  return [...totals.entries()].sort((a,b)=>b[1].artists-a[1].artists||b[1].minutes-a[1].minutes)[0]?.[0]||selectedGenres(p)[0]||"Other";
}
function canBookEra(a:Candidate,era?:Era){return !era||!!a.special||(!a.manual&&validEvidence(a.eraEvidence)&&overlapsEra(a.eraEvidence,era)&&(!a.eraEvidence.note?.includes("lifetime")||(era.from===1&&era.to===1899)))}
function imageUrl(x:unknown) {return typeof x==="string"&&/^https:\/\/(?:i|mosaic)\.scdn\.co\/[a-z0-9/_-]+$/i.test(x)&&x.length<250?x:undefined;}
function result(x:any):Result|null {const id=x?.artist_id||x?.id;return typeof id==="string"&&/^[a-zA-Z0-9]{22}$/.test(id)&&typeof x.name==="string"?{id,name:x.name,image:imageUrl(x.avatar_url||x.image_url||x.image)}:null;}
function fits(acts:Artist[],day:number,stage:number,start:number,duration:number,except?:string,close=CLOSE,gap=0){
  return slotFits(acts,day,stage,start,duration,close,except,gap);
}
function firstFree(acts:Artist[],day:number,stage:number,duration:number,preferred=DEFAULT_START,except?:string,close=CLOSE,gap=0){
  return findFreeSlot(acts,day,stage,duration,preferred,close,except,gap);
}
function validate(p:any):Plan{
  const preset=typeof p?.preset==="string"?festivalById(p.preset):undefined;
  if(!p||(p.preset!==undefined&&!preset)||(preset?(p.days!==preset.dayNames.length||p.genre!==preset.genre):![1,2,3].includes(p.days))||!Number.isSafeInteger(p.budget)||p.budget<1||p.budget>(preset?PRESET_MAX:MAX)||typeof p.name!=="string"||typeof p.genre!=="string"||(p.genre&&!GENRES.includes(p.genre))||!Array.isArray(p.acts)||p.acts.length>(p.historical===true&&preset?5000:500))throw new Error("Invalid concert");
  const historical=p.historical===true&&!!preset;
  const genres=preset?undefined:normalizeGenres(p.genres??p.genre);
  if(p.genres!==undefined&&(preset||p.genre||!genres))throw new Error("Invalid genre selection");
  if(p.era!==undefined&&(preset||!validEra(p.era)))throw new Error("Invalid era");
  const era:Era|undefined=p.era;
  const geo=normalizeGeography(p.geo);
  if(p.geo!==undefined&&(preset||!geo))throw new Error("Invalid geography");
  const legacy=!Array.isArray(p.stages);
  const stages:number[]=legacy?Array.from({length:p.days},()=>1):p.stages;
  if(stages.length!==p.days||stages.some(s=>!Number.isInteger(s)||s<1||s>stageLimit(preset?.id)))throw new Error("Invalid stages");
  const seen=new Set<string>(),acts:Artist[]=[];
  for(const a of p.acts){
    if(!a||typeof a.id!=="string"||a.id.length>100||seen.has(a.id)||typeof a.name!=="string"||!a.name.trim()||!Number.isSafeInteger(a.listeners)||a.listeners<0||!Number.isInteger(a.day)||a.day<0||a.day>=p.days||!Number.isInteger(a.duration)||a.duration<15||a.duration>240||a.duration%5!==0)throw new Error("Invalid artist");
    seen.add(a.id);
    const genres=Array.isArray(a.genres)?a.genres.filter((g:unknown):g is string=>typeof g==="string").slice(0,40).map((g:string)=>g.slice(0,100)):[];
    const special=/^king-chainz(?:-set-\d+)?$/.test(a.id)&&a.listeners===0;
    let day=a.day,stage=legacy?0:a.stage,start=a.start;
    if(legacy){
      // Preserve old order and noon start where possible, but prevent old
      // sequential drafts overflowing the new day; use additional stages.
      start=firstFree(acts,day,stage,a.duration,720);
      if(start===null)start=firstFree(acts,day,stage,a.duration,OPEN);
      if(start===null){
        for(stage=1;stage<stageLimit(preset?.id);stage++){start=firstFree(acts,day,stage,a.duration,OPEN);if(start!==null){stages[day]=Math.max(stages[day],stage+1);break}}
      }
      // Older schedules could extend past midnight without limit. Keep
      // their data rather than inventing a placement that overlaps.
      if(start===null)throw new Error("This old lineup has too many sets for the new timeline.");
    }
    if(!Number.isInteger(stage)||stage<0||stage>=stages[day]||!Number.isInteger(start)||start%5!==0||!fits(acts,day,stage,start,a.duration,undefined,historical?HISTORY_CLOSE:CLOSE))throw new Error("Invalid or overlapping set");
    acts.push({id:a.id,name:a.name.slice(0,100),listeners:a.listeners,genres,image:imageUrl(a.image),manual:!!a.manual,special,historical:historical&&a.historical===true&&/^archive-\d+$/.test(a.id),estimated:historical&&a.historical===true&&!!a.estimated,timingEstimated:historical&&!!a.timingEstimated,spotifyId:typeof a.spotifyId==="string"&&/^[A-Za-z0-9]{22}$/.test(a.spotifyId)?a.spotifyId:undefined,eraEvidence:validEvidence(a.eraEvidence)?a.eraEvidence:undefined,geoEvidence:validGeoEvidence(a.geoEvidence)?a.geoEvidence:undefined,day,stage,start,duration:a.duration});
  }
  const plan={days:p.days as Days,budget:p.budget,genre:preset?p.genre:"",genres,preset:preset?.id,era,geo,name:p.name.slice(0,65)||"My festival",acts,stages,historical,stageNames:normalizeStageNames(stages,p.stageNames),historyNote:historical&&typeof p.historyNote==="string"?p.historyNote.slice(0,1500):undefined};
  if(acts.some(a=>!a.historical&&!canBookGenre(a,selectedGenres(plan),preset?.id)))throw new Error("Invalid genre");
  if(era&&acts.some(a=>!canBookEra(a,era)))throw new Error("Invalid artist era");
  if(geo&&acts.some(a=>!canBookGeography(a,geo)))throw new Error("Invalid artist geography");
  if(!historical&&cost(plan)>plan.budget)throw new Error("Invalid budget");
  return plan;
}
function migrate(p:any):Plan{
  const acts=p.artists.map((a:any)=>{const s=p.slots?.find((x:any)=>x.artistId===a.id);return {...a,genres:a.genres||[],day:s?.day||0,duration:clampDuration(s?.duration||defaultDuration(a.listeners,p.days*DAILY))}});
  acts.sort((a:any,b:any)=>(p.slots?.find((s:any)=>s.artistId===a.id)?.start||0)-(p.slots?.find((s:any)=>s.artistId===b.id)?.start||0));
  return validate({...p,budget:p.days*DAILY,genre:"",acts});
}
function editDistance(a:string,b:string){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next}
  return row[b.length]
}
function plausible(q:string,r:Result){const a=normalize(q),b=normalize(r.name);if(!a||!b)return false;return b.includes(a)||editDistance(a,b)<=Math.max(1,Math.min(3,Math.floor(a.length/4)))}
function bytesToString(b:Uint8Array){let s="";for(const v of b)s+=String.fromCharCode(v);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function shareLink(p:Plan){
  const payload=JSON.stringify({v:3,...p,acts:p.acts.map(a=>({...a,image:imageUrl(a.image)}))});
  let token="u."+bytesToString(new TextEncoder().encode(payload));
  if(typeof CompressionStream!=="undefined"){try{const b=new Uint8Array(await new Response(new Blob([payload]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); const z="z."+bytesToString(b);if(z.length<token.length)token=z;}catch{}}
  if(token.length>220000)throw new Error("This lineup is too large to share in one link.");
  return location.origin+location.pathname+"#festival="+token;
}
async function readLink(token:string){
  if(token.length>220000||!/^[uz]\.[A-Za-z0-9_-]+$/.test(token))throw new Error("Invalid link");
  const b=token.slice(2).replace(/-/g,"+").replace(/_/g,"/");
  let bytes=Uint8Array.from(atob(b+"=".repeat((4-b.length%4)%4)),c=>c.charCodeAt(0));
  if(token[0]==="z"){
    const reader=new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const parts:Uint8Array[]=[];let total=0;
    while(true){const r=await reader.read();if(r.done)break;total+=r.value.length;if(total>2000000){await reader.cancel();throw new Error("Link too large")}parts.push(r.value)}
    bytes=new Uint8Array(total);let off=0;for(const part of parts){bytes.set(part,off);off+=part.length}
  }
  const data=JSON.parse(new TextDecoder().decode(bytes));
  const p=data.v===3||data.v===2?validate(data):data.v===1?migrate(data):(()=>{throw new Error("Invalid link")})();
  if(cost(p)>p.budget)throw new Error("Over-budget shared lineup");return p;
}
function Avatar({a}:{a:{image?:string;name:string}}){const [failed,setFailed]=useState(false);return <div className="avatar">{a.image&&!failed?<img src={a.image} alt="" onError={()=>setFailed(true)}/>:<Music2 size={20}/>}</div>}
function Budget({p}:{p:Plan}){const used=cost(p),pct=used/p.budget*100,over=used>p.budget;return <div className={"budget"+(over?" budget-over":"")}><div className="budget-line"><div><div className="eyebrow">{over?"OVER BUDGET":"LISTENERS REMAINING"}</div><strong>{num(Math.abs(p.budget-used))}</strong></div><div className="budget-right"><b>{num(p.budget)} total</b><br/><span>{p.historical?new Set(p.acts.map(artistKey)).size+" artists · "+p.acts.length+" sets":p.acts.length+" "+(p.acts.length===1?"act":"acts")}{p.historical?" · Est.":""}</span></div></div><div className="meter" role="progressbar" aria-label="Listener budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.round(pct))}><i style={{width:Math.min(100,pct)+"%"}}/></div>{over&&<p className="budget-warning">Remove or swap artists before finishing.</p>}</div>}
function RuleTags({p}:{p:Rules}){const f=festivalById(p.preset);return <div className="tags">{f&&<span className="preset-tag">{f.name}</span>}<span>{label(p.days,p.preset)}</span>{f&&<span>{f.stageCap} {f.stageCap===1?"stage":"stages"} max</span>}{selectedGenres(p).map(g=><span key={g}><Lock size={13}/>{festivalGenre(g,p.preset)}</span>)}{p.era&&<span><Lock size={13}/>{eraLabel(p.era)}</span>}{p.geo?.map(g=><span key={g}><Lock size={13}/>{geographyLabel(g)}</span>)}</div>}
function SmileLogo(){return <svg width="32" height="32" viewBox="0 0 40 40" fill="none" aria-hidden="true"><g fill="currentColor"><ellipse cx="10" cy="19" rx="4.5" ry="3.4" transform="rotate(-25 10 19)"/><ellipse cx="26" cy="19" rx="4.5" ry="3.4" transform="rotate(-25 26 19)"/></g><path d="M14 18V5c0 4 5 5 7 8M30 18V5c0 4 5 5 7 8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M7 27c7 9 19 9 26 0" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>}
function DayTabs({p,active,setActive}:{p:Plan;active:number;setActive:(d:number)=>void}){return p.days>1?<nav className={"day-tabs"+(p.days>3?" many-days":"")} aria-label="Festival days">{names(p.days,p.preset).map((day,i)=><button key={day} className={active===i?"selected":""} aria-pressed={active===i} onClick={()=>setActive(i)}>{day}<span>{p.acts.filter(a=>a.day===i).length}</span></button>)}</nav>:null}

type TimelineFocus = { day:number; stage:number; minute:number };
type DragPreview={id:string;start:number;duration:number;stage:number;offsetX:number;valid:boolean};
type DragSession={id:string;x:number;y:number;start:number;duration:number;stage:number;day:number;kind:"move"|"resize";scroll:HTMLDivElement;scrollTop:number;scrollLeft:number;pointer:number};
function dragPlacement(x:DragSession,clientX:number,clientY:number,p:Plan):DragPreview{
  const delta=clientY-x.y+x.scroll.scrollTop-x.scrollTop;
  const start=x.kind==="move"?Math.max(OPEN,Math.min(closeOf(p)-x.duration,x.start+snap(delta/SCALE))):x.start;
  const duration=x.kind==="resize"?Math.min(closeOf(p)-x.start,clampDuration(x.duration+delta/SCALE)):x.duration;
  let stage=x.stage,offsetX=0;
  if(x.kind==="move"){
    const bounds=x.scroll.getBoundingClientRect();
    const origin=x.scroll.querySelector<HTMLElement>('[data-stage="'+x.stage+'"]');
    if(clientX>=bounds.left+68&&clientX<=bounds.right&&origin){
      for(const track of x.scroll.querySelectorAll<HTMLElement>("[data-stage]")){
        const rect=track.getBoundingClientRect();
        if(clientX>=rect.left&&clientX<rect.right){stage=Number(track.dataset.stage);offsetX=rect.left-origin.getBoundingClientRect().left;break}
      }
    }
  }
  return {id:x.id,start,duration,stage,offsetX,valid:stage>=0&&stage<p.stages[x.day]&&fits(p.acts,x.day,stage,start,duration,x.id,closeOf(p),stage===x.stage&&start===x.start&&duration===x.duration?0:SET_GAP)};
}
function FestivalOverview({p}:{p:Plan}){
  const totalMinutes=p.acts.reduce((n,a)=>n+a.duration,0);
  const totalStages=p.stages.reduce((n,v)=>n+v,0);
  return <section className="festival-overview" aria-label="Complete festival lineup">
    <div className="poster-heading"><div><h2>Lineup</h2></div><div className="poster-stats"><span><b>{p.acts.length}</b> {p.acts.length===1?"act":"acts"}</span><span><b>{totalStages}</b> {totalStages===1?"stage":"stages"}</span><span><b>{Math.floor(totalMinutes/60)}h {totalMinutes%60?totalMinutes%60+"m":""}</b> of music</span></div></div>
    <div className={"poster-days poster-days-"+(p.days>3?"many":p.days)}>
      {names(p.days,p.preset).map((day,i)=>{
        const acts=p.acts.filter(a=>a.day===i).sort((a,b)=>a.start-b.start||a.stage-b.stage||a.name.localeCompare(b.name));
        const used=uniqueCost(acts);
        return <section key={day} className="poster-day" aria-label={day+" lineup"}>
          <header className="poster-day-head"><div><h3>{day}</h3><p>{acts.length} {acts.length===1?"act":"acts"} · {p.stages[i]} {p.stages[i]===1?"stage":"stages"}</p></div><div className="poster-day-cost"><b>{compact(used)}</b><small>listeners booked</small></div></header>
          <div className="poster-acts">{acts.length===0?<p className="poster-empty">No artists booked for {day}.</p>:acts.map(a=><article key={a.id} className={"poster-act"+(a.special?" poster-special":"")} style={{borderLeftColor:a.special?"#c68a00":COLORS[genreOf(a)]}}>
              <div className="poster-set-meta"><span className="poster-time">{time(a.start)} – {a.start+a.duration===CLOSE?"12:00 AM (next day)":time(a.start+a.duration)}</span><span className="poster-stage">{stageTitle(p,a.day,a.stage)}</span></div>
              <div className="poster-artist"><Avatar a={a}/><div><h4>{a.name}</h4><div className="poster-artist-meta"><span className="poster-genre" style={{background:a.special?"#ffc52d":COLORS[genreOf(a)]}}>{a.special?"Special guest":a.genres[0]||"Genre unknown"}</span><span>{a.duration} min</span></div></div></div>
              <div className="poster-listeners"><Headphones size={13}/>{costLabel(a)}{a.historical&&<span> · Historical{a.timingEstimated?" · adjusted time":""}</span>}{a.manual&&<span> · Manual artist</span>}</div>
            </article>)}</div>
        </section>
      })}
    </div>
  </section>
}

function DayBoard({p,active,stage,edit,focus,preview,chooseStage,addStage,removeStage,renameStage,editAct,beginDrag,drag,finishDrag,clickSlot}:{p:Plan;active:number;stage:number;edit:boolean;focus:TimelineFocus|null;preview:DragPreview|null;chooseStage:(stage:number,start?:number)=>void;addStage:()=>void;removeStage:(s:number)=>void;renameStage:(s:number)=>void;editAct:(a:Artist)=>void;beginDrag:(e:ReactPointerEvent<HTMLButtonElement>,a:Artist,kind:"move"|"resize")=>void;drag:(e:ReactPointerEvent<HTMLButtonElement>)=>void;finishDrag:(e:ReactPointerEvent<HTMLButtonElement>)=>void;clickSlot:(a:Artist)=>void}){
  const day=names(p.days,p.preset)[active],n=p.stages[active]||1,cap=stageLimit(p.preset),close=closeOf(p);
  const scrollRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=scrollRef.current;if(!el)return;
    const target=focus?.day===active?focus:null;
    el.scrollTop=((target?.minute??DEFAULT_START)-OPEN)*SCALE;
    if(!target)el.scrollLeft=0;
  },[active,focus]);
  // Bring the selected stage into view horizontally without shifting the time axis.
  useEffect(()=>{
    const el=scrollRef.current;if(!el)return;
    const target=el.querySelector<HTMLElement>('[data-stage="'+(edit?stage:focus?.stage??0)+'"]');if(!target)return;
    const rect=target.getBoundingClientRect(),bounds=el.getBoundingClientRect(),left=bounds.left+68;
    if(rect.left<left||rect.right>bounds.right)el.scrollLeft+=rect.left-left;
  },[active,stage,n,edit,focus]);
  return <section className={"timeline-card card"+(edit?" editable":"")}>
    <div className="timeline-title"><div><h2>{day}</h2>{n>1&&<p>{edit?"Stage "+(stage+1)+" of "+n:n+" stages"}</p>}</div>{edit&&<div className="stage-actions"><button className="secondary add-stage" disabled={n>=cap} onClick={addStage}><Plus size={17}/>{n>=cap?"Stage limit":"Add stage"}</button></div>}</div>
    <div className="timeline-scroll" ref={scrollRef} key={active} aria-label={day+" schedule"} tabIndex={0}>
      <div className="timeline-grid" style={{gridTemplateColumns:"68px repeat("+n+", minmax(190px, 1fr))",minWidth:68+n*190}}>
        <div className="time-axis"><div className="stage-label axis-label">TIME</div><div className="axis-track" style={{height:(close-OPEN)*SCALE}}>{hourTicks.filter(t=>t<=close).map(t=><span key={t} className="hour-label" style={{top:(t-OPEN)*SCALE}}>{time(t)}</span>)}</div></div>
        {Array.from({length:n},(_,s)=>{
          const acts=p.acts.filter(a=>a.day===active&&a.stage===s).sort((a,b)=>a.start-b.start);
          return <div className={"stage-column"+(edit&&preview&&acts.some(a=>a.id===preview.id)?" dragging-column":"")} key={s}><div className={"stage-heading"+(edit&&stage===s?" stage-heading-selected":"")}><button className={"stage-label"+(edit&&stage===s?" stage-selected":"")} disabled={!edit} onClick={()=>chooseStage(s)} aria-pressed={edit?stage===s:undefined} aria-label={"Select stage "+stageTitle(p,active,s)} title={stageTitle(p,active,s)}><span>{stageTitle(p,active,s)}</span>{edit&&stage===s?<Check size={14}/>:<span className="stage-count">{acts.length} {acts.length===1?"act":"acts"}</span>}</button>{edit&&<button className="stage-rename" aria-label={"Rename "+stageTitle(p,active,s)} title={"Rename "+stageTitle(p,active,s)} onClick={()=>renameStage(s)}><Pencil size={15}/></button>}{edit&&n>1&&<button className="stage-remove" aria-label={"Remove "+stageTitle(p,active,s)} title={"Remove "+stageTitle(p,active,s)} onClick={()=>removeStage(s)}><Trash2 size={16}/></button>}</div>
            <div className={"stage-track"+(edit&&stage===s?" stage-selected-track":"")} data-stage={s} style={{height:(close-OPEN)*SCALE,backgroundSize:"100% "+(60*SCALE)+"px,100% "+(15*SCALE)+"px"}} onClick={e=>{if(edit&&e.target===e.currentTarget){const rect=e.currentTarget.getBoundingClientRect();chooseStage(s,Math.max(OPEN,Math.min(close-15,OPEN+snap((e.clientY-rect.top)/SCALE))))}}}>
              {acts.map(actual=>{const moving=edit&&preview?.id===actual.id?preview:null;const a=moving?{...actual,start:moving.start,duration:moving.duration}:actual;return <div key={a.id} className={"timeline-act"+(a.special?" special":"")+(a.duration<30?" tiny-act":"")+(moving?" dragging-act"+(moving.valid?"":" invalid-drop"):"")} style={{top:(a.start-OPEN)*SCALE,height:a.duration*SCALE,background:a.special?"#ffc52d":COLORS[genreOf(a)],transform:moving?"translateX("+moving.offsetX+"px)":undefined}}>
                {edit?<button className="slot-main" aria-label={"Edit "+a.name+", "+time(a.start)+" to "+time(a.start+a.duration)} title="Drag to move or click to edit set" onPointerDown={e=>beginDrag(e,actual,"move")} onPointerMove={drag} onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag} onClick={()=>clickSlot(a)}>
                  {a.duration>=45&&<Avatar a={a}/>}<span className="slot-details"><b>{a.name}</b><span>{time(a.start)} – {time(a.start+a.duration)}</span>{a.duration>=45&&<small>{a.special?"Special guest · Free":compact(a.listeners)+(a.estimated?" est.":"")+" listeners · "+(a.historical?"Historical":a.genres[0]||"Genre unknown")}</small>}</span><span className="slot-edit-icon">•••</span>
                </button>:<div className="slot-main readonly-slot">{a.duration>=45&&<Avatar a={a}/>}<span className="slot-details"><b>{a.name}</b><span>{time(a.start)} – {time(a.start+a.duration)}</span>{a.duration>=45&&<small>{a.special?"Special guest · Free":compact(a.listeners)+(a.estimated?" est.":"")+" listeners · "+(a.historical?"Historical":a.genres[0]||"Genre unknown")}</small>}</span></div>}
                {edit&&<button className="slot-resize" aria-label={"Resize "+a.name+" set"} title="Drag to resize" onPointerDown={e=>beginDrag(e,actual,"resize")} onPointerMove={drag} onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}><GripHorizontal size={15}/></button>}
              </div>})}
              {!edit&&acts.length===0&&<div className="timeline-empty" style={{top:(DEFAULT_START-OPEN)*SCALE+25}}>No acts</div>}
            </div>
          </div>
        })}
      </div>
    </div>

  </section>
}

export default function ConcertLe(){
  const [view,setView]=useState<"home"|"library"|"festivals"|"setup"|"builder"|"finish"|"shared"|"history">("home");
  const [ready,setReady]=useState(false);
  const [historyPreset,setHistoryPreset]=useState<FestivalPreset|null>(null);
  const [preloading,setPreloading]=useState(false);
  const preloadRun=useRef(0);
  const [swapId,setSwapId]=useState<string|null>(null);
  const [lineupQuery,setLineupQuery]=useState("");
  const [lineupLimit,setLineupLimit]=useState(15);
  const [historyBack,setHistoryBack]=useState<"festivals"|"setup">("festivals");
  const [overviewMode,setOverviewMode]=useState<"overview"|"timeline">("overview");
  const [setupReturn,setSetupReturn]=useState<"home"|"shared"|"festivals">("home");
  const [timelineFocus,setTimelineFocus]=useState<TimelineFocus|null>(null);
  const summaryRef=useRef<HTMLElement>(null);
  const [plan,setPlan]=useState<Plan|null>(null),[shared,setShared]=useState<Plan|null>(null);
  const [library,setLibrary]=useState<FestivalLibrary<Plan>>([]);
  const libraryRef=useRef<FestivalLibrary<Plan>>([]),activeFestivalId=useRef<string|null>(null);
  const [libraryWarning,setLibraryWarning]=useState("");
  const [renamingStage,setRenamingStage]=useState<{day:number;stage:number;name:string}|null>(null);
  const [rules,setRules]=useState<Rules>({days:1,budget:DAILY,genre:""});
  const [budgetText,setBudgetText]=useState(num(DAILY)),[challenge,setChallenge]=useState(false),[name,setName]=useState("");
  const [active,setActive]=useState(0),[stage,setStage]=useState(0),[bookingStart,setBookingStart]=useState<number|null>(null),[query,setQuery]=useState(""),[results,setResults]=useState<Result[]>([]),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[shake,setShake]=useState(false),[notice,setNotice]=useState(""),[manual,setManual]=useState(false),[manualName,setManualName]=useState(""),[manualCost,setManualCost]=useState(""),[manualGenre,setManualGenre]=useState(""),[manualReason,setManualReason]=useState("");
  const [link,setLink]=useState(""),[linkBusy,setLinkBusy]=useState(false),[playlist,setPlaylist]=useState<PlaylistEntry[]|null>(null),[playlistBusy,setPlaylistBusy]=useState(false);
  const [predicting,setPredicting]=useState(false),[didYouMean,setDidYouMean]=useState(false),[randomBusy,setRandomBusy]=useState(false);
  const [editing,setEditing]=useState<{id:string;day:number;stage:number;start:number;duration:number}|null>(null),[editError,setEditError]=useState("");
  const searchRef=useRef<HTMLInputElement>(null),current=useRef<Plan|null>(null),request=useRef(0);
  const searchCache=useRef(new Map<string,Promise<Result[]>>()),submitted=useRef(""),didMean=useRef(false);
  const dragRef=useRef<DragSession|null>(null),dragMoved=useRef(false);
  const [dragPreview,setDragPreview]=useState<DragPreview|null>(null);
  const playlistRun=useRef(0),shareRun=useRef(0);
  function saveLibrary(entries:FestivalLibrary<Plan>){
    libraryRef.current=entries;setLibrary(entries);
    try{writeFestivalLibrary(localStorage,entries);setLibraryWarning("")}
    catch{setLibraryWarning("Your latest changes could not be saved on this device. Keep this tab open or share your concert link to preserve your lineup.")}
  }
  const update=(p:Plan,finished=false)=>{
    current.current=p;setPlan(p);
    if(!activeFestivalId.current)activeFestivalId.current=festivalId();
    saveLibrary(upsertFestival(libraryRef.current,activeFestivalId.current,p,finished));
  };
  const resetPlaylist=()=>{playlistRun.current++;shareRun.current++;setPlaylist(null);setPlaylistBusy(false);setLink("");setLinkBusy(false)};
  useEffect(()=>{
    try{
      const saved=readFestivalLibrary(localStorage,validate,migrate);
      libraryRef.current=saved.entries;setLibrary(saved.entries);
      if(saved.migrated)saveLibrary(saved.entries);
      if(saved.warning)setLibraryWarning(saved.warning);
    }catch{setLibraryWarning("Saved festivals could not be read on this device.")}
    const read=async()=>{const token=location.hash.startsWith("#festival=")?location.hash.slice(10):"";if(token){try{shareRun.current++;setShared(await readLink(token));setLink(location.origin+location.pathname+location.hash);setLinkBusy(false);playlistRun.current++;setPlaylist(null);setPlaylistBusy(false);setNotice("");setOverviewMode("overview");setTimelineFocus(null);setActive(0);setStage(0);setBookingStart(null);setView("shared")}catch{setNotice("This concert link could not be opened.");setView("home")}}setReady(true)};
    void read();
    function onHash(){void read()}
    window.addEventListener("hashchange",onHash);return()=>window.removeEventListener("hashchange",onHash);
  },[]);
  function clearSearch(){request.current++;setBusy(false);setRandomBusy(false);setQuery("");setResults([]);setError("");setManual(false);setShake(false);setPredicting(false);setDidYouMean(false);didMean.current=false;submitted.current=""}
  function home(){preloadRun.current++;setPreloading(false);setSwapId(null);clearSearch();setEditing(null);setRenamingStage(null);resetPlaylist();setNotice("");history.replaceState(null,"",location.pathname+location.search);setView("home");window.scrollTo({top:0})}
  function showLibrary(){home();setView("library")}
  function openSaved(entry:SavedFestival<Plan>){
    enterBuilder(entry.plan,entry.id);
    if(entry.finished&&entry.plan.acts.length&&cost(entry.plan)<=entry.plan.budget)void showFinished(entry.plan);
  }
  function deleteSaved(entry:SavedFestival<Plan>){
    if(!window.confirm('Delete "'+entry.plan.name+'" from My Festivals?'))return;
    saveLibrary(removeFestival(libraryRef.current,entry.id));
    if(activeFestivalId.current===entry.id){activeFestivalId.current=null;current.current=null;setPlan(null)}
  }
  function setup(p?:Plan){
    setSwapId(null);clearSearch();setNotice("");setSetupReturn(view==="shared"?"shared":"home");setChallenge(!!p);setRules(p?{days:p.days,budget:p.budget,genre:p.genre,genres:p.genres,preset:p.preset,era:p.era,geo:p.geo}:{days:1,budget:DAILY,genre:""});setBudgetText(num(p?p.budget:DAILY));setName(p?.preset?"My "+(festivalById(p.preset)?.name||"Festival"):"Dreamfest!");setView("setup")
  }
  function openHistory(f:FestivalPreset,back:"festivals"|"setup"){
    setNotice("");setHistoryPreset(f);setHistoryBack(back);setView("history");window.scrollTo({top:0});
  }
  function setupFestival(f:FestivalPreset){
    preloadRun.current++;setPreloading(false);setSwapId(null);clearSearch();setNotice("");setSetupReturn("festivals");setChallenge(true);setRules({days:f.dayNames.length,budget:f.budget,genre:f.genre,preset:f.id});setBudgetText(num(f.budget));setName("My "+f.name);setView("setup");window.scrollTo({top:0})
  }
  function enterBuilder(p:Plan,existingId?:string){
    for(const country of countriesNeedingDiscovery(p.geo,new Set()).slice(0,2))void getCountryDiscovery(country).catch(()=>{});
    activeFestivalId.current=existingId??festivalId();
    if(existingId){current.current=p;setPlan(p)}else update(p);
    setEditing(null);setRenamingStage(null);setSwapId(null);setLineupQuery("");setLineupLimit(15);setActive(0);setStage(0);setBookingStart(null);clearSearch();resetPlaylist();setNotice("");history.replaceState(null,"",location.pathname+location.search);setTimelineFocus(null);setView("builder");window.scrollTo({top:0});
  }
  async function preloadFestival(f:FestivalPreset,festivalName:string,budget=f.budget){
    if(preloading)return;
    const run=++preloadRun.current;setPreloading(true);setNotice("");
    try{
      const [archive,counts]=await Promise.all([fetch("/history/"+encodeURIComponent(f.id)+".json").then(r=>{if(!r.ok)throw Error("Historical lineup unavailable.");return r.json() as Promise<Archive>}),fetch("/history/listener-costs.json").then(r=>{if(!r.ok)throw Error("Listener snapshot unavailable.");return r.json() as Promise<{listeners:Record<string,number>}>})]);
      if(run!==preloadRun.current)return;
      const next=validate(importArchive(f,archive,counts.listeners,festivalName,budget));
      if(!next.acts.length)throw Error("No editable music sets found in this archive.");
      enterBuilder(next);setNotice(next.acts.length.toLocaleString()+" sets preloaded.");
    }catch(e){if(run===preloadRun.current)setNotice(e instanceof Error?e.message:"Could not preload this lineup.");}
    finally{if(run===preloadRun.current)setPreloading(false);}
  }
  function start(e:FormEvent){e.preventDefault();
    const b=Number(budgetText.replace(/,/g,""));
    if(!Number.isSafeInteger(b)||b<1||b>(rules.preset?PRESET_MAX:MAX)){setNotice("Enter a listener budget between 1 and 1,000,000,000.");return}
    if(rules.genres&&!rules.genres.length){setNotice("Choose a genre or turn off the genre lock.");return}
    if(rules.geo&&!rules.geo.length){setNotice("Choose a country or region, or turn off the geography lock.");return}
    enterBuilder({days:rules.days,budget:b,genre:rules.preset?rules.genre:"",genres:rules.preset?undefined:rules.genres,preset:rules.preset,era:rules.preset?undefined:rules.era,geo:rules.preset?undefined:rules.geo,name:name.trim()||"Dreamfest!",acts:[],stages:Array.from({length:rules.days},()=>1)})
  }
  function retargetSearch(){
    // Keep the typed artist, suggestions and manual details when changing destination.
    // Cancel any in-flight booking that captured the previous day/stage/time.
    request.current++;if(busy)submitted.current="";setBusy(false);setRandomBusy(false);setPredicting(false);setError("");setNotice("");setShake(false);
  }
  function selectDay(d:number){
    if(d!==active){setSwapId(null);retargetSearch();setActive(d);setStage(0);setBookingStart(null);setTimelineFocus(null)}
  }
  function chooseStage(s:number,start?:number){
    if(s!==stage||start!==undefined){setSwapId(null);retargetSearch();setStage(s);setBookingStart(start??null)}
    if(start!==undefined)searchRef.current?.focus();
  }
  function addStage(){
    const p=current.current;if(!p||p.stages[active]>=stageLimit(p.preset))return;
    const stages=[...p.stages];const s=stages[active]++;
    const stageNames=normalizeStageNames(stages,p.stageNames);
    update({...p,stages,stageNames});resetPlaylist();chooseStage(s)
  }
  function renameStage(s:number){
    const p=current.current;if(!p||s<0||s>=p.stages[active])return;
    setRenamingStage({day:active,stage:s,name:p.stageNames?.[active]?.[s]||""});
  }
  function saveStageName(e:FormEvent){
    e.preventDefault();const p=current.current,r=renamingStage;if(!p||!r)return;
    update({...p,stageNames:withStageName(p.stages,p.stageNames,r.day,r.stage,r.name)});
    resetPlaylist();setRenamingStage(null);
  }
  function removeStage(removing:number){
    const p=current.current;if(!p||p.stages[active]<=1)return;
    const removed=p.acts.filter(a=>a.day===active&&a.stage===removing);
    if(removed.length&&!window.confirm("Remove "+stageTitle(p,active,removing)+" and its "+removed.length+" "+(removed.length===1?"set":"sets")+"?"))return;
    const next=withoutStage(p,active,removing);if(!next)return;
    const refund=cost(p)-uniqueCost(next.acts),selected=Math.min(stage>removing?stage-1:stage,next.stages[active]-1);
    update({...p,...next});resetPlaylist();clearSearch();setSwapId(null);setEditing(null);setStage(selected);setBookingStart(null);setTimelineFocus(null);
    setNotice(refund?num(refund)+" listeners refunded.":"Stage removed.");
  }
  function fail(message:string,over=false){setError(message);if(over){setShake(false);requestAnimationFrame(()=>{setShake(true);window.setTimeout(()=>setShake(false),460)})}}
  function book(a:Candidate){
    const p=current.current;if(!p)return false;
    const target=swapId?p.acts.find(x=>x.id===swapId):undefined;
    const replacing=target?p.acts.filter(x=>artistKey(x)===artistKey(target)):[];
    const remaining=target?p.acts.filter(x=>artistKey(x)!==artistKey(target)):p.acts;
    if(remaining.some(x=>x.id===a.id||artistKey(x)===artistKey(a))){fail(a.name+" is already on your lineup.");return false}
    if(!canBookGenre(a,selectedGenres(p),p.preset)){
      fail(a.manual||!a.genres.length?"Genre could not be verified. Only artists with verified genres can join this festival.":a.name+" doesn't match your genre lock.");return false
    }
    if(!canBookEra(a,p.era)){fail("Artist activity could not be verified for "+eraLabel(p.era!)+".");return false}
    if(!canBookGeography(a,p.geo)){fail(a.geoEvidence?a.name+" doesn't match your geography lock.":"Artist origin could not be verified.");return false}
    const used=cost(p),nextCost=uniqueCost(remaining)+a.listeners;
    if(nextCost>p.budget&&(!target||nextCost>=used)){fail("Over budget! "+a.name+" needs "+num(Math.max(0,nextCost-p.budget))+" more listeners."+ (target?" The original artist is unchanged.":""),true);return false}
    if(target){
      const replacements=replacing.map((x,i)=>({...a,id:i?a.id+"-set-"+i:a.id,spotifyId:/^[A-Za-z0-9]{22}$/.test(a.id)?a.id:undefined,day:x.day,stage:x.stage,start:x.start,duration:x.duration,timingEstimated:x.timingEstimated}));
      update({...p,acts:[...remaining,...replacements]});setSwapId(null);resetPlaylist();clearSearch();setBookingStart(null);setNotice(target.name+" swapped for "+a.name+" · "+replacing.length+" "+(replacing.length===1?"set":"sets")+".");setTimelineFocus({day:target.day,stage:target.stage,minute:target.start});return true;
    }
    const duration=defaultDuration(a.listeners,p.budget),s=Math.min(stage,p.stages[a.day]-1),close=closeOf(p);
    const start=bookingStart===null?(firstFree(p.acts,a.day,s,duration,DEFAULT_START,undefined,close,SET_GAP)??firstFree(p.acts,a.day,s,duration,OPEN,undefined,close,SET_GAP)):bookingStart;
    if(start===null||!fits(p.acts,a.day,s,start,duration,undefined,close,SET_GAP)){fail("Choose a slot with a 15-minute gap between sets.");return false}
    if(p.acts.length>=(p.historical?5000:500)){fail("This lineup has reached the set limit.");return false}
    update({...p,acts:[...p.acts,{...a,stage:s,start,duration}]});resetPlaylist();clearSearch();setBookingStart(null);setNotice(a.name+" added to "+names(p.days,p.preset)[a.day]+", "+stageTitle(p,a.day,s)+" at "+time(start)+".");setTimelineFocus({day:a.day,stage:s,minute:start});return true
  }
  function openManual(reason:string,n=query){
    if(current.current?.geo){fail("Only artists with a verified origin in your selected countries or regions can be booked.");setManual(false);return}
    if(current.current?.era){fail("Only artists with verified activity in "+eraLabel(current.current.era)+" can be booked.");setManual(false);return}
    if(current.current&&selectedGenres(current.current).length){fail("This genre-locked festival only accepts artists with verified genre metadata.");setManual(false);return}
    setManualReason(reason);setManualName(n.trim().slice(0,100));setManualCost("");setManualGenre("");setManual(true);setResults([]);setPredicting(false);setDidYouMean(false)
  }
  function lookup(q:string):Promise<Result[]>{
    const key=normalize(q);
    const cached=searchCache.current.get(key);if(cached)return cached;
    const task=fetch("/api/search?q="+encodeURIComponent(q)).then(async response=>{
      const data=await response.json();if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Search temporarily unavailable.");
      return (Array.isArray(data.artists)?data.artists:[]).map(result).filter((x:Result|null):x is Result=>!!x) as Result[]
    });
    searchCache.current.set(key,task);
    if(searchCache.current.size>64)searchCache.current.delete(searchCache.current.keys().next().value!);
    void task.catch(()=>{if(searchCache.current.get(key)===task)searchCache.current.delete(key)});
    return task
  }
  useEffect(()=>{
    const q=query.trim(),key=normalize(q);
    if(view!=="builder"||busy||manual||key.length<3||aliases.has(q.toLowerCase())||submitted.current===key){setPredicting(false);return}
    const seq=request.current;
    const timer=window.setTimeout(async()=>{
      // Never wait for a previous prefix request. Local suggestions are already
      // visible; only fill out the list with the provider's fresh search.
      setPredicting(true);
      try{
        const list=await lookup(q);
        if(request.current===seq&&submitted.current!==key)setResults(previous=>mergeSuggestions(q,list,previous));
      }catch{/* Keep local suggestions when the network is slow or unavailable. */}
      finally{if(request.current===seq)setPredicting(false)}
    },instantMatches(q).length?240:130);
    return()=>window.clearTimeout(timer)
  },[query,busy,manual,view,active,stage,bookingStart]);
  async function resolveResult(r:Result):Promise<Result>{
    if(!r.local)return r;
    const exact=[...new Map((await lookup(r.name)).filter(x=>normalize(x.name)===normalize(r.name)).map(x=>[x.id,x])).values()];
    if(exact.length===1)return exact[0];
    throw Error(exact.length?"Multiple Spotify artists share that name. Search and select the intended artist.":"Artist not found on Spotify.");
  }
  async function candidate(r:Result,day:number,era?:Era,geo?:GeographySelection):Promise<Candidate>{
    const resolved=await resolveResult(r);
    // Both independent checks run together rather than making the listener
    // lookup wait for the external music-history lookup.
    // Match catalog evidence to an exact known Spotify ID, or one unique exact
    // provider result. A name alone is never enough if Spotify has duplicates.
    const entry=catalogArtist(resolved.name);
    const identity=entry?(entry.id?Promise.resolve(entry.id===resolved.id):r.local?Promise.resolve(true):lookup(entry.name).then(list=>{
      const exact=new Set(list.filter(x=>keyOf(x.name)===keyOf(entry.name)).map(x=>x.id));
      return exact.size===1&&exact.has(resolved.id);
    },()=>false)):Promise.resolve(false);
    const origin=geo?catalogOrigin(entry):undefined;
    const curatedOrigin=geo&&r.id===resolved.id&&validGeoEvidence(r.geoEvidence)?r.geoEvidence:origin&&await identity?origin:undefined;
    // Reject a known mismatch before spending a live listener-count lookup.
    if(geo&&curatedOrigin&&!geographyMatches(curatedOrigin,geo))throw Error(resolved.name+" doesn't match your geography lock.");
    const curated=era?datedActivity(entry,era):undefined;
    const reportTask=era?(curated?identity.then(same=>same?{eligible:true,evidence:curated}:getEra(resolved.id,era)):getEra(resolved.id,era)):Promise.resolve(undefined);
    const geoTask=geo?(curatedOrigin?Promise.resolve(curatedOrigin):getGeography(resolved.id)):Promise.resolve(undefined);
    const [data,report,geoEvidence]=await Promise.all([getArtist(resolved.id),reportTask,geoTask]);
    if(geo&&!geographyMatches(geoEvidence,geo))throw Error(resolved.name+" doesn't match your geography lock.");
    let eraEvidence:EraEvidence|undefined;
    if(era){
      if(!report?.eligible||!validEvidence(report.evidence)||!canBookEra({eraEvidence:report.evidence} as Candidate,era)){
        throw Error(report?.evidence||report?.reason==="outside"?resolved.name+" was not active in "+eraLabel(era)+".":"Could not verify "+resolved.name+" for "+eraLabel(era)+".");
      }
      eraEvidence=report.evidence;
    }
    const raw=data.monthly_listeners;
    const listeners=typeof raw==="number"?raw:typeof raw==="string"&&raw.trim()?Number(raw.replace(/,/g,"")):NaN;
    if(!Number.isFinite(listeners)||listeners<0)throw Error("Listener count unavailable for "+resolved.name+".");
    const supplied:string[]=Array.isArray(data.genres)?data.genres.filter((g:unknown):g is string=>typeof g==="string"&&g.trim().length>0):[];
    // Catalog genre tags cover crossover acts and fill gaps in provider tags.
    // Preserve the provider's ordering for the poster's primary genre.
    const fullGenres=[...new Set([...supplied,...(r.id===resolved.id?r.verifiedGenres??[]:[]),...(entry&&await identity?entry.genres:[])])];
    const genres=Array.from(new Set([...categories(fullGenres),...fullGenres])).slice(0,40);
    return {id:resolved.id,name:typeof data.name==="string"?data.name:resolved.name,listeners:Math.trunc(listeners),genres,image:result(data)?.image||resolved.image,eraEvidence,geoEvidence,day};
  }
  async function detail(r:Result,day:number,seq:number){
    try{
      const a=await candidate(r,day,current.current?.era,current.current?.geo);
      if(request.current===seq)book(a);
    }catch(e){if(request.current===seq){
      const message=e instanceof Error?e.message:"Could not look up this artist.";
      fail(message);
      if(!(current.current&&selectedGenres(current.current).length)&&!current.current?.era&&!current.current?.geo&&!message.startsWith("Multiple Spotify"))openManual(message,r.name);
      // For an ambiguous local name, let users select the actual Spotify result.
      if(r.local&&message.startsWith("Multiple Spotify")){
        try{const list=await lookup(r.name);if(request.current===seq)setResults(list.filter(x=>normalize(x.name)===normalize(r.name)))}catch{}
      }
    }}finally{if(request.current===seq)setBusy(false)}
  }
  async function randomArtist(){
    const p=current.current;if(!p||busy)return;
    const target=swapId?p.acts.find(x=>x.id===swapId):undefined;
    const remaining=target?p.acts.filter(x=>artistKey(x)!==artistKey(target)):p.acts;
    const budget=p.budget-uniqueCost(remaining);
    if(budget<=0){fail("No listener budget remaining.",true);return}
    const seq=++request.current,day=active;
    submitted.current=normalize(query);setError("");setNotice("");setResults([]);setManual(false);setDidYouMean(false);setPredicting(false);setBusy(true);setRandomBusy(true);
    const missKey=(a:CatalogArtist)=>[selectedGenres(p).slice().sort().join(","),p.era?.from,p.era?.to,p.geo?.slice().sort().join(","),keyOf(a.name)].join(":");
    const booked=new Set(p.acts.map(a=>keyOf(a.name)));
    // For underrepresented countries, supplement source-ranked name hints
    // with country-specific verified Spotify IDs. Cached responses make
    // subsequent Random picks fast. Existing popular pools remain local.
    const sparse=countriesNeedingDiscovery(p.geo,booked);
    const additional:CatalogArtist[]=[];
    if(sparse.length){
      const selected=sparse.slice().sort(()=>Math.random()-.5).slice(0,2);
      const loaded=await Promise.all(selected.map(c=>getCountryDiscovery(c).catch(()=>[])));
      if(request.current!==seq)return;
      additional.push(...loaded.flat());
    }
    const scored=randomPool({era:p.era,geo:p.geo,genre:selectedGenres(p),preset:p.preset,budget,booked,additional,
      warm:a=>!!a.id&&((artistCache.get(a.id)?.until??0)>Date.now()),
      recentFailure:a=>(randomMisses.get(missKey(a))??0)>Date.now()
    }).slice(0,p.era||selectedGenres(p).length||p.geo?8:5);
    if(!scored.length){setBusy(false);setRandomBusy(false);fail(p.geo?"No more Random artists indexed for your selected places. Try searching for an artist.":"No more artists in the Random pool. Try searching.");return}
    function rememberMiss(a:CatalogArtist){
      randomMisses.set(missKey(a),Date.now()+90_000);
      if(randomMisses.size>240)randomMisses.delete(randomMisses.keys().next().value!);
    }
    let unavailable=false;
    try{
      // Start one candidate, then hedge with one additional candidate only if
      // the first is slow. Race completed verifications rather than waiting
      // for every candidate in order. Never run more than two at once;
      // use a bounded fallback pool when a lock makes discovery harder.
      type Attempt={index:number;artist?:Candidate};
      const pending=new Map<number,Promise<Attempt>>();
      let next=0;
      const launch=()=>{
        if(next>=scored.length||pending.size>=2||request.current!==seq)return;
        const index=next++,entry=scored[index];
        pending.set(index,candidate(localResult(entry),day,p.era,p.geo).then(artist=>({index,artist}),()=>({index})));
      };
      launch();
      while(pending.size){
        if(request.current!==seq)return;
        let timer:ReturnType<typeof setTimeout>|undefined;
        const candidates:Array<Promise<Attempt|null>>=[...pending.values()];
        if(pending.size===1&&next<scored.length)candidates.push(new Promise(resolve=>{timer=setTimeout(()=>resolve(null),700)}));
        const completed=await Promise.race(candidates);
        if(timer!==undefined)clearTimeout(timer);
        if(request.current!==seq)return;
        if(completed===null){launch();continue}
        pending.delete(completed.index);
        // The next candidate is started only after an unsuccessful outcome.
        const a=completed.artist;
        if(!a){unavailable=true;rememberMiss(scored[completed.index]);launch();continue}
        const live=current.current;if(!live)return;
        const liveTarget=swapId?live.acts.find(x=>x.id===swapId):undefined;
        const rest=liveTarget?live.acts.filter(x=>artistKey(x)!==artistKey(liveTarget)):live.acts;
        if(!canBookGenre(a,selectedGenres(live),live.preset)||!canBookEra(a,live.era)||!canBookGeography(a,live.geo)){rememberMiss(scored[completed.index]);launch();continue}
        if(live.acts.some(x=>artistKey(x)===artistKey(a)||x.id===a.id)||uniqueCost(rest)+a.listeners>live.budget){launch();continue}
        if(!liveTarget){
          const duration=defaultDuration(a.listeners,live.budget),s=Math.min(stage,live.stages[day]-1),close=closeOf(live);
          const start=bookingStart??(firstFree(live.acts,day,s,duration,DEFAULT_START,undefined,close,SET_GAP)??firstFree(live.acts,day,s,duration,OPEN,undefined,close,SET_GAP));
          if(start===null||!fits(live.acts,day,s,start,duration,undefined,close,SET_GAP)){launch();continue}
        }
        if(book(a))return;
        launch();
      }
      if(request.current===seq)fail(unavailable?"Couldn't confirm an artist right now. Try Random again or search.":"No match in this batch for your rules, budget and slot. Try Random again or search.");
    }finally{if(request.current===seq){setBusy(false);setRandomBusy(false)}}
  }
  function special(day:number){return book({id:"king-chainz",name:"King Chainz",listeners:0,genres:[],special:true,day})}
  async function search(e:FormEvent){
    e.preventDefault();const q=query.trim();if(!q||busy||!current.current)return;
    setError("");setNotice("");setResults([]);setManual(false);setPredicting(false);submitted.current=normalize(q);const seq=++request.current,day=active;
    if(aliases.has(q.toLowerCase())){special(day);return}
    setBusy(true);
    try{
      const known=instantMatches(q).find(a=>a.id&&normalize(a.name)===normalize(q));
      if(known?.id){await detail(localResult(known),day,seq);return}
      const list=await lookup(q);
      if(request.current!==seq)return;
      const exact=list.filter(r=>normalize(r.name)===normalize(q));
      if(exact.length===1){await detail(exact[0],day,seq);return}
      if(exact.length>1){setResults(exact);setNotice("Select the artist you meant.");return}
      const close=list.filter(r=>plausible(q,r)).slice(0,6);
      // A single correction opportunity per booking attempt, not per keystroke.
      if(close.length&&!didMean.current){
        didMean.current=true;setResults(close);setDidYouMean(true);return
      }
      fail("Artist not found on Spotify.");openManual("Artist not found on Spotify.",q)
    }catch(e){if(request.current===seq){fail(e instanceof Error?e.message:"Search temporarily unavailable.");openManual("Search couldn't verify this artist. Add them manually if needed.",q)}}finally{if(request.current===seq)setBusy(false)}
  }
  function addResult(r:Result){submitted.current=normalize(query);setPredicting(false);setDidYouMean(false);setBusy(true);setError("");setNotice("");setManual(false);void detail(r,active,++request.current)}
  function addManual(e:FormEvent){
    e.preventDefault();const p=current.current;if(!p)return;
    if(aliases.has(manualName.trim().toLowerCase())){special(active);return}
    if(p.geo){fail("Manual artists cannot be verified against the geography lock.");return}
    if(p.era){fail("Manual artists cannot be verified against the era lock.");return}
    if(selectedGenres(p).length){fail("Manual artists cannot be verified against your genre lock.");return}
    const n=Number(manualCost.replace(/,/g,""));
    if(!manualName.trim()||!manualCost.trim()||!Number.isSafeInteger(n)||n<0||n>MAX){fail("Enter an artist name and a whole-number listener cost of 0 to 1 billion.");return}
    book({id:"manual-"+Math.random().toString(36).slice(2)+Date.now().toString(36),name:manualName.trim().slice(0,100),listeners:n,manual:true,genres:manualGenre?[manualGenre]:[],day:active})
  }
  function editAct(a:Artist){setEditError("");setEditing({id:a.id,day:a.day,stage:a.stage,start:a.start,duration:a.duration})}
  function commitEdit(e:FormEvent){
    e.preventDefault();const p=current.current;if(!p||!editing)return;
    const original=p.acts.find(a=>a.id===editing.id);
    const changed=original&&(original.day!==editing.day||original.stage!==editing.stage||original.start!==editing.start||original.duration!==editing.duration);
    if(!fits(p.acts,editing.day,editing.stage,editing.start,editing.duration,editing.id,closeOf(p),changed?SET_GAP:0)){setEditError("Leave a 15-minute gap between sets.");return}
    update({...p,acts:p.acts.map(a=>a.id===editing.id?{...a,...editing,timingEstimated:false}:a)});resetPlaylist();setEditing(null);setActive(editing.day);setStage(editing.stage);setBookingStart(null);setTimelineFocus({day:editing.day,stage:editing.stage,minute:editing.start});setNotice("Set updated.")
  }
  function remove(id:string,all=false){const p=current.current;if(!p)return;const target=p.acts.find(a=>a.id===id);if(!target)return;const acts=p.acts.filter(a=>all?artistKey(a)!==artistKey(target):a.id!==id);const refund=cost(p)-uniqueCost(acts);update({...p,acts});resetPlaylist();setSwapId(null);setError("");setEditing(null);setNotice(target.name+" removed. "+(refund?num(refund)+" listeners refunded.":"Other sets remain booked; no refund yet."));}
  function beginSwap(a:Artist){clearSearch();setEditing(null);setActive(a.day);setStage(a.stage);setBookingStart(null);setTimelineFocus({day:a.day,stage:a.stage,minute:a.start});setSwapId(a.id);setNotice("");window.scrollTo({top:0,behavior:"smooth"});requestAnimationFrame(()=>searchRef.current?.focus());}

  function beginDrag(e:ReactPointerEvent<HTMLButtonElement>,a:Artist,kind:"move"|"resize"){
    if(e.button!==0||dragRef.current)return;
    const scroll=e.currentTarget.closest<HTMLDivElement>(".timeline-scroll");if(!scroll)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMoved.current=false;setDragPreview(null);
    dragRef.current={id:a.id,x:e.clientX,y:e.clientY,start:a.start,duration:a.duration,stage:a.stage,day:a.day,kind,scroll,scrollTop:scroll.scrollTop,scrollLeft:scroll.scrollLeft,pointer:e.pointerId};
  }
  function dragging(e:ReactPointerEvent<HTMLButtonElement>){
    const x=dragRef.current,p=current.current;if(!x||!p||x.pointer!==e.pointerId||!e.currentTarget.hasPointerCapture(e.pointerId))return;
    if(Math.hypot(e.clientX-x.x,e.clientY-x.y)<4&&!dragMoved.current)return;
    dragMoved.current=true;
    // Move a temporary block, not the saved schedule, while the pointer is down.
    setDragPreview(dragPlacement(x,e.clientX,e.clientY,p));
  }
  function finishDrag(e:ReactPointerEvent<HTMLButtonElement>){
    const x=dragRef.current,p=current.current;if(!x||x.pointer!==e.pointerId)return;
    dragRef.current=null;setDragPreview(null);
    if(!p||!dragMoved.current||e.type==="pointercancel"||e.type==="lostpointercapture")return;
    const next=dragPlacement(x,e.clientX,e.clientY,p);
    if(!next.valid){setNotice("Leave a 15-minute gap between sets.");return}
    if(next.stage===x.stage&&next.start===x.start&&next.duration===x.duration)return;
    update({...p,acts:p.acts.map(a=>a.id===x.id?{...a,start:next.start,duration:next.duration,stage:next.stage,timingEstimated:false}:a)});resetPlaylist();
    if(next.stage!==x.stage){retargetSearch();setStage(next.stage);setBookingStart(null)}
    setNotice("Set updated.")
  }
  function clickSlot(a:Artist){if(dragMoved.current){dragMoved.current=false;return}editAct(a)}

  async function showFinished(p:Plan){
    setSwapId(null);clearSearch();setNotice("");setActive(0);setStage(0);setBookingStart(null);setTimelineFocus(null);setOverviewMode("overview");setView("finish");window.scrollTo({top:0});
    const run=++shareRun.current;setLink("");setLinkBusy(true);
    try{const next=await shareLink(p);if(run===shareRun.current)setLink(next)}
    catch(e){if(run===shareRun.current)setNotice(e instanceof Error?e.message:"Could not create share link.")}
    finally{if(run===shareRun.current)setLinkBusy(false)}
  }
  function finish(){const p=current.current;if(!p||!p.acts.length||cost(p)>p.budget)return;update(p,true);void showFinished(p)}
  async function copy(value:string,message:string){try{await navigator.clipboard.writeText(value);setNotice(message)}catch{setNotice("Copy the link or tracklist from the field below.")}}
  async function nativeShare(p:Plan){if(!link)return;try{if(navigator.share)await navigator.share({title:p.name,text:"Build your own festival using my ConcertLe rules!",url:link});else await copy(link,"Concert link copied.")}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setNotice("Couldn't open sharing. Copy the link instead.")}}
  async function buildPlaylist(p:Plan){
    const run=++playlistRun.current;setPlaylistBusy(true);setPlaylist(null);setNotice("");
    const grouped=new Map<string,Artist>();for(const a of p.acts){const k=artistKey(a),prior=grouped.get(k);grouped.set(k,prior?{...prior,duration:prior.duration+a.duration}:a)}const acts=[...grouped.values()].sort((a,b)=>a.day-b.day||a.start-b.start||a.stage-b.stage);const groups:PlaylistGroup[]=[];
    for(let i=0;i<acts.length;i+=3){
      const batch=await Promise.all(acts.slice(i,i+3).map(async a=>{
        const spotifyId=a.spotifyId||a.id;if(a.manual||a.special||!/^[A-Za-z0-9]{22}$/.test(spotifyId))return {artist:a,tracks:[],error:"No verified Spotify profile. Add a song by name below."};
        try{
          const response=await fetch("/api/tracks?id="+encodeURIComponent(spotifyId));const data=await response.json();
          if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Tracks unavailable.");
          const t:Track[]=Array.isArray(data.tracks)?data.tracks:[];
          const count=Math.min(8,Math.max(1,Math.ceil(a.duration/30)));
          const ranked=[...t].sort((a,b)=>b.streams-a.streams);const selected=ranked.slice(0,count);
          if(count>=3&&ranked.length>count){const deep=ranked[Math.min(ranked.length-1,count+2)];selected[count-1]=deep}
          return {artist:a,tracks:selected,error:selected.length?undefined:"No tracks returned. Add a song by name below."};
        }catch(e){return {artist:a,tracks:[],error:e instanceof Error?e.message:"Tracks unavailable."}}
      }));
      if(playlistRun.current!==run)return;groups.push(...batch);
    }
    if(playlistRun.current===run){setPlaylist(mixPlaylist(groups));setPlaylistBusy(false);setNotice("Pregame tracklist ready. Your festival overview is above.");}
  }
  const selectedFestival=festivalById(rules.preset);
  const displayed=view==="shared"?shared:plan;
  const swapArtist=displayed?.acts.find(a=>a.id===swapId);
  const editingArtist=plan?.acts.find(a=>a.id===editing?.id);
  const lineupMatches=displayed?.historical?displayed.acts.filter(a=>!lineupQuery.trim()||normalize(a.name+" "+stageTitle(displayed,a.day,a.stage)).includes(normalize(lineupQuery))):[];
  const playlistText=playlist?[displayed?.name||"ConcertLe playlist",...playlist.map(row=>row.track?row.track.name+" — "+row.artist.name+" | https://open.spotify.com/track/"+row.track.id:(row.custom?.trim()||"song not available")+" — "+row.artist.name)].join("\n"):"";
  return <div className="site">
    <header className="topbar"><button className="wordmark" onClick={home} aria-label="ConcertLe home"><span className="mark"><SmileLogo/></span><span><b>Concert<span>Le</span></b><small>BUILD YOUR OWN MUSIC FESTIVAL</small></span></button>{view!=="home"&&<button className="icon-home" onClick={home} aria-label="Home"><Home size={20}/><span>Home</span></button>}</header>
    <main>
      {!ready?<div className="loading">Loading ConcertLe…</div>:view==="home"?<section className="landing simple-landing"><div className="mode-choices"><button className="mode-choice festival-mode" onClick={()=>{setView("festivals");setNotice("");window.scrollTo({top:0})}}><span><strong>Choose Your Festival</strong><small>Reimagine a famous festival with its original days and budget.</small></span></button><button className="mode-choice own-mode" onClick={()=>setup()}><span><strong>Build Your Own</strong><small>Create your dream festival with your own budget and rules.</small></span></button></div><div className="resume-wrap"><button className="secondary my-festivals-link" onClick={showLibrary}><FolderOpen size={19}/> My Festivals{library.length>0&&<span className="library-count">{library.length}</span>}<ArrowRight size={17}/></button></div>{notice&&<p role="status" className="notice">{notice}</p>}</section>:
      view==="library"?<section className="festival-library">
        <h1>My Festivals</h1>
        {libraryWarning&&<p className="error" role="alert">{libraryWarning}</p>}
        {library.length===0?<div className="card library-empty"><FolderOpen size={30}/><p>No saved festivals yet.</p></div>:<div className="library-list">{library.map(entry=><article className="card library-row" key={entry.id}>
          <button className="library-open" onClick={()=>openSaved(entry)} aria-label={"Open "+entry.plan.name}><div className="library-info"><h2>{entry.plan.name}</h2><div className="library-meta"><span>{label(entry.plan.days,entry.plan.preset)}</span><span>{entry.plan.acts.length} {entry.plan.acts.length===1?"set":"sets"}</span><span className="library-status">{entry.finished?"Finished":"Draft"}</span></div></div><ArrowRight size={20}/></button>
          <button className="library-delete" onClick={()=>deleteSaved(entry)} aria-label={"Delete "+entry.plan.name} title={"Delete "+entry.plan.name}><Trash2 size={18}/></button>
        </article>)}</div>}
        <p className="library-local">Saved automatically on this device.</p>
      </section>:
      view==="festivals"?<section className="festival-picker"><button className="back" onClick={home}><ArrowLeft size={17}/> Back</button><div className="picker-heading"><h1>Choose Your Festival</h1></div><div className="festival-grid">{FESTIVALS.map(f=><article key={f.id} className="festival-option" data-festival={f.id}><button className="festival-select" onClick={()=>setupFestival(f)}><div className="festival-option-title"><h2>{f.name}</h2><span className="festival-arrow"><ArrowRight size={21}/></span></div><p>{f.location}</p><div className="festival-metrics"><span><CalendarDays size={15}/>{f.dayNames.length} {f.dayNames.length===1?"day":"days"}</span><span><Headphones size={15}/>{compact(f.budget)} listeners</span><span><Layers size={15}/>{f.stageCap} {f.stageCap===1?"stage":"stages"} max</span></div>{f.genre&&<span className="festival-genre locked"><Lock size={13}/> {festivalGenre(f.genre,f.id)} only</span>}</button><button className="history-card-action" onClick={()=>openHistory(f,"festivals")}><CalendarDays size={16}/> View historical lineup <ArrowRight size={16}/></button></article>)}</div><p className="estimate-note">Estimated listener budgets</p></section>:
      view==="history"&&historyPreset?<FestivalHistory key={historyPreset.id} preset={historyPreset} onBack={()=>{preloadRun.current++;setPreloading(false);setView(historyBack);window.scrollTo({top:0})}} onBuild={()=>setupFestival(historyPreset)} onPreload={()=>preloadFestival(historyPreset,historyBack==="setup"?name:"My "+historyPreset.name,historyBack==="setup"?Number(budgetText.replace(/,/g,"")):historyPreset.budget)} preloading={preloading} errorMessage={notice}/>: 
      view==="setup"?<section className="setup-wrap"><button className="back" onClick={()=>setupReturn==="shared"?setView("shared"):setupReturn==="festivals"?setView("festivals"):home()}><ArrowLeft size={17}/> Back</button><div className="setup card"><h1>{selectedFestival?selectedFestival.name:challenge?"Same rules":"Create your festival"}</h1>{selectedFestival&&<p>{selectedFestival.location}</p>}{selectedFestival&&selectedFestival.id!=="woodstock"&&<button type="button" className="secondary setup-history" onClick={()=>openHistory(selectedFestival,"setup")}><CalendarDays size={17}/> View historical lineup <ArrowRight size={16}/></button>}<form onSubmit={start}>
        <label>Festival duration<select className="festival-duration-select" disabled={challenge||preloading} value={rules.days} onChange={e=>{const days=Number(e.target.value) as Days;setRules({...rules,days,budget:days*DAILY});setBudgetText(num(days*DAILY))}}>{selectedFestival?<option value={rules.days}>{rules.days} {rules.days===1?"day":"days"} · {stageLimit(rules.preset)} {stageLimit(rules.preset)===1?"stage":"stages"} max</option>:<><option value={1}>One day</option><option value={2}>Two days</option><option value={3}>Full weekend</option></>}</select></label>
        <label>Monthly listener budget<input inputMode="numeric" disabled={challenge} value={budgetText} onChange={e=>{const s=e.target.value.replace(/[^0-9,]/g,"");if(s.replace(/,/g,"").length<=10&&s.length<=24)setBudgetText(s)}} onBlur={()=>{const n=Number(budgetText.replace(/,/g,""));if(budgetText.replace(/,/g,""))setBudgetText(num(n))}} required/>{!challenge&&<small>Maximum 1 billion</small>}</label>
        <GenrePicker value={selectedFestival?(rules.genre?[rules.genre]:undefined):rules.genres} onChange={genres=>setRules(r=>({...r,genres}))} disabled={challenge}/>
        {!selectedFestival&&<EraPicker value={rules.era} onChange={era=>setRules(r=>({...r,era}))} disabled={challenge}/>}
        {!selectedFestival&&<GeographyPicker value={rules.geo} onChange={geo=>setRules(r=>({...r,geo}))} disabled={challenge}/>}
        <label>Concert name<input placeholder="Dreamfest!" maxLength={65} value={name} onChange={e=>setName(e.target.value)} required/></label>
        {notice&&<p role="alert" className="error"><CircleAlert size={16}/>{notice}</p>}<button className="primary" type="submit" disabled={preloading}>{selectedFestival?"Start empty":challenge?"Start building":"Start building"}<ArrowRight size={19}/></button>{selectedFestival&&selectedFestival.id!=="woodstock"&&<button className="secondary preload-button" type="button" disabled={preloading} onClick={()=>preloadFestival(selectedFestival,name,Number(budgetText.replace(/,/g,"")))}><CalendarDays size={18}/>{preloading?"Preloading…":"Preload historical lineup"}<ArrowRight size={18}/></button>}
      </form></div></section>:
      displayed?<section ref={summaryRef} className={"workspace"+(view==="builder"?"":" final-workspace")}>
      {view==="builder"?<><div className="workspace-title"><div><h1>{displayed.name}</h1><RuleTags p={displayed}/></div><button className="primary finish" disabled={!displayed.acts.length||cost(displayed)>displayed.budget} onClick={finish}>Finish concert <ArrowRight size={18}/></button></div><Budget p={displayed}/></>:
      <><div className="poster-finish-header"><div className="eyebrow">{view==="shared"?"SHARED FESTIVAL":"YOUR FESTIVAL IS READY"}</div>{view==="finish"&&<button className="secondary finish" onClick={()=>{setTimelineFocus(null);setView("builder");setNotice("");window.scrollTo({top:0})}}><ArrowLeft size={17}/> Edit lineup</button>}</div>
      <FestivalPoster plan={displayed} genre={posterGenre(displayed)} dayNames={names(displayed.days,displayed.preset)} link={link}>
        <div className="poster-rule-summary"><RuleTags p={displayed}/><Budget p={displayed}/></div>
        <div className="finish-actions poster-link-actions"><button className="secondary" disabled={!link||linkBusy} onClick={()=>nativeShare(displayed)}><Share2 size={17}/> Share concert link</button><button className="secondary" disabled={!link} onClick={()=>copy(link,"Concert link copied.")}><Copy size={16}/> Copy link</button><details className="share-details"><summary>Shareable link</summary><input aria-label="Shareable concert link" readOnly value={link} onFocus={e=>e.currentTarget.select()}/></details></div>
        {view==="shared"&&<div className="challenge-actions"><button className="primary" onClick={()=>setup(displayed)}>Create with the same rules <ArrowRight size={18}/></button><button className="secondary" onClick={()=>setup()}>Start from scratch <Plus size={18}/></button></div>}
      </FestivalPoster>
      </>}
      {view!=="shared"&&libraryWarning&&<div className="error" role="alert">{libraryWarning}</div>}
      {view!=="builder"&&notice&&<div className="notice" role="status">{notice}</div>}
      {view==="builder"?<div className="booking card"><div className="booking-top"><div><h2>{swapArtist?"Swap artist":"Add artist"}</h2><span>{swapArtist?<><b>{swapArtist.name}</b> · {num(swapArtist.listeners)} listeners</>:<><b>{names(displayed.days,displayed.preset)[active]}{displayed.stages[active]>1||displayed.stageNames?.[active]?.[stage]?" · "+stageTitle(displayed,active,stage):""}</b></>}{bookingStart!==null&&<span className="selected-booking-time"> · {time(bookingStart)} <button type="button" aria-label="Clear selected booking time" title="Clear selected time" onClick={()=>{retargetSearch();setBookingStart(null)}}><X size={13}/></button></span>}</span></div><div className="booking-controls">{swapArtist?<button className="secondary" onClick={()=>{setSwapId(null);clearSearch()}}>Cancel swap</button>:null}{!swapArtist&&displayed.stages[active]>1&&<label>Stage<select aria-label="Select booking stage" value={stage} onChange={e=>chooseStage(Number(e.target.value))}>{Array.from({length:displayed.stages[active]},(_,i)=><option key={i} value={i}>{stageTitle(displayed,active,i)}</option>)}</select></label>}</div></div>
        <form className={"search-form"+(shake?" shake":"")} onSubmit={search}><div className="search-field"><Search size={20}/><input ref={searchRef} aria-label="Search for an artist" placeholder="Search artists…" maxLength={100} value={query} onChange={e=>{request.current++;submitted.current="";const value=e.target.value;setQuery(value);setBusy(false);setRandomBusy(false);setResults(previous=>mergeSuggestions(value,[],previous));setError("");setNotice("");setManual(false);setDidYouMean(false);setPredicting(false)}} required/><button type="button" className="clear" aria-label="Clear search" onClick={clearSearch}>{query&&<X size={17}/>}</button></div><button className="primary" disabled={busy||!query.trim()} type="submit">{busy&&!randomBusy?"Searching…":swapArtist?"Find replacement":"Search"}</button><button className="secondary random-button" type="button" disabled={busy} onClick={randomArtist} aria-label="Pick a random eligible artist"><Shuffle size={17}/>{randomBusy?"Picking…":"Random"}</button></form>
        {error&&<div className="error" role="alert"><CircleAlert size={16}/>{error}</div>}{notice&&<div className="notice" role="status"><Check size={15}/>{notice}</div>}
        {predicting&&!results.length&&<p className="predicting" role="status">Finding artists…</p>}{didYouMean&&results.length>0&&<p className="did-you-mean" role="status">Did you mean one of these artists?</p>}{results.length>0&&<div className="search-results predictive-results">{results.map(r=><button key={r.id} disabled={busy} onClick={()=>addResult(r)}><Avatar a={r}/><strong>{r.name}</strong><span><Plus size={18}/> {swapArtist?"Swap":"Book"}</span></button>)}</div>}
        {!manual&&!selectedGenres(displayed).length&&!displayed.era&&!displayed.geo&&query.trim()&&!busy&&<button className="text-button" onClick={()=>openManual("Add artist manually")}><Plus size={16}/> Add manually</button>}
        {manual&&<form className="manual" onSubmit={addManual}><div className="manual-head"><h3>{manualReason}</h3><button type="button" aria-label="Close manual artist form" onClick={()=>setManual(false)}><X size={18}/></button></div><div className="manual-fields"><label>Artist name<input value={manualName} onChange={e=>setManualName(e.target.value)} required maxLength={100}/></label><label>Listener cost<input value={manualCost} onChange={e=>{const s=e.target.value.replace(/[^0-9]/g,"");if(s.length<=10)setManualCost(s?num(Number(s)):"")}} inputMode="numeric" placeholder="e.g. 500,000" required/></label><label>Genre (optional)<select value={manualGenre} onChange={e=>setManualGenre(e.target.value)}><option value="">Choose genre</option>{GENRES.map(g=><option key={g}>{g}</option>)}</select></label></div><button type="submit" className="secondary"><Plus size={17}/> {swapArtist?"Confirm swap":"Add artist to "+names(displayed.days,displayed.preset)[active]}</button></form>}
        <DayTabs p={displayed} active={active} setActive={selectDay}/>
        </div>:null}
      {view==="builder"&&displayed.historical&&<details className="card lineup-manager"><summary><ListMusic size={18}/> Manage lineup <span>{displayed.acts.length.toLocaleString()} sets</span></summary><div className="lineup-manager-search"><Search size={18}/><input aria-label="Find booked artist" placeholder="Find a booked artist or stage…" value={lineupQuery} onChange={e=>{setLineupQuery(e.target.value);setLineupLimit(15)}}/></div><div className="lineup-manager-list">{lineupMatches.slice(0,lineupLimit).map(a=><div className="lineup-manager-row" key={a.id}><div><strong>{a.name}</strong><small>{names(displayed.days,displayed.preset)[a.day]} · {stageTitle(displayed,a.day,a.stage)} · {time(a.start)}{a.timingEstimated?" (estimated)":""}</small><small>{costLabel(a)}{setCount(displayed,a)>1?" · shared cost":""}</small></div><button className="secondary" aria-label={"Swap "+a.name} onClick={()=>beginSwap(a)}>Swap</button><button className="secondary" aria-label={"Edit "+a.name+" set"} onClick={()=>editAct(a)}>Edit</button></div>)}</div>{!lineupMatches.length&&<p>No matching sets.</p>}{lineupMatches.length>lineupLimit&&<button className="secondary" onClick={()=>setLineupLimit(n=>n+30)}>Show more ({lineupMatches.length-lineupLimit} remaining)</button>}</details>}
      {view!=="builder"&&<div className="view-switch" aria-label="Lineup view"><button aria-pressed={overviewMode==="overview"} className={overviewMode==="overview"?"selected":""} onClick={()=>setOverviewMode("overview")}><ListMusic size={16}/> Overview</button><button aria-pressed={overviewMode==="timeline"} className={overviewMode==="timeline"?"selected":""} onClick={()=>{setTimelineFocus(null);setOverviewMode("timeline")}}><CalendarDays size={16}/> Timeline</button></div>}
      {view!=="builder"&&overviewMode==="overview"?<FestivalOverview p={displayed}/>:<>
      {view!=="builder"&&<DayTabs p={displayed} active={active} setActive={selectDay}/>}
      
      <DayBoard p={displayed} active={active} stage={stage} edit={view==="builder"} focus={timelineFocus} preview={dragPreview} chooseStage={chooseStage} addStage={addStage} removeStage={removeStage} renameStage={renameStage} editAct={editAct} beginDrag={beginDrag} drag={dragging} finishDrag={finishDrag} clickSlot={clickSlot}/>
      </>}
      {displayed.acts.length>0&&<div className="legend">{[...new Set(displayed.acts.filter(a=>!a.special).map(genreOf))].map(g=><span key={g}><i style={{background:COLORS[g]}}/>{g}</span>)}{displayed.acts.some(a=>a.special)&&<span><i style={{background:"#ffc52d"}}/>Special guest</span>}</div>}
      {view!=="builder"&&displayed.acts.length>0&&<section className="playlist card"><div className="playlist-top"><div><h2>Pregame playlist</h2></div><button className="primary" disabled={playlistBusy} onClick={()=>buildPlaylist(displayed)}><Sparkles size={17}/>{playlistBusy?"Building playlist…":playlist?"Rebuild Pregame Playlist":"Build me a Pregame Playlist"}</button></div>
       {playlist&&<div className="tracklist"><div className="tracklist-heading"><h3>{displayed.name}</h3><button className="secondary" onClick={()=>{setOverviewMode("overview");summaryRef.current?.scrollIntoView({behavior:"smooth",block:"start"})}}><ArrowUp size={16}/> Back to poster</button></div>
         <p>{playlist.reduce((n,row)=>n+(row.track||row.custom?.trim()?1:0),0)} songs · Open in Spotify</p>
         <ol className="playlist-songs">{playlist.map((row,i)=><li key={row.artist.id+"-"+(row.track?.id||"manual")} className="playlist-song">
           {row.track?<a href={"https://open.spotify.com/track/"+row.track.id} target="_blank" rel="noreferrer"><span className="song-index">{i+1}</span><span className="song-info"><strong>{row.track.name}</strong><span className="song-artist">{row.artist.name}</span></span><ExternalLink size={15}/></a>:
             <div className="song-unavailable"><span className="song-index">{i+1}</span><div className="song-info"><strong>{row.artist.name}</strong><small>{row.error}</small><input aria-label={"Song for "+row.artist.name} placeholder="Add a song title" value={row.custom||""} onChange={e=>setPlaylist(old=>old?.map((v,j)=>j===i?{...v,custom:e.target.value}:v)||null)}/>{row.custom?.trim()&&<a className="song-search-link" href={"https://open.spotify.com/search/"+encodeURIComponent(row.artist.name+" "+row.custom.trim())} target="_blank" rel="noreferrer">Search Spotify <ExternalLink size={14}/></a>}</div></div>}
         </li>)}</ol>
         <button className="secondary" disabled={playlistBusy} onClick={()=>copy(playlistText,"Playlist tracklist copied.")}><Copy size={16}/> Copy tracklist</button><textarea className="copy-area" aria-label="Playlist tracklist" readOnly value={playlistText} onFocus={e=>e.currentTarget.select()}/></div>}

      </section>}
      </section>:null}
    {renamingStage&&plan&&<div className="edit-overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget)setRenamingStage(null)}}><div className="edit-dialog card" role="dialog" aria-modal="true" aria-label="Rename stage" onKeyDown={e=>{if(e.key==="Escape")setRenamingStage(null)}}><div className="edit-heading"><h2>Rename stage</h2><button className="edit-close" aria-label="Close stage editor" onClick={()=>setRenamingStage(null)}><X size={21}/></button></div><form onSubmit={saveStageName}><label>Stage name<input autoFocus maxLength={120} placeholder={"Stage "+(renamingStage.stage+1)} value={renamingStage.name} onChange={e=>setRenamingStage({...renamingStage,name:e.target.value})}/></label><div className="edit-actions stage-name-actions"><button className="secondary" type="button" onClick={()=>setRenamingStage(null)}>Cancel</button><button className="primary" type="submit">Save name <Check size={17}/></button></div></form></div></div>}
    {editing&&plan&&<div className="edit-overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget)setEditing(null)}}><div className="edit-dialog card" role="dialog" aria-modal="true" aria-label="Edit set" onKeyDown={e=>{if(e.key==="Escape")setEditing(null)}}><div className="edit-heading"><div><h2>{plan.acts.find(a=>a.id===editing.id)?.name}</h2></div><button className="edit-close" aria-label="Close set editor" onClick={()=>setEditing(null)}><X size={21}/></button></div><form onSubmit={commitEdit}><div className="edit-fields">{plan.days>1&&<label>Day<select value={editing.day} onChange={e=>setEditing({...editing,day:Number(e.target.value),stage:0})}>{names(plan.days,plan.preset).map((d,i)=><option key={d} value={i}>{d}</option>)}</select></label>}<label>Stage<select value={editing.stage} onChange={e=>setEditing({...editing,stage:Number(e.target.value)})}>{Array.from({length:plan.stages[editing.day]},(_,i)=><option key={i} value={i}>{stageTitle(plan,editing.day,i)}</option>)}</select></label><label>Start time<select value={editing.start} onChange={e=>{const start=Number(e.target.value);setEditing({...editing,start,duration:Math.min(editing.duration,closeOf(plan)-start)})}}>{times.filter(t=>t<=closeOf(plan)-15).map(t=><option key={t} value={t}>{time(t)}</option>)}</select></label><label>End time<select value={editing.start+editing.duration} onChange={e=>setEditing({...editing,duration:Number(e.target.value)-editing.start})}>{times.filter(t=>t>=editing.start+15&&t<=Math.min(closeOf(plan),editing.start+240)).map(t=><option key={t} value={t}>{time(t)}</option>)}</select></label></div><p className="set-summary"><Clock3 size={16}/> {editing.duration} minutes · {editingArtist?costLabel(editingArtist):""}{editingArtist&&setCount(plan,editingArtist)>1?" · Cost shared across repeat sets":""}</p>{editingArtist?.timingEstimated&&<p className="set-summary">Estimated set time</p>}{editError&&<p role="alert" className="error">{editError}</p>}<div className="edit-actions">{editingArtist&&<button type="button" className="secondary" onClick={()=>beginSwap(editingArtist)}>Swap artist</button>}{editingArtist&&setCount(plan,editingArtist)>1&&<button type="button" className="secondary remove-act" onClick={()=>remove(editing.id,true)}>Remove all {setCount(plan,editingArtist)} sets</button>}<button type="button" className="secondary remove-act" onClick={()=>remove(editing.id)}><X size={16}/> Remove act</button><button className="primary" type="submit">Save set <Check size={17}/></button></div></form></div></div>}
    </main>
  </div>
}
