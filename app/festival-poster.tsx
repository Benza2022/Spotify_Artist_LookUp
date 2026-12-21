"use client";
import {useEffect,useState} from "react";
import {Download, Share2, Image as ImageIcon} from "lucide-react";
import {drawFestivalPoster,posterFilename} from "./poster-art";
import type {PosterPlan} from "./poster-art";

export function FestivalPoster({plan,dayNames,link,children}:{plan:PosterPlan;dayNames:string[];link:string;children:React.ReactNode}){
  const [image,setImage]=useState<{url:string;file:File}|null>(null);
  const [message,setMessage]=useState("");
  const [failed,setFailed]=useState(false);
  const dayKey=JSON.stringify(dayNames);
  useEffect(()=>{
    let active=true,url="";
    setImage(null);setFailed(false);setMessage("");
    async function render(){
      try{
        // Wait for the site's self-hosted font so preview and export match.
        try{await document.fonts.load('900 60px "Nunito Variable"');await document.fonts.ready}catch{}
        if(!active)return;
        const canvas=document.createElement("canvas");
        drawFestivalPoster(canvas,plan,JSON.parse(dayKey));
        const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Image export unavailable")),"image/png"));
        if(!active)return;
        url=URL.createObjectURL(blob);
        setImage({url,file:new File([blob],posterFilename(plan.name),{type:"image/png"})});
      }catch{if(active){setFailed(true);setMessage("Unable to generate the poster on this device. Your full lineup is still available below.")}}
    }
    void render();
    return()=>{active=false;if(url)URL.revokeObjectURL(url)};
  },[plan,dayKey]);
  function download(){
    if(!image)return;
    const a=document.createElement("a");a.href=image.url;a.download=image.file.name;document.body.appendChild(a);a.click();a.remove();
  }
  async function share(){
    if(!image)return;
    // Generate the file in advance to preserve the click's user activation,
    // including Safari/iOS. Only share the snapshot link, never local data.
    const withLink:ShareData={files:[image.file],title:plan.name,text:"Here's my "+plan.name+" lineup on ConcertLe!",...(link?{url:link}:{})};
    try{
      if(navigator.share&&navigator.canShare?.(withLink)){await navigator.share(withLink);return}
      if(navigator.share&&navigator.canShare?.({files:[image.file]})){await navigator.share({files:[image.file]});return}
      download();setMessage("Poster downloaded. Attach the PNG to a message, or share the concert link below.");
    }catch(e){
      if(!(e instanceof Error&&e.name==="AbortError"))setMessage("Image sharing isn't available here. Download the PNG or share the concert link instead.");
    }
  }
  return <section className="festival-poster-hero" aria-label="Festival poster">
    <div className="festival-poster-preview">
      {image?<img className="festival-poster-image" src={image.url} alt={plan.name+" — festival poster, "+plan.acts.length+" artists over "+plan.days+" "+(plan.days===1?"day":"days")+". Full accessible schedule below."}/>:<div className="festival-poster-placeholder" role="status"><ImageIcon size={34}/>{failed?"Poster unavailable":"Creating your poster…"}</div>}
    </div>
    <div className="festival-poster-sidebar">
      <div className="poster-export">
        <div className="eyebrow">YOUR FESTIVAL POSTER</div>
        <h1>{plan.name}</h1>
        <div className="poster-export-buttons">
          <button className="primary" disabled={!image} onClick={download}><Download size={19}/> Download poster</button>
          <button className="secondary" disabled={!image} onClick={share}><Share2 size={18}/> Share poster</button>
        </div>
        {message&&<p className="notice" role="status">{message}</p>}
      </div>
      {children}
    </div>
  </section>;
}
