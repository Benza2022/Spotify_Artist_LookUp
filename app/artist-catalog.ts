// Artist-specific approximate career ranges guide discovery; dated activity
// anchors are original recordings, performances or contemporary chart activity.
// Catalog evidence is used only after matching the Spotify artist identity.
// Listener snapshots are never booking prices.
import catalog from "./artist-catalog.json";
import origins from "./artist-origins.json";
import {geographyMatches} from "./geography";
import type {Geography,GeographySelection,GeoEvidence} from "./geography";
import type {Era,EraEvidence} from "./era";
export type CatalogArtist={name:string;id?:string;listeners?:number;genres:string[];eras:number[][];activityYears?:number[]};
export const CATALOG:CatalogArtist[]=catalog;
export const keyOf=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const indexed=CATALOG.map(a=>({...a,key:keyOf(a.name)}));
export function instantMatches(q:string){
  const key=keyOf(q);if(key.length<2)return [];
  return indexed.filter(a=>a.key.startsWith(key)||a.key.split(" ").some(w=>w.startsWith(key))).sort((a,b)=>Number(b.key===key)-Number(a.key===key)||Number(b.key.startsWith(key))-Number(a.key.startsWith(key))||(b.listeners??0)-(a.listeners??0)).slice(0,6);
}

const byName=new Map(CATALOG.map(a=>[keyOf(a.name),a]));
export function catalogArtist(name:string){return byName.get(keyOf(name))}
export function catalogOrigin(a:CatalogArtist|undefined):GeoEvidence|undefined{
  const countries=a?(origins as Record<string,string[]>)[a.name]:undefined;
  return countries?.length?{countries,source:"ConcertLe catalog"}:undefined;
}
export function datedActivity(a:CatalogArtist|undefined,era:Era):EraEvidence|undefined{
  const year=a?.activityYears?.find(y=>y>=era.from&&y<=era.to);
  return year===undefined?undefined:{from:year,to:year,source:"ConcertLe catalog",note:"Curated original music activity"};
}
export function careerHint(a:CatalogArtist,era:Era){return !!datedActivity(a,era)||a.eras.some(([from,to])=>from<=era.to&&to>=era.from)}
// Bias Random toward dated matches, credible career hints and affordable
// snapshots, without excluding artists on stale prices or incomplete hints.
export function randomPool(opts:{era?:Era;geo?:Geography|GeographySelection;genre:string;preset?:string;budget:number;booked:Set<string>;warm:(a:CatalogArtist)=>boolean;recentFailure:(a:CatalogArtist)=>boolean;rng?:()=>number}){
  const rng=opts.rng??Math.random;
  return CATALOG.filter(a=>!opts.booked.has(keyOf(a.name))).map(a=>{
    const dated=opts.era?!!datedActivity(a,opts.era):false;
    const eraFit=!opts.era||careerHint(a,opts.era);
    const genreFit=!opts.genre||a.genres.includes(opts.genre)||(opts.preset==="monsters-of-rock"&&a.genres.includes("Metal"));
    const fit=a.listeners===undefined?1:a.listeners<=opts.budget?2:.06;
    const popularity=a.listeners===undefined?1:Math.max(.5,Math.min(5,Math.pow(a.listeners/1_000_000,.40)));
    // Strongly favor actual dated activity over merely plausible dates. For
    // sparse genres/eras, fall back to unindexed hints and live verification.
    const origin=opts.geo?catalogOrigin(a):undefined;
    const geoTier=opts.geo?(geographyMatches(origin,opts.geo)?0:origin?32:6):0;
    const tier=geoTier+(eraFit?0:4)+(genreFit?0:2)+(opts.recentFailure(a)?8:0)+(opts.era&&!dated?1:0)+(a.listeners!==undefined&&a.listeners>opts.budget*1.15?2:0);
    const score=-Math.log(Math.max(.000001,rng()))/(popularity*fit*(opts.warm(a)?3:a.id?2.2:1));
    return {a,tier,score};
  }).filter(x=>!opts.geo||!catalogOrigin(x.a)||geographyMatches(catalogOrigin(x.a),opts.geo)).sort((x,y)=>x.tier-y.tier||x.score-y.score).map(x=>x.a);
}
