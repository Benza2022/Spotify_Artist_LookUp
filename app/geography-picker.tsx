"use client";
import {Globe} from "lucide-react";
import {COUNTRIES,REGIONS} from "./geography";
import type {Geography} from "./geography";

export function GeographyPicker({value,onChange,disabled=false}:{value?:Geography;onChange:(g:Geography|undefined)=>void;disabled?:boolean}){
  return <div className="genre-lock">
    <label className="check-label"><input type="checkbox" checked={!!value} disabled={disabled} onChange={e=>onChange(e.target.checked?"GB":undefined)}/><span><b>Lock geography</b></span><Globe size={18}/></label>
    {value&&<label>Artist origin<select value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}>
      <optgroup label="Regions">{Object.entries(REGIONS).map(([code,r])=><option key={code} value={code}>{r.label}</option>)}</optgroup>
      <optgroup label="Countries & territories">{COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.label}</option>)}</optgroup>
    </select></label>}
  </div>
}
