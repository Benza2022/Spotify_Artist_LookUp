// Locally indexed popular artists: names and broad genre/era hints are for
// discovery only. Counts are snapshots, NOT booking prices. Every booking
// still uses fresh/provider-cached verified listener, genre and era data.
import catalog from "./artist-catalog.json";
export type CatalogArtist={name:string;id?:string;listeners?:number;genres:string[];eras:number[][]};
export const CATALOG:CatalogArtist[]=catalog;
export const keyOf=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const indexed=CATALOG.map(a=>({...a,key:keyOf(a.name)}));
export function instantMatches(q:string){
  const key=keyOf(q);if(key.length<2)return [];
  return indexed.filter(a=>a.key.startsWith(key)||a.key.split(" ").some(w=>w.startsWith(key))).sort((a,b)=>Number(b.key===key)-Number(a.key===key)||Number(b.key.startsWith(key))-Number(a.key.startsWith(key))||(b.listeners??0)-(a.listeners??0)).slice(0,6);
}
