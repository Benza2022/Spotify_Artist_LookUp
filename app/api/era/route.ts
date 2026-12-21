import {NextRequest,NextResponse} from "next/server";
import {CURRENT_YEAR,overlapsEra,validEra} from "../../era";
import type {Era,EraEvidence} from "../../era";

// Match the exact Spotify ID, not an ambiguous artist name. Career start/end,
// group inception/dissolution and death are distinct from reissue dates.
type Binding=Record<string,{value:string}|undefined>;
const year=(row:Binding,key:string)=>{const x=row[key]?.value?.match(/^\+?(\d{1,4})-/);const n=x?Number(x[1]):NaN;return Number.isInteger(n)&&n>=1&&n<=CURRENT_YEAR?n:undefined};
async function wikidata(id:string):Promise<{evidence?:EraEvidence;boundary?:Era;mbid?:string}>{
  const query=`SELECT ?item ?start ?end ?formed ?dissolved ?born ?died ?mbid WHERE {
    ?item wdt:P1902 "${id}" .
    OPTIONAL {?item wdt:P2031 ?start} OPTIONAL {?item wdt:P2032 ?end}
    OPTIONAL {?item wdt:P571 ?formed} OPTIONAL {?item wdt:P576 ?dissolved}
    OPTIONAL {?item wdt:P569 ?born} OPTIONAL {?item wdt:P570 ?died}
    OPTIONAL {?item wdt:P434 ?mbid}
  } LIMIT 60`;
  const res=await fetch("https://query.wikidata.org/sparql?format=json&query="+encodeURIComponent(query),{headers:{"Accept":"application/sparql-results+json","User-Agent":"ConcertLe/2.0 (https://spotify-artist-look-up.vercel.app/; festival era verification)"},next:{revalidate:604800},signal:AbortSignal.timeout(9000)});
  if(!res.ok)throw Error("Wikidata unavailable");
  const json=await res.json(),rows:Binding[]=json?.results?.bindings??[];
  if(!rows.length||new Set(rows.map(r=>r.item?.value)).size!==1)return {};
  const values=(key:string)=>rows.map(r=>year(r,key)).filter((x):x is number=>x!==undefined);
  const earliest=(key:string)=>values(key).length?Math.min(...values(key)):undefined;
  const latest=(key:string)=>values(key).length?Math.max(...values(key)):undefined;
  const born=earliest("born"),died=latest("died"),formed=earliest("formed"),dissolved=latest("dissolved");
  // A human's birth date alone does not indicate a performing career.
  const from=earliest("start")??formed,to=Math.min(latest("end")??dissolved??CURRENT_YEAR,died??CURRENT_YEAR);
  const boundary={from:born??formed??1,to:died??CURRENT_YEAR};
  const mbid=rows.find(r=>r.mbid?.value)?.mbid?.value;
  if(from!==undefined&&from<=to&&from>=boundary.from)return {evidence:{from,to,source:"Wikidata"},boundary,mbid};
  // For the single pre-1900 bucket, an exact Spotify-linked historical
  // artist who lived entirely before 1900 is sufficient evidence.
  if(born&&died&&died<1900)return {evidence:{from:born,to:died,source:"Wikidata",note:"Historical artist lifetime"},boundary,mbid};
  return {boundary,mbid};
}
// Queue supplementary MusicBrainz requests at <=1/s per warm instance.
// Cache successful calls for a week. Do not search by unverified name.
let nextMB=0;
async function mb(path:string){
  const now=Date.now(),at=Math.max(now,nextMB);nextMB=at+1100;
  if(at>now)await new Promise(r=>setTimeout(r,at-now));
  const response=await fetch("https://musicbrainz.org/ws/2/"+path,{headers:{"Accept":"application/json","User-Agent":"ConcertLe/2.0 (https://spotify-artist-look-up.vercel.app/)"},next:{revalidate:604800},signal:AbortSignal.timeout(6500)});
  if(response.status===404)return null;if(!response.ok)throw Error("MusicBrainz unavailable");return response.json();
}
async function musicbrainz(id:string,era:Era,knownId?:string,boundary?:Era):Promise<EraEvidence|undefined>{
  let mbid=knownId;
  if(!mbid||!/^[\da-f-]{36}$/i.test(mbid)){
    const resource=await mb("url?resource="+encodeURIComponent("https://open.spotify.com/artist/"+id)+"&inc=artist-rels&fmt=json");
    const artists=resource?.relations?.filter((r:any)=>r["target-type"]==="artist"&&r.artist?.id).map((r:any)=>r.artist.id)??[];
    if(new Set(artists).size!==1)return;
    mbid=artists[0];
  }
  if(!mbid||!/^[\da-f-]{36}$/i.test(mbid))return;
  // Check artist identity and group life span (not the birth of a soloist).
  const artist=await mb("artist/"+mbid+"?inc=genres&fmt=json");
  if(!artist)return;
  const start=Number(artist["life-span"]?.begin?.slice(0,4)),end=Number(artist["life-span"]?.end?.slice(0,4));
  if(artist.type==="Group"&&Number.isInteger(start)&&start>=1900&&start<=CURRENT_YEAR){
    const knownEnd=Number.isInteger(end)&&end>=start&&end<=CURRENT_YEAR;
    if(knownEnd||artist["life-span"]?.ended!==true){
      const e={from:start,to:knownEnd?end:CURRENT_YEAR,source:"MusicBrainz" as const};
      if(overlapsEra(e,era))return e;
    }
  }
  if((artist.type==="Person"||artist.type==="Group")&&start>era.to||artist.type==="Person"&&Number.isInteger(end)&&end<era.from)return;
  if(era.from===1&&era.to===1899&&artist.type==="Person"&&start>0&&end>=start&&end<1900)return {from:start,to:end,source:"MusicBrainz",note:"Historical artist lifetime"};
  // Original studio albums/singles/EPs released inside the chosen interval
  // provide evidence when career data is missing. Exclude compilations.
  if(era.to<1900)return;
  const q=`arid:${mbid} AND firstreleasedate:[${Math.max(1900,era.from)}-01-01 TO ${era.to}-12-31] AND (primarytype:album OR primarytype:single OR primarytype:ep) AND NOT secondarytype:compilation`;
  const releases=await mb("release-group?query="+encodeURIComponent(q)+"&limit=25&fmt=json");
  const years:number[]=(releases?.["release-groups"]??[]).map((r:any)=>Number(r["first-release-date"]?.slice(0,4))).filter((y:number)=>Number.isInteger(y)&&y>=era.from&&y<=era.to&&(!boundary||y>=boundary.from&&y<=boundary.to)&&(artist.type!=="Person"||!Number.isInteger(end)||y<=end));
  if(years.length)return {from:Math.min(...years),to:Math.max(...years),source:"MusicBrainz",note:"Dated releases"};
}
const verifiedHeaders={headers:{"Cache-Control":"public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600"}};
export async function GET(req:NextRequest){
  const id=req.nextUrl.searchParams.get("id")??"",era={from:Number(req.nextUrl.searchParams.get("from")),to:Number(req.nextUrl.searchParams.get("to"))};
  if(!/^[A-Za-z0-9]{22}$/.test(id)||!validEra(era))return NextResponse.json({error:"Invalid era request."},{status:400});
  let wd:Awaited<ReturnType<typeof wikidata>>={};
  try{wd=await wikidata(id)}catch{}
  const career=wd.evidence&&(!wd.evidence.note?.includes("lifetime")||(era.from===1&&era.to===1899))?wd.evidence:undefined;
  if(career&&overlapsEra(career,era))return NextResponse.json({eligible:true,evidence:career},verifiedHeaders);
  // An incomplete start/end statement is not definitive evidence against
  // activity in a different decade. Try the dated discography before rejecting.

  if(wd.boundary&&!overlapsEra(wd.boundary,era))return NextResponse.json({eligible:false,reason:"outside"},verifiedHeaders);
  try{const evidence=await musicbrainz(id,era,wd.mbid,wd.boundary);if(evidence)return NextResponse.json({eligible:true,evidence},verifiedHeaders)}catch{}
  // Do not cache a negative result based only on missing/partial career data.
  return NextResponse.json({eligible:false,reason:"unverified"});
}
