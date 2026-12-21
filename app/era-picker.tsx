"use client";
import {useEffect,useRef,useState} from "react";
import {CalendarDays} from "lucide-react";
import {bucketOf,CURRENT_YEAR,DECADES,eraLabel,validEra} from "./era";
import type {Era} from "./era";

export function EraPicker({value,onChange,disabled=false}:{value?:Era;onChange:(e:Era|undefined)=>void;disabled?:boolean}){
  const [start,setStart]=useState(value&&value.from!==1?String(value.from):"");
  const [end,setEnd]=useState(value?String(value.to):"");
  useEffect(()=>{setStart(value&&value.from!==1?String(value.from):"");setEnd(value?String(value.to):"")},[value?.from,value?.to]);
  const scrollRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(value&&scrollRef.current){const el=scrollRef.current;const picked=el.querySelector(".era-selected") as HTMLElement|null;if(picked&&el.scrollWidth>el.clientWidth)el.scrollLeft=Math.max(0,picked.offsetLeft-el.offsetLeft-el.clientWidth/2)}},[!!value]);
  const first=value?bucketOf(value.from):0,last=value?bucketOf(value.to):DECADES.length-1;
  function changeFirst(i:number){if(value)onChange({from:DECADES[Math.min(i,last)].from,to:value.to})}
  function changeLast(i:number){if(value)onChange({from:value.from,to:DECADES[Math.min(DECADES.length-1,Math.max(i,first))].to})}
  function commit(which:"from"|"to"){
    if(!value)return;
    const raw=which==="from"?start:end;
    const year=which==="from"&&!raw.trim()?1:Number(raw);
    if((which==="to"&&!raw.trim())||!Number.isInteger(year)||year<1||year>CURRENT_YEAR){setStart(value.from===1?"":String(value.from));setEnd(String(value.to));return}
    const next=which==="from"?{from:year,to:Math.max(year,value.to)}:{from:Math.min(year,value.from),to:year};
    if(validEra(next))onChange(next);
  }
  return <div className="era-lock">
    <label className="check-label"><input type="checkbox" checked={!!value} disabled={disabled} onChange={e=>onChange(e.target.checked?{from:1970,to:1979}:undefined)}/><span><b>Lock era</b></span><CalendarDays size={18}/></label>
    {value&&<div className="era-content">
      <div className="era-current">{eraLabel(value)}</div>
      <div className="era-scroll" ref={scrollRef}>
        <div className="era-inner" style={{"--ticks":DECADES.length} as React.CSSProperties}>
          <div className="era-decade-buttons" aria-label="Choose decade">{DECADES.map((d,i)=><button type="button" key={d.from} disabled={disabled} className={i>=first&&i<=last?"era-selected":""} aria-pressed={value.from<=d.to&&value.to>=d.from} onClick={()=>onChange({...d})}>{i===0? "Pre-1900":d.from+"s"}</button>)}</div>
          <div className="era-track" style={{"--from":first/DECADES.length*100+"%","--to":(last+1)/DECADES.length*100+"%"} as React.CSSProperties}>
            <div className="era-fill"/>
            <input type="range" aria-label="Era start decade" min={0} max={DECADES.length} value={first} disabled={disabled} onChange={e=>changeFirst(+e.target.value)} className="era-range era-start"/>
            <input type="range" aria-label="Era end decade" min={0} max={DECADES.length} value={last+1} disabled={disabled} onChange={e=>changeLast(+e.target.value-1)} className="era-range era-end"/>
          </div>
        </div>
      </div>
      <div className="era-years"><label>From<input aria-label="First year" placeholder="No lower limit" inputMode="numeric" value={start} disabled={disabled} onChange={e=>setStart(e.target.value.replace(/[^0-9]/g,"").slice(0,4))} onBlur={()=>commit("from")} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur()}}}/></label><span>–</span><label>To<input aria-label="Last year" inputMode="numeric" value={end} disabled={disabled} onChange={e=>setEnd(e.target.value.replace(/[^0-9]/g,"").slice(0,4))} onBlur={()=>commit("to")} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur()}}}/></label></div>
    </div>}
  </div>
}
