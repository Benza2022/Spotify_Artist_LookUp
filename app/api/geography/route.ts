import {NextRequest,NextResponse} from "next/server";
import {validGeoEvidence} from "../../geography";
import type {GeoEvidence} from "../../geography";
type Binding=Record<string,{value:string}|undefined>;
const agent="ConcertLe/2.0 (https://spotify-artist-look-up.vercel.app/; artist origin verification)";
async function wikidata(id:string):Promise<GeoEvidence|undefined>{
  const query=`SELECT DISTINCT ?item ?code WHERE {
    ?item wdt:P1902 "${id}".
    OPTIONAL {{?item wdt:P495 ?country} UNION {?item wdt:P27 ?country} ?country wdt:P297 ?code.}
  } LIMIT 60`;
  const response=await fetch("https://query.wikidata.org/sparql?format=json&query="+encodeURIComponent(query),{headers:{"Accept":"application/sparql-results+json","User-Agent":agent},next:{revalidate:604800},signal:AbortSignal.timeout(6500)});
  if(!response.ok)return;
  const data=await response.json(),rows:Binding[]=data?.results?.bindings??[];
  if(!rows.length||new Set(rows.map(r=>r.item?.value)).size!==1)return;
  const evidence={countries:[...new Set(rows.flatMap(r=>r.code?.value?[r.code.value]:[]))],source:"Wikidata" as const};
  if(validGeoEvidence(evidence))return evidence;
}
let nextMB=0;
async function mb(path:string){
  const now=Date.now(),at=Math.max(now,nextMB);nextMB=at+1100;if(at>now)await new Promise(r=>setTimeout(r,at-now));
  const response=await fetch("https://musicbrainz.org/ws/2/"+path,{headers:{"Accept":"application/json","User-Agent":agent},next:{revalidate:604800},signal:AbortSignal.timeout(5500)});
  if(!response.ok)return;return response.json();
}
async function musicbrainz(id:string):Promise<GeoEvidence|undefined>{
  const resource=await mb("url?resource="+encodeURIComponent("https://open.spotify.com/artist/"+id)+"&inc=artist-rels&fmt=json");
  const ids=[...new Set<string>(resource?.relations?.filter((r:any)=>r["target-type"]==="artist"&&typeof r.artist?.id==="string").map((r:any)=>r.artist.id)??[])];
  if(ids.length!==1||!/^[\da-f-]{36}$/i.test(ids[0]))return;
  const artist=await mb("artist/"+ids[0]+"?fmt=json");
  if(!artist)return;
  const country=artist.country,area=artist.area?.["iso-3166-1-codes"];
  const countries=Array.isArray(area)&&area.length?area:typeof country==="string"?[country]:[];
  const evidence={countries:[...new Set<string>(countries)],source:"MusicBrainz" as const};
  if(validGeoEvidence(evidence))return evidence;
}
export async function GET(req:NextRequest){
  const id=req.nextUrl.searchParams.get("id")??"";
  if(!/^[A-Za-z0-9]{22}$/.test(id))return NextResponse.json({error:"Invalid artist ID."},{status:400});
  // Race verified evidence only: a fast missing response must not mask the
  // other source. No name-based matching and no guesses from genre/market.
  const verified=(p:Promise<GeoEvidence|undefined>)=>p.then(e=>{if(!e)throw Error("Origin unknown");return e});
  try{
    const evidence=await Promise.any([verified(wikidata(id)),verified(musicbrainz(id))]);
    return NextResponse.json({evidence},{headers:{"Cache-Control":"public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600"}});
  }catch{return NextResponse.json({error:"Artist origin could not be verified."},{status:404,headers:{"Cache-Control":"no-store"}})}
}
