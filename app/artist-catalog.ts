// Artist-specific approximate career ranges guide discovery; dated activity
// anchors are original recordings, performances or contemporary chart activity.
// Catalog evidence is used only after matching the Spotify artist identity.
// Listener snapshots are never booking prices.
import catalog from "./artist-catalog.json";
import origins from "./artist-origins.json";
import seeds from "./country-discovery.json";
import {matchesGenre} from "./genres";
import type {GenreSelection} from "./genres";
import {geographyMatches,validGeoEvidence,validGeography} from "./geography";
import type {Geography,GeographySelection,GeoEvidence} from "./geography";
import type {Era,EraEvidence} from "./era";
export type CatalogArtist={name:string;id?:string;listeners?:number;genres:string[];eras:number[][];activityYears?:number[];originHint?:string[];geoEvidence?:GeoEvidence;rank?:number};
export const CATALOG:CatalogArtist[]=catalog;
export const keyOf=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
// Country rankings are a discovery index, not proof of citizenship/origin.
// Keep source references in country-discovery.json; every hinted-only artist
// must pass exact-ID MusicBrainz/Wikidata verification before booking.
const originalKeys=new Set(CATALOG.map(a=>keyOf(a.name)));
const discoveredIndex=new Map<string,CatalogArtist>();
for(const [country,entry] of Object.entries(seeds)){
  if(!validGeography(country))continue;
  entry.names.forEach((name,rank)=>{
    const key=keyOf(name);
    if(!key||originalKeys.has(key))return;
    const old=discoveredIndex.get(key);
    if(old){if(!old.originHint?.includes(country))old.originHint?.push(country);old.rank=Math.min(old.rank??rank,rank);}
    else discoveredIndex.set(key,{name,genres:[],eras:[],originHint:[country],rank});
  });
}
export const DISCOVERY_CATALOG=Array.from(discoveredIndex.values());
const indexed=CATALOG.map(a=>({...a,key:keyOf(a.name)})).concat(DISCOVERY_CATALOG.map(a=>({...a,key:keyOf(a.name)})));
export function countriesNeedingDiscovery(selection:GeographySelection|undefined,booked:Set<string>){
  if(!selection)return [];
  return selection.filter(code=>/^[A-Z]{2}$/.test(code)&&CATALOG.filter(a=>!booked.has(keyOf(a.name))&&geographyMatches(catalogOrigin(a),code)).length<5);
}
export function countryCandidateCount(code:string){
  return CATALOG.filter(a=>geographyMatches(catalogOrigin(a),code)).length+
    DISCOVERY_CATALOG.filter(a=>a.originHint?.includes(code)).length;
}
export function instantMatches(q:string){
  const key=keyOf(q);if(key.length<2)return [];
  return indexed.filter(a=>a.key.startsWith(key)||a.key.split(" ").some(w=>w.startsWith(key))).sort((a,b)=>Number(b.key===key)-Number(a.key===key)||Number(b.key.startsWith(key))-Number(a.key.startsWith(key))||(b.listeners??0)-(a.listeners??0)).slice(0,6);
}

const byName=new Map(CATALOG.map(a=>[keyOf(a.name),a]));
export function catalogArtist(name:string){return byName.get(keyOf(name))}
export function catalogOrigin(a:CatalogArtist|undefined):GeoEvidence|undefined{
  if(a&&validGeoEvidence(a.geoEvidence))return a.geoEvidence;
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
export function randomPool(opts:{era?:Era;geo?:Geography|GeographySelection;genre:string|GenreSelection;preset?:string;budget:number;booked:Set<string>;warm:(a:CatalogArtist)=>boolean;recentFailure:(a:CatalogArtist)=>boolean;rng?:()=>number;additional?:CatalogArtist[]}){
  const rng=opts.rng??Math.random;
  const population=opts.geo?[...CATALOG,...DISCOVERY_CATALOG]:CATALOG;
  const pool=new Map(population.map(a=>[keyOf(a.name),a]));
  for(const a of opts.additional??[]){
    const key=keyOf(a.name),old=pool.get(key);
    // Prefer an exact Spotify ID from a verified source over a mere name hint.
    if(!old||(!old.id&&a.id))pool.set(key,a);
  }
  return Array.from(pool.values()).filter(a=>!opts.booked.has(keyOf(a.name))).map(a=>{
    const dated=opts.era?!!datedActivity(a,opts.era):false;
    const eraFit=!opts.era||careerHint(a,opts.era);
    const genreFit=matchesGenre(a.genres,opts.genre,opts.preset);
    const fit=a.listeners===undefined?1:a.listeners<=opts.budget?2:.06;
    const popularity=a.listeners===undefined?(a.rank===undefined?1:Math.max(.6,1.8-a.rank*.10)):Math.max(.5,Math.min(5,Math.pow(a.listeners/1_000_000,.40)));
    // Strongly favor actual dated activity over merely plausible dates. For
    // sparse genres/eras, fall back to unindexed hints and live verification.
    const origin=opts.geo?catalogOrigin(a):undefined;
    const hint=a.originHint?.some(c=>geographyMatches({countries:[c],source:"ConcertLe catalog"},opts.geo));
    const geoTier=opts.geo?(geographyMatches(origin,opts.geo)?0:hint?3:origin?32:12):0;
    const tier=geoTier+(eraFit?0:a.eras.length?4:2)+(genreFit?0:a.genres.length?4:1)+(opts.recentFailure(a)?8:0)+(opts.era&&!dated?1:0)+(a.listeners!==undefined&&a.listeners>opts.budget*1.15?2:0);
    const score=-Math.log(Math.max(.000001,rng()))/(popularity*fit*(opts.warm(a)?3:a.id?2.2:1));
    return {a,tier,score,eligible:!opts.geo||geographyMatches(origin,opts.geo)||!origin&&hint};
  }).filter(x=>x.eligible).sort((x,y)=>x.tier-y.tier||x.score-y.score).map(x=>x.a);
}
