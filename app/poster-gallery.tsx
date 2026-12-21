"use client";
import {useEffect,useRef} from "react";
import {ArrowLeft} from "lucide-react";
import {drawFestivalPoster} from "./poster-art";
const styles=[["Pop","Pop"],["Rock / Metal","Rock"],["Electronic","Electronic"],["Hip Hop","Hip Hop"],["Country / Folk","Country"],["Soul / Jazz","R&B / Soul"],["Indie / Alternative","Indie"],["Latin / World","World"],["Classical","Classical"]];
const sample={name:"Dreamfest!",days:1,stages:[2],acts:[
  {name:"The Daybreaks",day:0,listeners:60_000_000},
  {name:"Violet Hour",day:0,listeners:25_000_000},
  {name:"Moonrise",day:0,listeners:18_000_000},
  {name:"Silver Bloom",day:0,listeners:8_000_000},
  {name:"The Echo Club",day:0,listeners:4_000_000},
  {name:"Golden Mile",day:0,listeners:2_000_000}
]};
function Preview({name,genre}:{name:string;genre:string}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{let active=true;async function render(){try{await document.fonts.load('900 60px "Nunito Variable"');await document.fonts.ready}catch{}if(active&&ref.current)drawFestivalPoster(ref.current,sample,["Saturday"],genre)}void render();return()=>{active=false}},[genre]);
  return <article className="gallery-card"><h2>{name}</h2><canvas ref={ref} width={960} height={1060} role="img" aria-label={name+" sample festival poster"}/></article>
}
export function PosterGallery({onBack}:{onBack:()=>void}){return <section className="poster-gallery">
  <button className="back" onClick={onBack}><ArrowLeft size={17}/> Back</button>
  <h1>Poster styles</h1><div className="gallery-grid">{styles.map(([name,genre])=><Preview key={genre} name={name} genre={genre}/>)}</div>
</section>}
