"use client";
import {Globe,X} from "lucide-react";
import {COUNTRIES,REGIONS,geographyLabel,validGeography} from "./geography";
import type {GeographySelection} from "./geography";

export function GeographyPicker({value,onChange,disabled=false}:{value?:GeographySelection;onChange:(g:GeographySelection|undefined)=>void;disabled?:boolean}){
  return <div className="genre-lock geography-lock">
    <label className="check-label"><input type="checkbox" checked={value!==undefined} disabled={disabled} onChange={e=>onChange(e.target.checked?[]:undefined)}/><span><b>Lock geography</b></span><Globe size={18}/></label>
    {value!==undefined&&<>
      {!!value.length&&<div className="geo-selected" aria-label="Selected countries and regions">{value.map(g=><span className="geo-chip" key={g}>{geographyLabel(g)}{!disabled&&<button type="button" aria-label={"Remove "+geographyLabel(g)} onClick={()=>onChange(value.filter(x=>x!==g))}><X size={15}/></button>}</span>)}</div>}
      {!disabled&&<label className="geo-add-label"><select aria-label="Add a country or region" value="" onChange={e=>{const g=e.target.value;if(validGeography(g)&&!value.includes(g))onChange([...value,g])}}>
        <option value="" disabled>Add a country or region</option>
        <optgroup label="Regions">{Object.entries(REGIONS).filter(([code])=>!value.includes(code)).map(([code,r])=><option key={code} value={code}>{r.label}</option>)}</optgroup>
        <optgroup label="Countries & territories">{COUNTRIES.filter(c=>!value.includes(c.code)).map(c=><option key={c.code} value={c.code}>{c.label}</option>)}</optgroup>
      </select></label>}
    </>}
  </div>
}
