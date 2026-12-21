// The preview, download and native share all use the same original canvas art.
export type PosterAct = {name:string;listeners:number;day:number;special?:boolean};
export type PosterPlan = {name:string;days:number;acts:PosterAct[];stages:number[];preset?:string};
const W=960, M=64, INNER=W-M*2;
const sans='"Nunito Variable", "Nunito Sans Variable", Arial, sans-serif';
const serif='Georgia, "Times New Roman", serif';
type Motif="pop"|"rock"|"electronic"|"hiphop"|"country"|"soul"|"indie"|"world"|"classical";
type Theme={motif:Motif;paper:string;ink:string;header:string;headline:string;accent:string;secondary:string;bands:string[];bandInk:string;titleFont:string;titleWeight:number;dayStyle:"solid"|"outline"|"rule";separator:string};
const THEMES:Record<Motif,Theme>={
 pop:{motif:"pop",paper:"#fff5c9",ink:"#192247",header:"#1644ca",headline:"#fff",accent:"#ffd22e",secondary:"#ef3338",bands:["#ffce36","#ff6862","#76b5ff","#7cdd82"],bandInk:"#101010",titleFont:'"Monoton", '+sans,titleWeight:400,dayStyle:"solid",separator:"#d33439"},
 rock:{motif:"rock",paper:"#191715",ink:"#fff5ed",header:"#c02126",headline:"#fff",accent:"#f13a35",secondary:"#1c1c1c",bands:["#a91820","#71313a","#91262a"],bandInk:"#fff",titleFont:'"Bebas Neue", '+sans,titleWeight:400,dayStyle:"solid",separator:"#ef403c"},
 electronic:{motif:"electronic",paper:"#08162a",ink:"#f1f4ff",header:"#132442",headline:"#fff",accent:"#4ee8fc",secondary:"#a078ff",bands:["#46e3f5","#b3a0ff","#71f7be"],bandInk:"#0e1231",titleFont:'"Orbitron", '+sans,titleWeight:700,dayStyle:"outline",separator:"#65e7fb"},
 hiphop:{motif:"hiphop",paper:"#f5da86",ink:"#131313",header:"#111111",headline:"#fff5df",accent:"#ffbc16",secondary:"#f06226",bands:["#ffbc16","#f08039","#d4d1c6"],bandInk:"#111111",titleFont:'"Archivo Black", '+sans,titleWeight:400,dayStyle:"solid",separator:"#8d2c17"},
 country:{motif:"country",paper:"#fff2d4",ink:"#442617",header:"#8d3a1e",headline:"#fff0cd",accent:"#f2b348",secondary:"#214935",bands:["#e5ad62","#eed09a","#bad0a4"],bandInk:"#402617",titleFont:'"Rye", '+serif,titleWeight:400,dayStyle:"rule",separator:"#934820"},
 soul:{motif:"soul",paper:"#f9ebd7",ink:"#331c37",header:"#482046",headline:"#fff1d6",accent:"#efb651",secondary:"#d86855",bands:["#e8b957","#dc9b9e","#cdb6ea"],bandInk:"#331c37",titleFont:'"Playfair Display", '+serif,titleWeight:700,dayStyle:"rule",separator:"#824465"},
 indie:{motif:"indie",paper:"#f5efd9",ink:"#1a3026",header:"#236449",headline:"#fff6e3",accent:"#f9b745",secondary:"#e3683a",bands:["#9dd7aa","#f1b75e","#9dbbff","#f2ab9b"],bandInk:"#182d22",titleFont:'"Fraunces", '+serif,titleWeight:700,dayStyle:"outline",separator:"#276951"},
 world:{motif:"world",paper:"#fff3c3",ink:"#183a25",header:"#187140",headline:"#fff8d4",accent:"#f9cb26",secondary:"#e44632",bands:["#efb944","#8bd06b","#ff866a","#80bcf5"],bandInk:"#182b16",titleFont:'"Oswald", '+sans,titleWeight:700,dayStyle:"solid",separator:"#d3432a"},
 classical:{motif:"classical",paper:"#fff8eb",ink:"#3a2331",header:"#592143",headline:"#fff9eb",accent:"#c7a75b",secondary:"#bda7c0",bands:["#d5bc86","#dfcbdc","#d8ded1"],bandInk:"#391d31",titleFont:'"Cinzel", '+serif,titleWeight:700,dayStyle:"rule",separator:"#865e54"},
};
export function posterTheme(genre:string):Theme{
  const map:Record<string,Motif>={Pop:"pop",Rock:"rock",Metal:"rock",Punk:"rock","Hip Hop":"hiphop",Electronic:"electronic",Country:"country",Folk:"country","R&B / Soul":"soul",Jazz:"soul",Blues:"soul",Indie:"indie",Alternative:"indie",Latin:"world",Reggae:"world",World:"world",Classical:"classical"};
  return THEMES[map[genre]||"pop"];
}
type Paint=(ctx:CanvasRenderingContext2D)=>void;
const font=(size:number,weight:number,family=sans)=>`${weight} ${size}px ${family}`;
const clean=(s:string)=>s.replace(/\s+/g," ").trim();
function wrap(ctx:CanvasRenderingContext2D,text:string,max:number):string[]{
  const lines:string[]=[];let line="";
  for(const word of clean(text).split(" ")){
    if(ctx.measureText(word).width>max){
      if(line){lines.push(line);line=""}
      let part="";
      for(const char of Array.from(word)){if(part&&ctx.measureText(part+char).width>max){lines.push(part);part=""}part+=char;}
      if(part)line=part;
    }else if(line&&ctx.measureText(line+" "+word).width>max){lines.push(line);line=word}
    else line+=(line?" ":"")+word;
  }
  if(line)lines.push(line);
  return lines.length?lines:[""];
}
export function posterFilename(name:string){
  return (clean(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g,"-").slice(0,80).replace(/[. ]+$/,"")||"festival")+"-ConcertLe.png";
}
function circle(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function polygon(c:CanvasRenderingContext2D,pts:[number,number][],fill:string){c.fillStyle=fill;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()}
function headerMotif(c:CanvasRenderingContext2D,t:Theme,h:number){
  c.save();c.beginPath();c.rect(0,0,W,h);c.clip();
  // Each genre has distinct graphic geometry; motifs stay at the margins
  // behind the title rather than obscuring artist names.
  switch(t.motif){
    case "rock":
      polygon(c,[[0,0],[116,0],[51,87],[103,87],[0,205]],t.secondary);
      polygon(c,[[W,0],[W-105,0],[W-48,74],[W-113,74],[W,h*.77]],t.accent);
      for(let i=0;i<9;i++)polygon(c,[[i*120,h-16],[i*120+61,h-16],[i*120+42,h],[i*120-22,h]],t.secondary);
      c.strokeStyle="#fff5ed88";c.lineWidth=2;for(let x=8;x<115;x+=10){c.beginPath();c.moveTo(x,0);c.lineTo(0,x);c.stroke()}
      star(c,52,h-48,29,"#fff5ed",8,.27);
      break;
    case "electronic":
      c.strokeStyle=t.accent;c.lineWidth=2;
      for(let r=24;r<175;r+=18){c.beginPath();c.arc(10,h-35,r,0,Math.PI*2);c.stroke()}
      c.strokeStyle=t.secondary;for(let r=25;r<185;r+=20){c.beginPath();c.arc(W-8,10,r,0,Math.PI*2);c.stroke()}
      for(let i=0;i<7;i++){c.fillStyle=i%2?t.accent:t.secondary;c.fillRect(W-120+i*18,h-16,8,16)}
      c.strokeStyle="#4ee8fc24";c.lineWidth=1;for(let x=0;x<W;x+=40){c.beginPath();c.moveTo(x,0);c.lineTo(x+h*.43,h);c.stroke()}
      for(let y=0;y<h;y+=31){c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke()}
      break;
    case "hiphop":
      for(let i=0;i<5;i++) {c.fillStyle=i%2?t.secondary:t.accent;c.fillRect(0,i*23,40+i*12,12);c.fillRect(W-44-i*13,h-17-i*23,44+i*13,12)}
      c.strokeStyle=t.accent;c.lineWidth=4;c.strokeRect(17,17,W-34,h-34);
      circle(c,48,h-44,28,t.accent);circle(c,48,h-44,19,t.header);circle(c,48,h-44,5,t.secondary);
      for(let i=0;i<4;i++)c.fillRect(W-100+i*17,15,8,40-(i%2)*14);
      break;
    case "country":
      circle(c,W+25,25,103,t.accent);
      polygon(c,[[W-133,h],[W-37,h-85],[W,h-58],[W,h]],t.secondary);
      polygon(c,[[0,h],[0,h-68],[38,h-92],[107,h]],t.secondary);
      c.strokeStyle=t.accent;c.lineWidth=2;c.strokeRect(15,15,W-30,h-30);
      for(const x of [42,W-42])star(c,x,39,17,t.accent);
      c.strokeStyle=t.accent;c.lineWidth=1;c.strokeRect(23,23,W-46,h-46);
      break;
    case "soul":
      circle(c,W+32,18,129,t.accent);
      c.strokeStyle=t.header;c.lineWidth=2;for(let r=34;r<120;r+=12){c.beginPath();c.arc(W+32,18,r,0,Math.PI*2);c.stroke()}
      c.strokeStyle=t.secondary;c.lineWidth=7;
      for(let i=0;i<4;i++){c.beginPath();c.arc(-62,h-28,90+i*17,-1.4,1);c.stroke()}
      break;
    case "indie":
      circle(c,0,-5,94,t.accent);circle(c,53,9,37,t.secondary);circle(c,W+10,h-5,92,t.secondary);circle(c,W-15,h-14,32,t.accent);
      c.strokeStyle=t.accent;c.lineWidth=3;
      for(let i=0;i<4;i++){c.beginPath();c.moveTo(W-32-i*15,16);c.quadraticCurveTo(W-91-i*12,30,W-12-i*9,69);c.stroke()}
      flower(c,43,h-33,34,t);flower(c,W-38,40,29,t);
      break;
    case "world":
      circle(c,W+14,0,115,t.accent);
      for(let i=0;i<7;i++){const a=i*Math.PI/7;polygon(c,[[W+10,0],[W+10-158*Math.cos(a),158*Math.sin(a)],[W+10-184*Math.cos(a+.11),184*Math.sin(a+.11)]],t.accent)}
      for(let i=0;i<4;i++)polygon(c,[[0,h-50-i*27],[104,h-50-i*27],[0,h-24-i*27]],i%2?t.secondary:t.accent);
      for(let i=0;i<5;i++)for(const x of [24,W-24])polygon(c,[[x,15+i*37],[x+13,31+i*37],[x,47+i*37],[x-13,31+i*37]],i%2?t.accent:t.secondary);
      break;
    case "classical":
      c.strokeStyle=t.accent;c.lineWidth=2;c.strokeRect(18,18,W-36,h-36);c.strokeRect(27,27,W-54,h-54);
      for(const x of [39,W-39])for(const y of [39,h-39])polygon(c,[[x-15,y],[x,y-15],[x+15,y],[x,y+15]],t.accent);
      for(const x of [47,W-47]){c.strokeStyle=t.accent;c.lineWidth=2;c.beginPath();c.moveTo(x,56);c.bezierCurveTo(x+38,83,x-32,105,x,135);c.bezierCurveTo(x+38,165,x-32,188,x,h-56);c.stroke()}
      break;
    default:
      circle(c,W+24,4,113,t.accent);circle(c,0,h,96,t.secondary);
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)circle(c,22+i*20,20+j*20,4,t.accent);
      star(c,48,63,38,t.accent,7,.44);star(c,W-51,h-35,27,t.secondary,5,.45);
      break;
  }
  c.restore();
}
function star(c:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string,points=5,inner=.43){
  const coords:[number,number][]=[];for(let i=0;i<points*2;i++){const a=-Math.PI/2+i*Math.PI/points,d=i%2?r*inner:r;coords.push([x+Math.cos(a)*d,y+Math.sin(a)*d])}polygon(c,coords,fill);
}
function flower(c:CanvasRenderingContext2D,x:number,y:number,r:number,t:Theme){
  for(let i=0;i<6;i++){const a=i*Math.PI/3;circle(c,x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.58,r*.45,i%2?t.secondary:t.accent)}
  circle(c,x,y,r*.3,t.header)
}
function posterFrame(c:CanvasRenderingContext2D,t:Theme,H:number,top:number){
  const bottom=H-86;c.save();c.beginPath();c.rect(0,top,W,bottom-top);c.clip();
  for(const x of [22,W-22]){
    switch(t.motif){
      case "rock":
        c.strokeStyle=t.accent;c.lineWidth=3;
        for(let y=top+10;y<bottom;y+=32){c.beginPath();c.moveTo(x-11,y);c.lineTo(x+11,y+22);c.moveTo(x+11,y);c.lineTo(x-11,y+22);c.stroke()}
        break;
      case "electronic":
        c.strokeStyle=t.accent;c.lineWidth=1.5;
        for(let y=top+8;y<bottom;y+=44){c.beginPath();c.moveTo(x-10,y);c.lineTo(x+9,y+12);c.lineTo(x+9,y+33);c.stroke();circle(c,x+9,y+34,2.7,t.secondary)}
        break;
      case "hiphop":
        for(let y=top+4;y<bottom;y+=24){c.fillStyle=(Math.floor(y/24)%2?t.ink:t.secondary);c.fillRect(x-11,y,22,12)}
        break;
      case "country":
        c.strokeStyle=t.separator;c.lineWidth=2;c.beginPath();c.moveTo(x,top);c.lineTo(x,bottom);c.stroke();
        for(let y=top+22;y<bottom;y+=72)star(c,x,y,12,t.separator);
        break;
      case "soul":
        c.strokeStyle=t.separator;c.lineWidth=1.5;
        for(let y=top+8;y<bottom;y+=48){c.beginPath();c.arc(x,y+17,12,.2,Math.PI*1.8);c.stroke();circle(c,x,y+17,4,t.accent)}
        break;
      case "indie":
        for(let y=top+25;y<bottom;y+=65)flower(c,x,y,15,t);
        break;
      case "world":
        for(let y=top;y<bottom;y+=35){polygon(c,[[x,y],[x+15,y+17],[x,y+34],[x-15,y+17]],t.secondary);polygon(c,[[x,y+7],[x+8,y+17],[x,y+27],[x-8,y+17]],t.accent)}
        break;
      case "classical":
        c.strokeStyle=t.separator;c.lineWidth=1.5;c.strokeRect(x-9,top+12,18,bottom-top-24);
        for(let y=top+30;y<bottom;y+=95){polygon(c,[[x,y-11],[x+7,y],[x,y+11],[x-7,y]],t.accent);circle(c,x,y,2.5,t.header)}
        break;
      default:
        for(let y=top+18;y<bottom;y+=51){star(c,x,y,13,(Math.floor(y/51)%2?t.secondary:t.header),4,.3);circle(c,x,y+25,3,t.accent)}
    }
  }
  c.restore();
}
async function loadFont(family:string,weight:number){try{await document.fonts.load(font(70,weight,family))}catch{}}
export async function loadPosterFonts(genre:string){
  const t=posterTheme(genre);
  await Promise.all([loadFont(sans,900),loadFont(t.titleFont,t.titleWeight)]);
}
export function drawFestivalPoster(canvas:HTMLCanvasElement,plan:PosterPlan,dayNames:string[],genre="Other"){
  const probe=canvas.getContext("2d");if(!probe)throw Error("Poster canvas unavailable.");
  const t=posterTheme(genre),ops:Paint[]=[];let y=0;
  const rect=(x:number,top:number,w:number,h:number,fill:string)=>ops.push(c=>{c.fillStyle=fill;c.fillRect(x,top,w,h)});
  function centered(text:string,top:number,size:number,weight:number,fill=t.ink,x=W/2,highlight=false,family=sans){
    probe!.font=font(size,weight,family);
    const width=probe!.measureText(text).width;
    if(highlight)rect(x-width/2-9,top+size*.08,width+18,size*1.22,"#ffca28");
    ops.push(c=>{c.font=font(size,weight,family);c.fillStyle=highlight?"#151515":fill;c.textAlign="center";c.textBaseline="top";c.fillText(text,x,top)});
  }
  function lines(text:string,size:number,weight:number,fill=t.ink,max=INNER,highlight=false,family=sans){
    probe!.font=font(size,weight,family);
    for(const line of wrap(probe!,text,max)){centered(line,y,size,weight,fill,W/2,highlight,family);y+=size*1.27}
    y+=8;
  }
  const title=clean(plan.name)||"Dreamfest!";let titleSize=t.motif==="rock"?118:t.motif==="pop"?82:96;
  while(titleSize>44){probe.font=font(titleSize,t.titleWeight,t.titleFont);if(wrap(probe,title,INNER-100).length<=2)break;titleSize-=4}
  probe.font=font(titleSize,t.titleWeight,t.titleFont);const titleLines=wrap(probe,title,INNER-100);
  const headerHeight=Math.max(245,108+titleLines.length*titleSize*1.22);
  rect(0,0,W,headerHeight,t.header);ops.push(c=>headerMotif(c,t,headerHeight));
  y=31;for(const line of titleLines){centered(line,y,titleSize,t.titleWeight,t.headline,W/2,false,t.titleFont);y+=titleSize*1.22}
  const artistCount=new Set(plan.acts.map(a=>a.name.toLowerCase().trim())).size;
  const stageCount=Math.max(1,...plan.stages);
  centered(`${plan.days} ${plan.days===1?"DAY":"DAYS"}  •  ${artistCount} ${artistCount===1?"ARTIST":"ARTISTS"}  •  ${stageCount} ${stageCount===1?"STAGE":"STAGES"}`,headerHeight-47,23,800,t.headline);
  rect(0,headerHeight,W,12,t.accent);y=headerHeight+37;
  const total=plan.acts.length,dense=total>90,small=dense?24:32;
  for(let day=0;day<plan.days;day++){
    const acts=plan.acts.filter(a=>a.day===day).sort((a,b)=>b.listeners-a.listeners||a.name.localeCompare(b.name));
    const band=t.bands[day%t.bands.length],dayTitle=clean(dayNames[day]||"Day "+(day+1));
    if(t.dayStyle==="solid"){
      rect(M,y,INNER,53,band);centered(dayTitle.toUpperCase(),y+8,30,900,t.bandInk);
    }else if(t.dayStyle==="outline"){
      const top=y;ops.push(c=>{c.strokeStyle=band;c.lineWidth=4;c.strokeRect(M,top,INNER,53)});centered(dayTitle.toUpperCase(),y+8,30,900,t.motif==="electronic"?band:t.ink);
    }else{
      rect(M,y+25,155,3,t.separator);rect(W-M-155,y+25,155,3,t.separator);
      centered(dayTitle.toUpperCase(),y+6,30,t.titleWeight,t.ink,W/2,false,t.titleFont);
    }
    y+=68;
    if(!acts.length){centered("No acts booked",y,27,700,t.ink);y+=49}
    else{
      const count=acts.length,headSize=count===1?66:count<=5?56:49;
      lines(acts[0].name,t.motif==="pop"?headSize*.85:headSize,t.titleWeight,t.ink,INNER-26,!!acts[0].special,t.titleFont);
      if(count>1){
        function tier(list:PosterAct[],size:number,weight:number){
          probe!.font=font(size,weight);
          const sep="  •  ",sepWidth=probe!.measureText(sep).width;let row:PosterAct[]=[],rowWidth=0;
          function flush(){
            if(!row.length)return;let left=(W-rowWidth)/2;
            for(let i=0;i<row.length;i++){
              const a=row[i],name=clean(a.name),w=probe!.measureText(name).width;
              centered(name,y,size,weight,t.ink,left+w/2,!!a.special);left+=w;
              if(i<row.length-1){centered(sep,y,size,weight,t.separator,left+sepWidth/2);left+=sepWidth}
            }
            y+=size*1.3;row=[];rowWidth=0;
          }
          for(const a of list){
            const w=probe!.measureText(clean(a.name)).width;
            if(w>INNER-24){flush();lines(a.name,size,weight,t.ink,INNER-24,!!a.special);probe!.font=font(size,weight);continue}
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
  const H=Math.ceil(Math.max(1060,y+112)),spare=H-105-y;
  if(spare>145){
    const radius=Math.min(135,spare/2-12),cx=W/2,cy=y+spare/2;
    ops.push(c=>{
      c.save();
      if(t.motif==="hiphop"){
        circle(c,cx,cy,radius,t.ink);c.strokeStyle=t.paper;c.lineWidth=2;
        for(let r=radius*.5;r<radius*.95;r+=10){c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke()}
        circle(c,cx,cy,radius*.38,t.secondary);circle(c,cx,cy,8,t.paper);star(c,cx-radius,cy-radius*.6,radius*.22,t.secondary,4);
      }else if(t.motif==="rock"){
        polygon(c,[[cx-radius,cy+radius*.5],[cx-12,cy-radius],[cx+radius,cy-radius*.4],[cx+20,cy+radius]],t.accent);
        polygon(c,[[cx-radius*.5,cy+radius*.7],[cx+radius*.45,cy-radius*.75],[cx+radius*.8,cy+radius*.65]],t.secondary);
      }else if(t.motif==="world"){
        for(let i=0;i<12;i++){const a=i*Math.PI/6;polygon(c,[[cx,cy],[cx+radius*Math.cos(a),cy+radius*Math.sin(a)],[cx+radius*.8*Math.cos(a+.35),cy+radius*.8*Math.sin(a+.35)]],i%2?t.accent:t.secondary)}
        circle(c,cx,cy,radius*.43,t.header);star(c,cx,cy,radius*.32,t.accent,8,.5);
      }else if(t.motif==="country"){
        circle(c,cx,cy-radius*.25,radius*.75,t.accent);
        polygon(c,[[cx-radius*1.4,cy+radius*.68],[cx-radius*.4,cy-radius*.05],[cx+radius*.1,cy+radius*.23],[cx+radius*.7,cy-radius*.3],[cx+radius*1.4,cy+radius*.68]],t.secondary);
      }else if(t.motif==="electronic"){
        c.strokeStyle=t.accent;c.lineWidth=4;for(let i=1;i<=5;i++){c.beginPath();c.arc(cx,cy,radius*i/5,0,Math.PI*2);c.stroke()}
        c.strokeStyle=t.secondary;c.strokeRect(cx-radius*.7,cy-radius*.7,1.4*radius,1.4*radius);
      }else if(t.motif==="indie"){
        flower(c,cx-radius*.55,cy+radius*.1,radius*.62,t);flower(c,cx+radius*.45,cy-radius*.2,radius*.76,t);
      }else if(t.motif==="pop"){
        circle(c,cx-radius*.42,cy,radius*.7,t.secondary);circle(c,cx+radius*.4,cy-radius*.18,radius*.78,t.accent);
        c.strokeStyle=t.ink;c.lineWidth=3;c.beginPath();c.arc(cx,cy+radius*.2,radius*.45,0,Math.PI);c.stroke();
      }else if(t.motif==="classical"){
        c.strokeStyle=t.separator;c.lineWidth=3;
        for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(cx-radius*1.35,cy+i*18);c.bezierCurveTo(cx-radius*.4,cy-50+i*18,cx+radius*.4,cy+50+i*18,cx+radius*1.35,cy+i*18);c.stroke()}
        for(const [x,y] of [[cx-45,cy],[cx+42,cy+20]]){c.save();c.translate(x,y);c.rotate(-.27);c.fillStyle=t.header;c.beginPath();c.ellipse(0,0,21,13,0,0,Math.PI*2);c.fill();c.fillRect(15,-69,5,65);c.restore()}
      }else{
        circle(c,cx,cy,radius,t.accent);c.strokeStyle=t.header;c.lineWidth=3;
        for(let r=radius*.2;r<radius;r+=radius*.15){c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke()}
      }
      c.restore();
    });
  }
  rect(0,H-85,W,85,t.header);centered("ConcertLe",H-67,37,900,t.headline);
  const scale=Math.min(2,4096/H,4096/W,Math.sqrt(14_000_000/(W*H)));
  canvas.width=Math.max(1,Math.floor(W*scale));canvas.height=Math.max(1,Math.floor(H*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Poster canvas unavailable.");
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.fillStyle=t.paper;ctx.fillRect(0,0,W,H);
  for(const op of ops)op(ctx);
  posterFrame(ctx,t,H,headerHeight+12);
  return {width:canvas.width,height:canvas.height};
}
