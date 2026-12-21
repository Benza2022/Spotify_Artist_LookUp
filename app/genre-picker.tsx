"use client";
import {Lock,X} from "lucide-react";
import {GENRES} from "./genres";
import type {GenreSelection} from "./genres";
export function GenrePicker({value,onChange,disabled=false}:{value?:GenreSelection;onChange:(g:GenreSelection|undefined)=>void;disabled?:boolean}){
  return <div className="genre-lock geography-lock">
    <label className="check-label"><input type="checkbox" checked={value!==undefined} disabled={disabled} onChange={e=>onChange(e.target.checked?[]:undefined)}/><span><b>Lock genre</b></span><Lock size={18}/></label>
    {value!==undefined&&<>
      {!!value.length&&<div className="geo-selected" aria-label="Selected genres">{value.map(g=><span className="geo-chip" key={g}>{g==="Electronic"?"Electronic (EDM)":g}{!disabled&&<button type="button" aria-label={"Remove "+g} onClick={()=>onChange(value.filter(x=>x!==g))}><X size={15}/></button>}</span>)}</div>}
      {!disabled&&<label className="geo-add-label"><select aria-label="Add a genre" value="" onChange={e=>{const g=e.target.value;if(GENRES.includes(g)&&!value.includes(g))onChange([...value,g])}}>
        <option value="" disabled>Add a genre</option>
        {GENRES.filter(g=>!value.includes(g)).map(g=><option key={g} value={g}>{g==="Electronic"?"Electronic (EDM)":g}</option>)}
      </select></label>}
    </>}
  </div>
}
