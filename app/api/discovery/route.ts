import {NextRequest,NextResponse} from "next/server";
import {validGeography} from "../../geography";
import type {CatalogArtist} from "../../artist-catalog";
type Binding=Record<string,{value:string}|undefined>;

// Query the public knowledge base by ISO code and Spotify artist identifier.
// Prefer the more widely documented musicians. No listener costs, fabricated
// genres or career dates are assigned here.
export async function GET(req:NextRequest){
  const country=req.nextUrl.searchParams.get("country")??"";
  if(!/^[A-Z]{2}$/.test(country)||!validGeography(country))return NextResponse.json({error:"Invalid country."},{status:400});
  const query=`SELECT ?item ?id ?itemLabel ?genreLabel ?links WHERE {
    { SELECT DISTINCT ?item ?id ?links WHERE {
      ?country wdt:P297 "${country}".
      { ?item wdt:P27 ?country } UNION { ?item wdt:P495 ?country }
      ?item wdt:P1902 ?id; wikibase:sitelinks ?links.
    } ORDER BY DESC(?links) LIMIT 36 }
    OPTIONAL { ?item wdt:P136 ?genre. }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". }
  } ORDER BY DESC(?links)`;
  try{
    const response=await fetch("https://query.wikidata.org/sparql?format=json&query="+encodeURIComponent(query),{headers:{"Accept":"application/sparql-results+json","User-Agent":"ConcertLe/2.0 (https://spotify-artist-look-up.vercel.app/; geography-aware artist discovery)"},next:{revalidate:604800},signal:AbortSignal.timeout(8500)});
    if(!response.ok)throw Error("Discovery unavailable");
    const json=await response.json(),rows:Binding[]=json?.results?.bindings??[];
    const records=new Map<string,{artist:CatalogArtist;item:string}>();
    const ambiguous=new Set<string>();
    for(const row of rows){
      const id=row.id?.value,name=row.itemLabel?.value,item=row.item?.value,genre=row.genreLabel?.value;
      if(!id||!/^[A-Za-z0-9]{22}$/.test(id)||!name||name.length>100||/^Q\d+$/.test(name)||!item)continue;
      const known=records.get(id);
      if(known){if(known.item!==item)ambiguous.add(id);else if(genre&&!/^Q\d+$/.test(genre)&&!known.artist.genres.includes(genre)&&known.artist.genres.length<10)known.artist.genres.push(genre);continue}
      records.set(id,{item,artist:{id,name,genres:genre&&!/^Q\d+$/.test(genre)?[genre]:[],eras:[],geoEvidence:{countries:[country],source:"Wikidata"},rank:records.size}});
    }
    const artists=Array.from(records.entries()).filter(([id])=>!ambiguous.has(id)).map(([,v])=>v.artist);
    return NextResponse.json({artists},{headers:{"Cache-Control":"public, max-age=1800, s-maxage=86400, stale-while-revalidate=3600"}});
  }catch{return NextResponse.json({error:"Country discovery temporarily unavailable."},{status:503,headers:{"Cache-Control":"no-store"}})}
}
