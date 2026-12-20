"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, PointerEvent as ReactPointerEvent } from "react";
import { ArrowRight, ArrowLeft, ArrowDown, ArrowUp, Search, X, Plus, Music2, Headphones, ChevronDown, Home, Check, Share2, Copy, CalendarDays, Lock, GripHorizontal, Clock3, ListMusic, ExternalLink, CircleAlert, Sparkles, Minus } from "lucide-react";

type Days = 1 | 2 | 3;
type Rules = { days: Days; budget: number; genre: string };
type Artist = { id: string; name: string; listeners: number; genres: string[]; image?: string; manual?: boolean; special?: boolean; day: number; duration: number };
type Plan = Rules & { name: string; acts: Artist[] };
type Result = { id: string; name: string; image?: string };
type Track = { id: string; name: string; streams: number };
type PlaylistGroup = { artist: Artist; tracks: Track[]; error?: string; custom?: string };
const DAILY = 100_000_000;
const MAX = 1_000_000_000;
const SAVE = "concertle-v2";
const GENRES = ["Pop", "Rock", "Hip Hop", "R&B / Soul", "Electronic", "Indie", "Alternative", "Country", "Metal", "Jazz", "Folk", "Latin", "Reggae", "Classical", "Blues", "Punk", "World", "Other"];
const COLORS: Record<string,string> = {Pop:"#e2a2bf",Rock:"#d9ac8a","Hip Hop":"#dfba66","R&B / Soul":"#c7a5d6",Electronic:"#88c9dc",Indie:"#a3ccb4",Alternative:"#a2b6db",Country:"#dcc391",Metal:"#b4a9c4",Jazz:"#a9cabd",Folk:"#c7c58c",Latin:"#e1ae96",Reggae:"#b4d39d",Classical:"#c8c0df",Blues:"#9ab9d1",Punk:"#dc9e9f",World:"#d7c4a6",Other:"#d3d5cb"};
const OLD = "dream-festival-plan-v1";
const names=(d:Days)=>d===1?["Saturday"]:d===2?["Friday","Saturday"]:["Friday","Saturday","Sunday"];
const label=(d:Days)=>d===1?"One day":d===2?"Two days":"Full weekend";
const num=(n:number)=>n.toLocaleString("en-US");
const compact=(n:number)=>new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:2}).format(n);
const normalize=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const aliases=new Set(["king chainz","emperor chainz","mc chain","matt xu","kingchainz"]);
const cost=(p:Plan)=>p.acts.reduce((n,a)=>n+a.listeners,0);
const defaultDuration=(listeners:number,budget:number)=>listeners>=budget*.15 && listeners>0?90:listeners>=budget*.03&&listeners>0?45:30;
const clampDuration=(n:number)=>Math.max(15,Math.min(240,Math.round(n/5)*5));
const time=(n:number)=>{const h=Math.floor(n/60)%24;return (h%12||12)+":"+String(n%60).padStart(2,"0")+(h>=12?" PM":" AM")+(n>=1440?" +"+Math.floor(n/1440)+"d":"")};
function categories(genres:string[]) {
  const out=new Set<string>();
  for(const raw of genres){
    const g=normalize(raw);
    if(GENRES.some(x=>normalize(x)===g)) out.add(GENRES.find(x=>normalize(x)===g)!);
    const patterns:[string,RegExp][]=[
      ["Hip Hop",/hip hop|rap|trap|drill|boom bap|grime/],["R&B / Soul",/r b|rnb|rhythm and blues|soul|motown|funk/],["Electronic",/electronic|edm|house|techno|trance|dubstep|drum and bass|ambient|dance|garage/],
      ["Indie",/indie|bedroom pop/],["Alternative",/alternative|alt rock|alt pop/],["Metal",/metal|metalcore|deathcore/],["Punk",/punk|hardcore/],["Rock",/rock|grunge|shoegaze|psychedelic|britpop/],
      ["Country",/country|americana|bluegrass/],["Jazz",/jazz|bebop|swing/],["Folk",/folk|singer songwriter/],["Latin",/latin|reggaeton|salsa|bachata|cumbia|regional mexican|banda|corridos|tango|urbano|bossa nova/],["Reggae",/reggae|dancehall|ska|dub\b/],
      ["Classical",/classical|orchestra|opera|baroque|chamber|symphon/],["Blues",/blues/],["Pop",/pop|k pop|j pop/],["World",/world|afrobeat|afropop|bollywood|amapiano/]];
    for(const [name,pattern] of patterns) if(pattern.test(g)) out.add(name);
  }
  return [...out];
}
const genreOf=(a:Artist)=>categories(a.genres)[0]||"Other";
function matches(genres:string[],genre:string){return !genre||(genre==="Other"?genres.length>0&&categories(genres).length===0||categories(genres).includes("Other"):categories(genres).includes(genre))}
function imageUrl(x:unknown) {return typeof x==="string"&&/^https:\/\/(?:i|mosaic)\.scdn\.co\/[a-z0-9/_-]+$/i.test(x)&&x.length<250?x:undefined;}
function result(x:any):Result|null {const id=x?.artist_id||x?.id;return typeof id==="string"&&/^[a-zA-Z0-9]{22}$/.test(id)&&typeof x.name==="string"?{id,name:x.name,image:imageUrl(x.avatar_url||x.image_url||x.image)}:null;}
function validate(p:any):Plan{
  if(!p||![1,2,3].includes(p.days)||!Number.isSafeInteger(p.budget)||p.budget<1||p.budget>MAX||typeof p.name!=="string"||typeof p.genre!=="string"||(p.genre&&!GENRES.includes(p.genre))||!Array.isArray(p.acts)||p.acts.length>500)throw new Error("Invalid concert");
  const seen=new Set<string>();
  const acts:Artist[]=p.acts.map((a:any)=>{
    if(!a||typeof a.id!=="string"||a.id.length>100||seen.has(a.id)||typeof a.name!=="string"||!a.name.trim()||!Number.isSafeInteger(a.listeners)||a.listeners<0||!Number.isInteger(a.day)||a.day<0||a.day>=p.days||!Number.isInteger(a.duration)||a.duration<15||a.duration>240||a.duration%5!==0)throw new Error("Invalid artist");
    seen.add(a.id);
    const genres=Array.isArray(a.genres)?a.genres.filter((g:unknown):g is string=>typeof g==="string").slice(0,15).map((g:string)=>g.slice(0,100)):[];
    const special=a.id==="king-chainz"&&a.listeners===0;
    if(p.genre&&!special&&!matches(genres,p.genre))throw new Error("Invalid genre");
    return {id:a.id,name:a.name.slice(0,100),listeners:a.listeners,genres,image:imageUrl(a.image),manual:!!a.manual,special,day:a.day,duration:a.duration};
  });
  const plan={days:p.days as Days,budget:p.budget,genre:p.genre,name:p.name.slice(0,65)||"My festival",acts};
  if(cost(plan)>plan.budget)throw new Error("Invalid budget");
  return plan;
}
function migrate(p:any):Plan{
  const acts:Artist[]=p.artists.map((a:any)=>{const s=p.slots?.find((x:any)=>x.artistId===a.id);return {...a,genres:a.genres||[],day:s?.day||0,duration:clampDuration(s?.duration||defaultDuration(a.listeners,p.days*DAILY))}});
  acts.sort((a,b)=>(p.slots?.find((s:any)=>s.artistId===a.id)?.start||0)-(p.slots?.find((s:any)=>s.artistId===b.id)?.start||0));
  return validate({...p,budget:p.days*DAILY,genre:"",acts});
}
function bytesToString(b:Uint8Array){let s="";for(const v of b)s+=String.fromCharCode(v);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function shareLink(p:Plan){
  const payload=JSON.stringify({v:2,...p,acts:p.acts.map(a=>({...a,image:imageUrl(a.image)}))});
  let token="u."+bytesToString(new TextEncoder().encode(payload));
  if(typeof CompressionStream!=="undefined"){try{const b=new Uint8Array(await new Response(new Blob([payload]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); const z="z."+bytesToString(b);if(z.length<token.length)token=z;}catch{}}
  if(token.length>100000)throw new Error("This lineup is too large to share in one link.");
  return location.origin+location.pathname+"#festival="+token;
}
async function readLink(token:string){
  if(token.length>100000||!/^[uz]\.[A-Za-z0-9_-]+$/.test(token))throw new Error("Invalid link");
  const b=token.slice(2).replace(/-/g,"+").replace(/_/g,"/");
  let bytes=Uint8Array.from(atob(b+"=".repeat((4-b.length%4)%4)),c=>c.charCodeAt(0));
  if(token[0]==="z"){
    const reader=new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const parts:Uint8Array[]=[];let total=0;
    while(true){const r=await reader.read();if(r.done)break;total+=r.value.length;if(total>200000){await reader.cancel();throw new Error("Link too large")}parts.push(r.value)}
    bytes=new Uint8Array(total);let off=0;for(const part of parts){bytes.set(part,off);off+=part.length}
  }
  const data=JSON.parse(new TextDecoder().decode(bytes));
  return data.v===2?validate(data):data.v===1?migrate(data):(()=>{throw new Error("Invalid link")})();
}
function Avatar({a}:{a:{image?:string;name:string}}){const [failed,setFailed]=useState(false);return <div className="avatar">{a.image&&!failed?<img src={a.image} alt="" onError={()=>setFailed(true)}/>:<Music2 size={20}/>}</div>}
function Budget({p}:{p:Plan}){const used=cost(p),pct=used/p.budget*100;return <div className="budget"><div className="budget-line"><div><div className="eyebrow"><Headphones size={15}/> LISTENERS REMAINING</div><strong>{num(p.budget-used)}</strong></div><div className="budget-right">{num(used)} booked<br/><span>{num(p.budget)} total</span></div></div><div className="meter" role="progressbar" aria-label="Listener budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><i style={{width:pct+"%"}}/></div><div className="budget-foot"><span>{Math.round(pct)}% used</span><span>{p.acts.length} {p.acts.length===1?"act":"acts"} booked</span></div></div>}
function RuleTags({p}:{p:Rules}){return <div className="tags"><span><CalendarDays size={14}/>{label(p.days)}</span><span><Headphones size={14}/>{compact(p.budget)} listeners</span>{p.genre&&<span><Lock size={13}/>{p.genre}</span>}</div>}
function DayBoard({p,active,setActive,edit,change,move,remove,resize,dragMove}:{p:Plan;active:number;setActive:(d:number)=>void;edit:boolean;change?:(id:string,n:number)=>void;move?:(id:string,d:number)=>void;remove?:(id:string)=>void;resize?:(e:ReactPointerEvent<HTMLButtonElement>,a:Artist)=>void;dragMove?:(e:ReactPointerEvent<HTMLButtonElement>)=>void}){
  return <><div className={"day-tabs"+(edit?"":" read-tabs")}>{names(p.days).map((day,i)=><button key={day} className={active===i?"selected":""} onClick={()=>setActive(i)}>{day}<span>{p.acts.filter(a=>a.day===i).length}</span></button>)}</div>
    <div className={"day-board days-"+p.days+(edit?" editable":" readonly")}>{names(p.days).map((day,i)=>{
      const acts=p.acts.filter(a=>a.day===i);let at=720;
      return <section key={day} className={"day"+(active===i?" active":"")}>
        <button className="day-heading" onClick={()=>setActive(i)}><div><span className="eyebrow">DAY {i+1}</span><h2>{day}</h2></div><span className="day-count">{acts.length} {acts.length===1?"act":"acts"}{edit&&active===i?<Check size={16}/>:null}</span></button>
        {acts.length===0?<button className="empty-day" disabled={!edit} onClick={()=>setActive(i)}><Plus size={22}/><strong>{edit?"Book an artist":"No acts booked"}</strong>{edit&&<span>Select this day and search above</span>}</button>:<div className="day-acts">{acts.map((a,j)=>{
          const start=at;at+=a.duration;const genre=genreOf(a);
          return <div key={a.id} className="set-row"><span className="set-time">{time(start)}</span><div className={"artist-block"+(a.special?" special":"")} style={{background:a.special?"#f3c743":COLORS[genre],minHeight:67+a.duration*.88}}>
            <div className="artist-info"><Avatar a={a}/><div className="artist-text"><strong>{a.name}</strong><span>{a.special?"Special guest · Free":compact(a.listeners)+" listeners · "+(a.genres[0]||"Genre unknown")}</span></div>{edit&&<button className="remove" aria-label={"Remove "+a.name} onClick={()=>remove?.(a.id)}><X size={16}/></button>}</div>
            <div className="act-bottom">{edit?<><div className="duration"><button aria-label={"Shorten "+a.name} onClick={()=>change?.(a.id,clampDuration(a.duration-5))}><Minus size={13}/></button><span>{a.duration}m</span><button aria-label={"Lengthen "+a.name} onClick={()=>change?.(a.id,clampDuration(a.duration+5))}><Plus size={13}/></button></div><div className="reorder"><button disabled={j===0} aria-label={"Move "+a.name+" earlier"} onClick={()=>move?.(a.id,-1)}><ArrowUp size={15}/></button><button disabled={j===acts.length-1} aria-label={"Move "+a.name+" later"} onClick={()=>move?.(a.id,1)}><ArrowDown size={15}/></button>{p.days>1&&<select aria-label={"Move "+a.name+" to day"} value={a.day} onChange={e=>move?.(a.id,Number(e.target.value)+10)}>{names(p.days).map((d,k)=><option key={d} value={k}>{d.slice(0,3)}</option>)}</select>}</div></>:<span className="read-duration"><Clock3 size={13}/>{a.duration} min · ends {time(at)}</span>}</div>
            {edit&&<button className="resize" title="Drag to change set length" aria-label={"Resize "+a.name+" set"} onPointerDown={e=>resize?.(e,a)} onPointerMove={dragMove} onKeyDown={e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();change?.(a.id,clampDuration(a.duration+(e.key==="ArrowDown"?5:-5)))}}}><GripHorizontal size={20}/></button>}
          </div></div>;
        })}<div className="end-time"><span>{time(at)}</span><i/>END OF DAY</div></div>}
      </section>
    })}</div></>
}

export default function ConcertLe(){
  const [view,setView]=useState<"home"|"setup"|"builder"|"finish"|"shared">("home");
  const [ready,setReady]=useState(false);
  const [plan,setPlan]=useState<Plan|null>(null),[shared,setShared]=useState<Plan|null>(null);
  const [rules,setRules]=useState<Rules>({days:1,budget:DAILY,genre:""});
  const [budgetText,setBudgetText]=useState(num(DAILY)),[locked,setLocked]=useState(false),[challenge,setChallenge]=useState(false),[name,setName]=useState("");
  const [active,setActive]=useState(0),[query,setQuery]=useState(""),[results,setResults]=useState<Result[]>([]),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[shake,setShake]=useState(false),[notice,setNotice]=useState(""),[manual,setManual]=useState(false),[manualName,setManualName]=useState(""),[manualCost,setManualCost]=useState(""),[manualGenre,setManualGenre]=useState(""),[manualReason,setManualReason]=useState("");
  const [link,setLink]=useState(""),[linkBusy,setLinkBusy]=useState(false),[playlist,setPlaylist]=useState<PlaylistGroup[]|null>(null),[playlistBusy,setPlaylistBusy]=useState(false);
  const searchRef=useRef<HTMLInputElement>(null),current=useRef<Plan|null>(null),request=useRef(0),resizeRef=useRef<{id:string,y:number,minutes:number}|null>(null);
  const playlistRun=useRef(0);
  const update=(p:Plan|null)=>{current.current=p;setPlan(p)};
  const resetPlaylist=()=>{playlistRun.current++;setPlaylist(null);setPlaylistBusy(false);setLink("")};
  useEffect(()=>{
    try{const raw=localStorage.getItem(SAVE);const old=localStorage.getItem(OLD);if(raw)update(validate(JSON.parse(raw)));else if(old)update(migrate(JSON.parse(old)))}catch{}
    const read=async()=>{const token=location.hash.startsWith("#festival=")?location.hash.slice(10):"";if(token){try{setShared(await readLink(token));setActive(0);setView("shared")}catch{setNotice("This concert link could not be opened.");setView("home")}}setReady(true)};
    void read();
    function onHash(){void read()}
    window.addEventListener("hashchange",onHash);return()=>window.removeEventListener("hashchange",onHash);
  },[]);
  useEffect(()=>{if(ready&&plan)try{localStorage.setItem(SAVE,JSON.stringify(plan))}catch{}},[plan,ready]);
  function clearSearch(){request.current++;setBusy(false);setQuery("");setResults([]);setError("");setManual(false);setShake(false)}
  function home(){clearSearch();resetPlaylist();setNotice("");history.replaceState(null,"",location.pathname+location.search);setView("home")}
  function setup(p?:Plan){
    clearSearch();setNotice("");setChallenge(!!p);setRules(p?{days:p.days,budget:p.budget,genre:p.genre}:{days:1,budget:DAILY,genre:""});setBudgetText(num(p?p.budget:DAILY));setLocked(!!p?.genre);setName("");setView("setup")
  }
  function start(e:FormEvent){e.preventDefault();
    const b=Number(budgetText.replace(/,/g,""));
    if(!Number.isSafeInteger(b)||b<1||b>MAX){setNotice("Enter a listener budget between 1 and 1,000,000,000.");return}
    if(locked&&!rules.genre){setNotice("Choose a genre or turn off the genre lock.");return}
    if(plan&&plan.acts.length&& !window.confirm("Starting a new concert replaces the draft saved on this device. Continue?"))return;
    update({days:rules.days,budget:b,genre:locked?rules.genre:"",name:name.trim()||"My festival",acts:[]});setActive(0);clearSearch();resetPlaylist();setNotice("");history.replaceState(null,"",location.pathname+location.search);setView("builder")
  }
  function selectDay(d:number){if(d!==active){clearSearch();setActive(d)}if(view==="builder")searchRef.current?.focus()}
  function fail(message:string,over=false){setError(message);if(over){setShake(false);requestAnimationFrame(()=>{setShake(true);window.setTimeout(()=>setShake(false),460)})}}
  function book(a:Artist){
    const p=current.current;if(!p)return false;
    if(p.acts.some(x=>x.id===a.id||normalize(x.name)===normalize(a.name))){fail(a.name+" is already on your lineup.");return false}
    if(!a.special&&!matches(a.genres,p.genre)){fail(a.name+" doesn't match your "+p.genre+" genre lock.");return false}
    if(a.listeners>p.budget-cost(p)){fail("Over budget! "+a.name+" needs "+num(a.listeners-(p.budget-cost(p)))+" more listeners.",true);return false}
    const next={...p,acts:[...p.acts,{...a,duration:defaultDuration(a.listeners,p.budget)}]};update(next);resetPlaylist();setResults([]);setQuery("");setManual(false);setError("");setNotice(a.name+" added to "+names(p.days)[a.day]+".");return true;
  }
  function openManual(reason:string,n=query){setManualReason(reason);setManualName(n.trim().slice(0,100));setManualCost("");setManualGenre("");setManual(true)}
  async function detail(r:Result,day:number,seq:number){
    try{
      const response=await fetch("/api/artist?id="+encodeURIComponent(r.id));const data=await response.json();
      if(request.current!==seq)return;
      if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Artist details unavailable.");
      const raw=data.monthly_listeners;
      const listeners=typeof raw==="number"?raw:typeof raw==="string"&&raw.trim()?Number(raw.replace(/,/g,"")):NaN;
      if(!Number.isFinite(listeners)||listeners<0){fail("Listener count unavailable for "+r.name+".");openManual("We couldn't verify this artist's listener count.",r.name);return}
      const genres=Array.isArray(data.genres)?data.genres.filter((g:unknown):g is string=>typeof g==="string"):[];
      book({id:r.id,name:typeof data.name==="string"?data.name:r.name,listeners:Math.trunc(listeners),genres,image:result(data)?.image||r.image,day,duration:30})
    }catch(e){if(request.current===seq){fail(e instanceof Error?e.message:"Could not look up this artist.");openManual("Artist details are temporarily unavailable.",r.name)}}finally{if(request.current===seq)setBusy(false)}
  }
  async function search(e:FormEvent){
    e.preventDefault();const q=query.trim();if(!q||busy||!current.current)return;
    setError("");setNotice("");setResults([]);setManual(false);const seq=++request.current,day=active;
    if(aliases.has(q.toLowerCase())){book({id:"king-chainz",name:"King Chainz",listeners:0,genres:[],special:true,day,duration:30});return}
    setBusy(true);
    try{
      const response=await fetch("/api/search?q="+encodeURIComponent(q));const data=await response.json();
      if(request.current!==seq)return;
      if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Search temporarily unavailable.");
      const list:Result[]=(Array.isArray(data.artists)?data.artists:[]).map(result).filter((x:Result|null):x is Result=>!!x);
      const exact=list.filter(r=>normalize(r.name)===normalize(q));
      if(exact.length===1){await detail(exact[0],day,seq);return}
      setResults(exact.length?exact:list);
      if(!list.some(r=>normalize(r.name).includes(normalize(q)))){fail("Artist not found on Spotify.");openManual("Artist not found on Spotify.",q)}
      else if(!exact.length){setNotice("Select an artist below, or add one manually if yours is missing.")}
    }catch(e){if(request.current===seq){fail(e instanceof Error?e.message:"Search temporarily unavailable.");openManual("Search couldn't verify this artist. Add them manually if needed.",q)}}finally{if(request.current===seq)setBusy(false)}
  }
  function addResult(r:Result){setBusy(true);setError("");setNotice("");setManual(false);void detail(r,active,++request.current)}
  function addManual(e:FormEvent){
    e.preventDefault();const p=current.current;if(!p)return;
    if(aliases.has(manualName.trim().toLowerCase())){book({id:"king-chainz",name:"King Chainz",listeners:0,genres:[],special:true,day:active,duration:30});return}
    const n=Number(manualCost.replace(/,/g,""));
    if(!manualName.trim()||!manualCost.trim()||!Number.isSafeInteger(n)||n<0||n>MAX){fail("Enter an artist name and a whole-number listener cost of 0 to 1 billion.");return}
    if(p.genre&&manualGenre!==p.genre){fail("Confirm the artist's genre matches your "+p.genre+" lock.");return}
    book({id:"manual-"+Math.random().toString(36).slice(2)+Date.now().toString(36),name:manualName.trim().slice(0,100),listeners:n,manual:true,genres:manualGenre?[manualGenre]:[],day:active,duration:30})
  }
  function change(id:string,duration:number){const p=current.current;if(p){update({...p,acts:p.acts.map(a=>a.id===id?{...a,duration}:a)});resetPlaylist()}}
  function move(id:string,d:number){
    const p=current.current;if(!p)return;const acts=[...p.acts],i=acts.findIndex(a=>a.id===id);if(i<0)return;
    if(d>=10){const day=d-10;if(day>=p.days||day===acts[i].day)return;const a=acts.splice(i,1)[0];acts.push({...a,day})}
    else{const same=acts.filter(a=>a.day===acts[i].day),j=same.findIndex(a=>a.id===id),other=same[j+d];if(!other)return;const k=acts.findIndex(a=>a.id===other.id);[acts[i],acts[k]]=[acts[k],acts[i]]}
    update({...p,acts});resetPlaylist()
  }
  function remove(id:string){const p=current.current;if(p){update({...p,acts:p.acts.filter(a=>a.id!==id)});resetPlaylist();setError("")}}
  function beginResize(e:ReactPointerEvent<HTMLButtonElement>,a:Artist){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);resizeRef.current={id:a.id,y:e.clientY,minutes:a.duration}}
  function resizing(e:ReactPointerEvent<HTMLButtonElement>){if(!e.currentTarget.hasPointerCapture(e.pointerId)||!resizeRef.current)return;const x=resizeRef.current;change(x.id,clampDuration(x.minutes+(e.clientY-x.y)/.88))}
  async function finish(){const p=current.current;if(!p||!p.acts.length)return;clearSearch();setNotice("");setActive(0);setView("finish");setLinkBusy(true);try{setLink(await shareLink(p))}catch(e){setNotice(e instanceof Error?e.message:"Could not create share link.")}finally{setLinkBusy(false)}}
  async function copy(value:string,message:string){try{await navigator.clipboard.writeText(value);setNotice(message)}catch{setNotice("Copy the link or tracklist from the field below.")}}
  async function nativeShare(p:Plan){if(!link)return;try{if(navigator.share)await navigator.share({title:p.name,text:"Build your own festival using my ConcertLe rules!",url:link});else await copy(link,"Concert link copied.")}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setNotice("Couldn't open sharing. Copy the link instead.")}}
  async function buildPlaylist(p:Plan){
    const run=++playlistRun.current;setPlaylistBusy(true);setPlaylist(null);setNotice("");
    const acts=[...p.acts].sort((a,b)=>a.day-b.day);const groups:PlaylistGroup[]=[];
    for(let i=0;i<acts.length;i+=3){
      const batch=await Promise.all(acts.slice(i,i+3).map(async a=>{
        if(a.manual||a.special||!/^[A-Za-z0-9]{22}$/.test(a.id))return {artist:a,tracks:[],error:"No verified Spotify profile. Add a song by name below."};
        try{
          const response=await fetch("/api/tracks?id="+encodeURIComponent(a.id));const data=await response.json();
          if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Tracks unavailable.");
          const t:Track[]=Array.isArray(data.tracks)?data.tracks:[];
          const count=Math.min(8,Math.max(1,Math.ceil(a.duration/30)));
          const ranked=[...t].sort((a,b)=>b.streams-a.streams);const selected=ranked.slice(0,count);
          if(count>=3&&ranked.length>count){const deep=ranked[Math.min(ranked.length-1,count+2)];selected[count-1]=deep}
          return {artist:a,tracks:selected,error:selected.length?undefined:"No tracks returned. Add a song by name below."};
        }catch(e){return {artist:a,tracks:[],error:e instanceof Error?e.message:"Tracks unavailable."}}
      }));
      if(playlistRun.current!==run)return;groups.push(...batch);setPlaylist([...groups]);
    }
    if(playlistRun.current===run)setPlaylistBusy(false)
  }
  const displayed=view==="shared"?shared:plan;
  const playlistText=playlist?[displayed?.name||"ConcertLe playlist",...playlist.flatMap(g=>g.tracks.length?g.tracks.map(t=>g.artist.name+" — "+t.name+" | https://open.spotify.com/track/"+t.id):[g.artist.name+" — "+(g.custom||"song not available")])].join("\n"):"";
  return <div className="site">
    <header className="topbar"><button className="wordmark" onClick={home} aria-label="ConcertLe home"><span className="mark"><Music2 size={24} strokeWidth={2.6}/></span><span><b>Concert<span>Le</span></b><small>BUILD YOUR OWN MUSIC FESTIVAL</small></span></button><button className="icon-home" onClick={home} aria-label="Home"><Home size={20}/><span>Home</span></button></header>
    <main>
      {!ready?<div className="loading">Loading ConcertLe…</div>:view==="home"?<section className="landing"><div className="hero"><div className="hero-content"><span className="hero-tag"><Music2 size={14}/> YOUR LINEUP. YOUR RULES.</span><h1>Make some<br/> <em>noise.</em></h1><p>Book your favorite artists with a monthly listener budget, build the perfect schedule, and challenge your friends to top your festival.</p><button className="primary big" onClick={()=>setup()}>Create concert <ArrowRight size={21}/></button>{plan&&<button className="secondary resume" onClick={()=>{clearSearch();setActive(0);setView("builder")}}>Continue {plan.name}<ArrowRight size={15}/></button>}</div><div className="hero-visual" aria-hidden="true"><div className="poster-sheet"><div className="mini-top"><span>CONCERTLE</span><span>YOUR WEEKEND</span></div><div className="mini-title">THE<br/>LINEUP<span>.</span></div><div className="mini-label">SATURDAY / MAIN STAGE</div><div className="mini-block pink"><b>THE HEADLINER</b><span>90 MIN</span></div><div className="mini-block green"><b>FAN FAVORITE</b><span>45 MIN</span></div><div className="mini-block purple"><b>HIDDEN GEM</b><span>30 MIN</span></div><div className="mini-bottom"><Headphones size={16}/> MAKE EVERY LISTENER COUNT</div></div><div className="sunburst"/></div></div><div className="landing-footer"><span><i>01</i> Set your rules</span><span><i>02</i> Book your artists</span><span><i>03</i> Share your festival</span></div>{notice&&<p role="status" className="notice">{notice}</p>}</section>:
      view==="setup"?<section className="setup-wrap"><button className="back" onClick={()=>challenge?setView("shared"):home()}><ArrowLeft size={17}/> Back</button><div className="setup card"><div className="eyebrow"><CalendarDays size={15}/>{challenge?"FRIEND CHALLENGE":"NEW CONCERT"}</div><h1>{challenge?"Same rules. Your lineup.":"Create your concert"}</h1><p>{challenge?"Your friend's presets are locked for this challenge.":"Set the ground rules for your ideal festival."}</p><form onSubmit={start}>
        <label>Festival duration<select disabled={challenge} value={rules.days} onChange={e=>{const days=Number(e.target.value) as Days;setRules({...rules,days,budget:days*DAILY});setBudgetText(num(days*DAILY))}}><option value={1}>One day — Saturday</option><option value={2}>Two days — Friday & Saturday</option><option value={3}>Full weekend — Friday to Sunday</option></select></label>
        <label>Monthly listener budget<input inputMode="numeric" disabled={challenge} value={budgetText} onChange={e=>{const s=e.target.value.replace(/[^0-9]/g,"");if(s.length<=10)setBudgetText(s?num(Number(s)):"")}} required/><small>Maximum 1,000,000,000 listeners. Set length does not change the cost.</small></label>
        <div className="genre-lock"><label className="check-label"><input type="checkbox" checked={locked} disabled={challenge} onChange={e=>{setLocked(e.target.checked);if(e.target.checked&&!rules.genre)setRules({...rules,genre:"Rock"})}}/><span><b>Lock genre</b><small>Only book artists matching this genre.</small></span><Lock size={18}/></label>
        {locked&&<label>Genre<select value={rules.genre} disabled={challenge} onChange={e=>setRules({...rules,genre:e.target.value})}>{GENRES.map(g=><option key={g}>{g}</option>)}</select></label>}</div>
        <label>Concert name<input placeholder="e.g. Garden State Festival" maxLength={65} value={name} onChange={e=>setName(e.target.value)} required/></label>
        {notice&&<p role="alert" className="error"><CircleAlert size={16}/>{notice}</p>}<button className="primary" type="submit">{challenge?"Accept challenge":"Start building"}<ArrowRight size={19}/></button>
      </form></div></section>:
      displayed?<section className="workspace"><div className="workspace-title"><div><div className="eyebrow">{view==="builder"?"YOUR FESTIVAL":view==="shared"?"SHARED FESTIVAL":"YOUR FESTIVAL IS READY"}</div><h1>{displayed.name}</h1><RuleTags p={displayed}/></div>{view==="builder"?<button className="primary finish" disabled={!displayed.acts.length} onClick={finish}>Finish concert <ArrowRight size={18}/></button>:view==="shared"?<button className="primary finish" onClick={()=>setup(displayed)}>Create with same rules <ArrowRight size={18}/></button>:<button className="secondary finish" onClick={()=>{setView("builder");setNotice("")}}><ArrowLeft size={17}/> Edit lineup</button>}</div>
      <Budget p={displayed}/>
      {view==="builder"?<div className="booking card"><div className="booking-top"><div><h2>Book an artist</h2><span>Adding to <b>{names(displayed.days)[active]}</b></span></div><div className="day-picker"><select aria-label="Select booking day" value={active} onChange={e=>selectDay(Number(e.target.value))}>{names(displayed.days).map((d,i)=><option key={d} value={i}>{d}</option>)}</select></div></div>
        <form className={"search-form"+(shake?" shake":"")} onSubmit={search}><div className="search-field"><Search size={20}/><input ref={searchRef} aria-label="Search for an artist" placeholder="Search for an artist on Spotify…" value={query} onChange={e=>{request.current++;setQuery(e.target.value);setBusy(false);setResults([]);setError("");setNotice("");setManual(false)}} required/><button type="button" className="clear" aria-label="Clear search" onClick={clearSearch}>{query&&<X size={17}/>}</button></div><button className="primary" disabled={busy||!query.trim()} type="submit">{busy?"Searching…":"Search"}</button></form>
        {error&&<div className="error" role="alert"><CircleAlert size={16}/>{error}</div>}{notice&&<div className="notice" role="status"><Check size={15}/>{notice}</div>}
        {results.length>0&&<div className="search-results">{results.map(r=><button key={r.id} disabled={busy} onClick={()=>addResult(r)}><Avatar a={r}/><strong>{r.name}</strong><span><Plus size={18}/> Book</span></button>)}</div>}
        {!manual&&query.trim()&&!busy&&<button className="text-button" onClick={()=>openManual("Add an artist at a listener cost of your choosing.")}><Plus size={16}/> Can't find your artist? Add manually</button>}
        {manual&&<form className="manual" onSubmit={addManual}><div className="manual-head"><h3>{manualReason}</h3><button type="button" aria-label="Close manual artist form" onClick={()=>setManual(false)}><X size={18}/></button></div><div className="manual-fields"><label>Artist name<input value={manualName} onChange={e=>setManualName(e.target.value)} required maxLength={100}/></label><label>Listener cost<input value={manualCost} onChange={e=>{const s=e.target.value.replace(/[^0-9]/g,"");if(s.length<=10)setManualCost(s?num(Number(s)):"")}} inputMode="numeric" placeholder="e.g. 500,000" required/></label><label>{displayed.genre?"Confirm genre (self-reported)":"Genre (optional)"}<select value={manualGenre} onChange={e=>setManualGenre(e.target.value)} required={!!displayed.genre}><option value="">Choose genre</option>{(displayed.genre?[displayed.genre]:GENRES).map(g=><option key={g}>{g}</option>)}</select></label></div><button type="submit" className="secondary"><Plus size={17}/> Add artist to {names(displayed.days)[active]}</button></form>}
        </div>:<div className="share-panel card"><div><h2>{view==="finish"?"Share your concert":"Beat this lineup"}</h2><p>{view==="finish"?"Send your finished lineup to friends. They can build their own using your exact rules.":"Build a new concert using the same duration, budget and genre lock, or start fresh from Home."}</p></div>{view==="finish"?<><div className="share-actions"><button className="primary" disabled={!link||linkBusy} onClick={()=>nativeShare(displayed)}><Share2 size={18}/> Share concert</button><button className="secondary" disabled={!link} onClick={()=>copy(link,"Concert link copied.")}><Copy size={17}/> Copy link</button></div>{link&&<input aria-label="Shareable concert link" readOnly value={link} onFocus={e=>e.currentTarget.select()}/>}<small>Saved in this browser. Your link is a snapshot of this lineup.</small></>:<button className="primary" onClick={()=>setup(displayed)}>Create with same rules <ArrowRight size={18}/></button>}{notice&&<div className="notice" role="status">{notice}</div>}</div>}
      <div className="schedule-heading"><div><h2>{view==="builder"?"Your schedule":"The lineup"}</h2><p>{view==="builder"?"Select a day to book acts. Drag the bottom of a block to adjust set length.":"Set times, genres and artists across the festival."}</p></div>{view==="builder"&&<span className="hint"><GripHorizontal size={20}/> Drag to resize</span>}</div>
      <DayBoard p={displayed} active={active} setActive={selectDay} edit={view==="builder"} change={change} move={move} remove={remove} resize={beginResize} dragMove={resizing}/>
      {displayed.acts.length>0&&<div className="legend">{[...new Set(displayed.acts.filter(a=>!a.special).map(genreOf))].map(g=><span key={g}><i style={{background:COLORS[g]}}/>{g}</span>)}{displayed.acts.some(a=>a.special)&&<span><i style={{background:"#f3c743"}}/>Special guest</span>}</div>}
      {view==="builder"?<div className="bottom-action"><span><Clock3 size={16}/> Changing set length never spends listeners.</span><button className="primary" disabled={!displayed.acts.length} onClick={finish}>Finish concert <ArrowRight size={18}/></button></div>:displayed.acts.length>0&&<section className="playlist card"><div className="playlist-top"><div><div className="eyebrow"><ListMusic size={16}/> PREGAME PLAYLIST</div><h2>Get in the festival mood.</h2><p>More stage time means more songs. A mix of popular tracks and lesser-streamed picks, when available.</p></div><button className="primary" disabled={playlistBusy} onClick={()=>buildPlaylist(displayed)}><Sparkles size={17}/>{playlistBusy?"Building playlist…":"Build me a Pregame Playlist"}</button></div>
       {playlist&&<div className="tracklist"><h3>{displayed.name}</h3><p>ConcertLe tracklist · {playlist.reduce((n,g)=>n+g.tracks.length+(g.custom?1:0),0)} songs. Open tracks in Spotify; this is not yet saved to your Spotify account.</p>{playlist.map((g,i)=><div className="track-group" key={g.artist.id}><h4>{g.artist.name} <span>{g.artist.duration} min set</span></h4>{g.tracks.map(t=><a key={t.id} href={"https://open.spotify.com/track/"+t.id} target="_blank" rel="noreferrer"><Music2 size={17}/>{t.name}<ExternalLink size={14}/></a>)}{!g.tracks.length&&<div className="track-missing"><span>{g.error}</span><input aria-label={"Song for "+g.artist.name} placeholder="Add a song title" value={g.custom||""} onChange={e=>setPlaylist(old=>old?.map((x,j)=>i===j?{...x,custom:e.target.value}:x)||null)}/>{g.custom&&<a href={"https://open.spotify.com/search/"+encodeURIComponent(g.artist.name+" "+g.custom)} target="_blank" rel="noreferrer">Search Spotify <ExternalLink size={14}/></a>}</div>}</div>)}<button className="secondary" disabled={playlistBusy} onClick={()=>copy(playlistText,"Playlist tracklist copied.")}><Copy size={16}/> Copy tracklist</button><textarea className="copy-area" aria-label="Playlist tracklist" readOnly value={playlistText} onFocus={e=>e.currentTarget.select()}/></div>}
      </section>}
      </section>:null}
    </main><footer><span>ConcertLe</span><span>Build your own music festival.</span></footer>
  </div>
}
