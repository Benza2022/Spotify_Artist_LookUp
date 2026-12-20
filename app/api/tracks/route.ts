import { NextRequest, NextResponse } from "next/server";
const BASE="https://apiv2.streamclout.io/api/v1";
type Track={id:string;name:string;streams:number};
function parseTracks(raw:unknown):Track[]{
  if(!Array.isArray(raw))return [];
  const found=new Map<string,Track>();
  for(const t of raw){
    if(!t||typeof t!=="object")continue;
    const id=t.track_id||t.spotify_id||t.id;
    const name=t.track_name||t.name||t.title;
    const streams=Number(t.total_streams??t.playcount??t.streams??0);
    if(typeof id==="string"&&/^[A-Za-z0-9]{22}$/.test(id)&&typeof name==="string"&&name.trim()){
      found.set(id,{id,name:name.slice(0,180),streams:Number.isFinite(streams)&&streams>=0?streams:0});
    }
  }
  return [...found.values()].sort((a,b)=>b.streams-a.streams).slice(0,50)
}
export async function GET(request:NextRequest){
  const key=process.env.STREAMCLOUT_API_KEY;
  const id=request.nextUrl.searchParams.get("id")?.trim();
  if(!key)return NextResponse.json({error:" Music data key is not configured."},{status:500});
  if(!id||!/^[A-Za-z0-9]{22}$/.test(id))return NextResponse.json({error:"Invalid artist ID."},{status:400});
  const options={headers:{Authorization:"Bearer "+key},next:{revalidate:86400},signal:AbortSignal.timeout(12000)};
  try{
    const response=await fetch(BASE+"/artists/"+id+"?include=top_tracks",options);
    const data=await response.json();
    if(!response.ok)return NextResponse.json({error:response.status===429?"Daily music data quota reached. Try again tomorrow.":"Track data unavailable for this artist."},{status:response.status});
    let tracks=parseTracks(data.top_tracks?.tracks??data.top_tracks??data.tracks??data.artist?.top_tracks??data.data?.top_tracks);
    // The artist endpoint may omit track rankings. The search response has
    // tracks too: only accept results explicitly attributed to this artist.
    if(!tracks.length&&typeof data.name==="string"){
      const search=await fetch(BASE+"/search?q="+encodeURIComponent(data.name)+"&limit=50",options);
      if(search.ok){
        const result=await search.json();
        const norm=(s:unknown)=>typeof s==="string"?s.trim().toLowerCase():"";
        const exactName=norm(data.name);
        const matched=Array.isArray(result.tracks)?result.tracks.filter((t:any)=>
          t.artist_id===id||t.primary_artist_id===id||norm(t.artist_name)===exactName||norm(t.artist)===exactName||
          (Array.isArray(t.artists)&&t.artists.some((a:any)=>a?.id===id||a?.artist_id===id||norm(a?.name??a)===exactName))):[];
        tracks=parseTracks(matched);
      }else if(search.status===429)return NextResponse.json({error:"Daily music data quota reached. Try again tomorrow."},{status:429});
    }
    return NextResponse.json({tracks});
  }catch{return NextResponse.json({error:"Could not fetch tracks. Try again later."},{status:502})}
}
