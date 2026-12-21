// The same artwork is used for the preview, download, and native image share.
// It uses only local text and vector shapes, so no third-party images or APIs
// are needed (and remote album art cannot taint the canvas).
export type PosterAct = {name:string;listeners:number;day:number;special?:boolean};
export type PosterPlan = {name:string;days:number;acts:PosterAct[];stages:number[];preset?:string};

const W=960, M=64, INNER=W-M*2;
const ink="#202b49", paper="#fff4dc", orange="#f2a778", blue="#304cb0";
const accents=["#e9b972","#c1d5c1","#e7a6c3","#a9b8e9","#efb18e","#b8d7d6","#e8d78c","#d1bde7"];
const family='"Nunito Variable", "Nunito Sans Variable", Arial, sans-serif';
type Paint=(ctx:CanvasRenderingContext2D)=>void;
const font=(size:number,weight:number)=>`${weight} ${size}px ${family}`;
const clean=(s:string)=>s.replace(/\s+/g," ").trim();

function wrap(ctx:CanvasRenderingContext2D,text:string,max:number):string[]{
  const lines:string[]=[];let line="";
  for(const word of clean(text).split(" ")){
    if(ctx.measureText(word).width>max){
      if(line){lines.push(line);line=""}
      let part="";
      for(const char of Array.from(word)){
        if(part&&ctx.measureText(part+char).width>max){lines.push(part);part=""}
        part+=char;
      }
      line=part;
    }else if(line&&ctx.measureText(line+" "+word).width>max){lines.push(line);line=word}
    else line+=(line?" ":"")+word;
  }
  if(line)lines.push(line);
  return lines.length?lines:[""];
}
export function posterFilename(name:string){
  return (clean(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g,"-").slice(0,80).replace(/[. ]+$/,"")||"festival")+"-ConcertLe.png";
}

