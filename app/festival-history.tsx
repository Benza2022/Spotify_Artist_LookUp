"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, ExternalLink, Search, Layers, X, Music2 } from "lucide-react";
import type { FestivalPreset } from "./festivals";

import type { Archive } from "./history-import";
type ArchivedDay=Archive["days"][number];
const normalized = (value:string) => value.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
const total = (day:ArchivedDay) => day.stages.reduce((sum,stage)=>sum+stage.acts.length,0);

export function FestivalHistory({preset,onBack,onBuild,onPreload,preloading,errorMessage}:{preset:FestivalPreset;onBack:()=>void;onBuild:()=>void;onPreload:()=>void;preloading:boolean;errorMessage:string}) {
  const [archive,setArchive]=useState<Archive|null>(null);
  const [error,setError]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [dayIndex,setDayIndex]=useState(0);
  const [search,setSearch]=useState("");
  const [stageName,setStageName]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    setArchive(null);setError(false);setDayIndex(0);setSearch("");setStageName("");
    fetch("/history/"+encodeURIComponent(preset.id)+".json",{signal:controller.signal})
      .then(r=>{if(!r.ok)throw new Error("Archive unavailable");return r.json() as Promise<Archive>})
      .then(a=>{if(!Array.isArray(a.days)||!Array.isArray(a.sources)||!a.days.length)throw new Error("Invalid archive");setArchive(a);const first=a.days.findIndex(d=>total(d)>0);setDayIndex(Math.max(first,0))})
      .catch(()=>{if(!controller.signal.aborted)setError(true)});
    return ()=>controller.abort();
  },[preset.id,attempt]);
  const day=archive?.days[dayIndex];
  const term=normalized(search.trim());
  const searching=!!term;
  const displayed=useMemo(()=>{
    if(!archive)return [];
    const days=searching?archive.days:day?[day]:[];
    return days.map(d=>({...d,stages:d.stages.filter(s=>searching||!stageName||s.name===stageName).map(s=>({...s,acts:s.acts.filter(a=>!term||normalized(a[0]+" "+s.name).includes(term))})).filter(s=>s.acts.length)})).filter(d=>d.stages.length);
  },[archive,day,stageName,searching,term]);
  const count=archive?.days.reduce((sum,d)=>sum+total(d),0)??0;
  const matched=displayed.reduce((sum,d)=>sum+total(d),0);
  return <section className="history-view" aria-label="Historical festival lineup">
    <button className="back" onClick={onBack}><ArrowLeft size={17}/> Back</button>
    <div className="history-hero festival-option" data-festival={preset.id}>
      <div className="history-hero-content">
        <div className="history-kicker"><CalendarDays size={17}/> Historical lineup</div>
        <h1>{preset.name} {archive?.edition??preset.edition}</h1>
        <p>{preset.location} · {preset.dayNames.length} festival days</p>
        {archive&&<div className="history-facts"><span><Music2 size={16}/> {count.toLocaleString()} programme entries</span><span>{archive.coverage}</span></div>}
      </div>
      <div className="history-hero-actions"><button className="history-build" disabled={!archive||preloading} onClick={onPreload}>{preloading?"Preloading…":"Preload & edit lineup"} <ArrowRight size={19}/></button><button className="history-start-empty" disabled={preloading} onClick={onBuild}>Build from scratch <ArrowRight size={16}/></button></div>
    </div>
    {errorMessage&&<div className="error" role="alert">{errorMessage}</div>}
    {!archive&&!error&&<div className="card history-loading" role="status">Loading the historical lineup…</div>}
    {error&&<div className="card history-loading" role="alert"><p>The archived lineup couldn’t be loaded.</p><button className="primary" onClick={()=>setAttempt(n=>n+1)}>Try again</button></div>}
    {archive&&<>
      <div className="history-context card">
        <p>{archive.note} Browse the original schedule here, or preload it into an editable festival. The preset budget stays fixed; some listener costs and missing times are estimated.</p>
        <div className="history-sources">{archive.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.name}<ExternalLink size={13}/></a>)}</div>
      </div>
      <div className="history-controls card">
        <label htmlFor="archive-search">Find an artist or stage</label>
        <div className="history-search"><Search size={20}/><input id="archive-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search the whole lineup…"/>{search&&<button aria-label="Clear search" onClick={()=>setSearch("")}><X size={18}/></button>}</div>
        <div className="history-day-tabs" aria-label="Festival dates">{archive.days.map((d,i)=><button key={d.label} aria-pressed={!searching&&i===dayIndex} className={!searching&&i===dayIndex?"selected":""} onClick={()=>{setDayIndex(i);setStageName("");setSearch("")}}>{d.label}<span>{total(d)}</span></button>)}</div>
        {!searching&&day&&day.stages.length>0&&<label className="history-stage-filter"><Layers size={18}/><select aria-label="Filter stages" value={stageName} onChange={e=>setStageName(e.target.value)}><option value="">All stages ({day.stages.length})</option>{day.stages.map(s=><option key={s.name} value={s.name}>{s.name}</option>)}</select></label>}
      </div>
      <div className="history-summary"><h2>{searching?"Search results":day?.label}</h2><span>{matched.toLocaleString()} {matched===1?"entry":"entries"}</span></div>
      {displayed.length===0&&<div className="card history-loading">{searching?"No matching acts or stages found.": "No verified programme entries for this date."}</div>}
      {displayed.map(d=><div key={d.label} className="history-day">
        {searching&&<h3 className="history-date">{d.label}</h3>}
        <div className="history-stage-grid">{d.stages.map((s,i)=><article key={s.name} className="history-stage" data-color={i%6}>
          <header><h3>{s.name}</h3><span>{s.acts.length}</span></header>
          <ul>{s.acts.map(([n,t],j)=><li key={j}><strong>{n}</strong>{t&&<span><Clock3 size={13}/>{t}</span>}</li>)}</ul>
        </article>)}</div>
      </div>)}
      <div className="history-bottom"><button className="primary" disabled={preloading} onClick={onPreload}>{preloading?"Preloading…":"Preload & edit lineup"} <ArrowRight size={18}/></button><button className="secondary" disabled={preloading} onClick={onBuild}>Build from scratch</button></div>
    </>}
  </section>
}