export function drawFestivalPoster(canvas:HTMLCanvasElement,plan:PosterPlan,dayNames:string[]){
  const probe=canvas.getContext("2d");if(!probe)throw new Error("Poster canvas is unavailable.");
  const ops:Paint[]=[];
  let y=0;
  function rect(x:number,top:number,w:number,h:number,fill:string){ops.push(c=>{c.fillStyle=fill;c.fillRect(x,top,w,h)})}
  function centered(text:string,top:number,size:number,weight:number,fill:string=ink,x=W/2,highlight=false){
    probe!.font=font(size,weight);
    const width=probe!.measureText(text).width;
    if(highlight)rect(x-width/2-9,top+size*.08,width+18,size*1.22,"#ffd35b");
    ops.push(c=>{c.font=font(size,weight);c.fillStyle=fill;c.textAlign="center";c.textBaseline="top";c.fillText(text,x,top)});
  }
  function lines(text:string,size:number,weight:number,fill:string=ink,max=INNER,highlight=false){
    probe!.font=font(size,weight);
    for(const line of wrap(probe!,text,max)){centered(line,y,size,weight,fill,W/2,highlight);y+=size*1.11}
    y+=8;
  }
  // A distinct, original printed-ticket treatment, with a large type-only title.
  const title=clean(plan.name)||"My festival";
  let titleSize=96;
  while(titleSize>44){probe.font=font(titleSize,900);if(wrap(probe,title,INNER-50).length<=2)break;titleSize-=4}
  probe.font=font(titleSize,900);
  const titleLines=wrap(probe,title,INNER-50);
  const headerHeight=Math.max(245,108+titleLines.length*titleSize*1.08);
  rect(0,0,W,headerHeight,ink);
  ops.push(c=>{
    // Two offset concentric record grooves and a sun, clipped to the header.
    c.save();c.beginPath();c.rect(0,0,W,headerHeight);c.clip();
    c.lineWidth=2;c.strokeStyle="#6274a7";
    for(let r=44;r<174;r+=16){c.beginPath();c.arc(-100,headerHeight-18,r,0,Math.PI*2);c.stroke()}
    c.fillStyle=orange;c.beginPath();c.arc(W+46,18,111,0,Math.PI*2);c.fill();
    c.strokeStyle="#202b49";for(let r=26;r<102;r+=15){c.beginPath();c.arc(W+46,18,r,0,Math.PI*2);c.stroke()}
    c.restore();
  });
  // Keep the complete title clear of the corner decoration.
  y=31;
  for(const line of titleLines){centered(line,y,titleSize,900,paper);y+=titleSize*1.08}
  const stageCount=Math.max(1,...plan.stages);
  centered(`${plan.days} ${plan.days===1?"DAY":"DAYS"}   •   ${plan.acts.length} ${plan.acts.length===1?"ARTIST":"ARTISTS"}   •   ${stageCount} ${stageCount===1?"STAGE":"STAGES"} MAX/DAY`,headerHeight-47,23,800,paper);
  rect(0,headerHeight,W,12,orange);
  y=headerHeight+37;
  const total=plan.acts.length;
  // Dense bills retain every artist, never clipping or truncating a name.
  const dense=total>90;
  const small=dense?24:32;
  for(let day=0;day<plan.days;day++){
    const acts=plan.acts.filter(a=>a.day===day).sort((a,b)=>b.listeners-a.listeners||a.name.localeCompare(b.name));
    const band=accents[day%accents.length];
    const dayTitle=clean(dayNames[day]||"Day "+(day+1));
    rect(M,y,INNER,53,band);
    centered(dayTitle.toUpperCase(),y+8,30,900,ink);
    y+=68;
    if(!acts.length){centered("No acts booked",y,27,700,"#59617a");y+=49}
    else{
      // Headliner / second tier / supporting artists use measured rows.
      // The gold guest treatment carries over from the schedule.
      const count=acts.length;
      const headSize=count===1?66:count<=5?56:49;
      lines(acts[0].name,headSize,900,ink,INNER-26,!!acts[0].special);
      if(count>1){
        // Pack complete names with bullets, then wrap extremely long names
        // independently. No bullet is ever treated as part of an artist name.
        function tier(list:PosterAct[],size:number,weight:number){
          probe!.font=font(size,weight);
          const sep="  •  ",sepWidth=probe!.measureText(sep).width;
          let row:PosterAct[]=[],rowWidth=0;
          function flush(){
            if(!row.length)return;
            let left=(W-rowWidth)/2;
            for(let i=0;i<row.length;i++){
              const a=row[i],name=clean(a.name),w=probe!.measureText(name).width;
              centered(name,y,size,weight,ink,left+w/2,!!a.special);left+=w;
              if(i<row.length-1){centered(sep,y,size,weight,"#bd654c",left+sepWidth/2);left+=sepWidth}
            }
            y+=size*1.3;row=[];rowWidth=0;
          }
          for(const a of list){
            const w=probe!.measureText(clean(a.name)).width;
            if(w>INNER-24){flush();lines(a.name,size,weight,ink,INNER-24,!!a.special);probe!.font=font(size,weight);continue}
            if(row.length&&rowWidth+sepWidth+w>INNER-24)flush();
            rowWidth+=w+(row.length?sepWidth:0);row.push(a);
          }
          flush();
        }
        tier(acts.slice(1,Math.min(count,4)),dense?33:39,850);
        if(count>4){y+=3;tier(acts.slice(4),small,750)}
      }
    }
    y+=26;
  }
  // Use a portrait aspect ratio even for very small lineups; long bills grow.
  const H=Math.ceil(Math.max(1040,y+112));
  const spare=H-105-y;
  if(spare>130){
    const radius=Math.min(150,spare/2-12),cx=W/2,cy=y+spare/2;
    ops.push(c=>{
      c.save();
      c.beginPath();c.arc(cx,cy,radius,0,Math.PI*2);c.clip();
      c.fillStyle=orange;c.fillRect(cx-radius,cy-radius,radius*2,radius*2);
      for(let i=0;i<8;i++){c.fillStyle=i%2===0?blue:ink;c.fillRect(cx-radius,cy+i*radius/8,radius*2,radius/11)}
      c.restore();
      c.strokeStyle=ink;c.lineWidth=3;
      for(let ring=1;ring<=4;ring++){c.beginPath();c.arc(cx,cy,radius+ring*7,Math.PI*1.02,Math.PI*1.98);c.stroke()}
      c.strokeStyle=blue;c.lineWidth=3;
      const lineY=cy+radius*.38;
      for(let i=0;i<3;i++){const step=i*11;c.beginPath();c.moveTo(M+29,lineY+step);c.lineTo(cx-radius-22,lineY+step);c.moveTo(cx+radius+22,lineY+step);c.lineTo(W-M-29,lineY+step);c.stroke()}
    });
  }
  rect(0,H-85,W,85,ink);
  centered("ConcertLe",H-68,37,900,paper);
  centered("BUILD YOUR OWN MUSIC FESTIVAL",H-23,13,800,orange);
  // Accents and inset border frame the entire design. All sizes are derived
  // from measured content; cap dimensions/area for mobile canvas limits.
  const scale=Math.min(2,4096/H,4096/W,Math.sqrt(14_000_000/(W*H)));
  canvas.width=Math.max(1,Math.floor(W*scale));
  canvas.height=Math.max(1,Math.floor(H*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Poster canvas is unavailable.");
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
  for(const op of ops)op(ctx);
  ctx.strokeStyle=blue;ctx.lineWidth=3;ctx.strokeRect(14,headerHeight+23,W-28,H-headerHeight-117);
  // Four corner accents for the inset frame.
  ctx.fillStyle=blue;for(const x of [12,W-21])for(const top of [headerHeight+21,H-98])ctx.fillRect(x,top,9,9);
  return {width:canvas.width,height:canvas.height};
}
