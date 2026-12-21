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
// Original illustrations and editorial layouts. All lettering is measured
// against the canvas so arbitrary names and multi-day lineups remain usable.
function line(c:CanvasRenderingContext2D,pts:[number,number][],color:string,w=2){c.strokeStyle=color;c.lineWidth=w;c.lineJoin="round";c.lineCap="round";c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
function ellipse(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,fill:string,rotation=0){c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,rotation,0,Math.PI*2);c.fill()}
function rect(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,color:string){c.fillStyle=color;c.fillRect(x,y,w,h)}
function box(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,fill:string,stroke?:string,r=0,sw=2){c.beginPath();if(typeof c.roundRect==="function")c.roundRect(x,y,w,h,r);else{const rr=Math.min(r,w/2,h/2);c.moveTo(x+rr,y);c.lineTo(x+w-rr,y);c.quadraticCurveTo(x+w,y,x+w,y+rr);c.lineTo(x+w,y+h-rr);c.quadraticCurveTo(x+w,y+h,x+w-rr,y+h);c.lineTo(x+rr,y+h);c.quadraticCurveTo(x,y+h,x,y+h-rr);c.lineTo(x,y+rr);c.quadraticCurveTo(x,y,x+rr,y);c.closePath()}c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}}
function ring(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,w=2){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()}
function star(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,points=5,inner=.42){const coords:[number,number][]=[];for(let i=0;i<points*2;i++){const a=-Math.PI/2+i*Math.PI/points,d=i%2?r*inner:r;coords.push([x+Math.cos(a)*d,y+Math.sin(a)*d])}polygon(c,coords,color)}
function rays(c:CanvasRenderingContext2D,x:number,y:number,r:number,n:number,a:string,b:string){for(let i=0;i<n;i++){const a0=i*Math.PI*2/n,a1=(i+1)*Math.PI*2/n;polygon(c,[[x,y],[x+r*Math.cos(a0),y+r*Math.sin(a0)],[x+r*Math.cos(a1),y+r*Math.sin(a1)]],i%2?a:b)}}
function dots(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,color:string,spacing=14,max=3){for(let i=0;i<w/spacing;i++)for(let j=0;j<h/spacing;j++){const r=.7+max*(1-i/Math.max(1,w/spacing))*(1-j/Math.max(1,h/spacing));circle(c,x+i*spacing,y+j*spacing,r,color)}}
function record(c:CanvasRenderingContext2D,x:number,y:number,r:number,base:string,label:string,groove:string){circle(c,x,y,r,base);for(let k=.43;k<.99;k+=.057)ring(c,x,y,r*k,groove,1.8);circle(c,x,y,r*.39,label);ring(c,x,y,r*.28,groove,1.5);circle(c,x,y,r*.045,groove);c.strokeStyle="#ffffff44";c.lineWidth=6;c.beginPath();c.arc(x,y,r*.78,-2.5,-1.3);c.stroke()}
function flower(c:CanvasRenderingContext2D,x:number,y:number,r:number,petal:string,center:string,n=8){for(let i=0;i<n;i++){const a=i*2*Math.PI/n;ellipse(c,x+Math.cos(a)*r*.57,y+Math.sin(a)*r*.57,r*.66,r*.28,petal,a)}circle(c,x,y,r*.27,center);for(let i=0;i<8;i++){const a=i*Math.PI/4;circle(c,x+Math.cos(a)*r*.14,y+Math.sin(a)*r*.14,1.8,petal)}}
function leaf(c:CanvasRenderingContext2D,x:number,y:number,len:number,rotation:number,color:string,vein:string){c.save();c.translate(x,y);c.rotate(rotation);c.fillStyle=color;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-len*.45,-len*.45,-len*.36,-len*.8,0,-len);c.bezierCurveTo(len*.37,-len*.72,len*.41,-len*.3,0,0);c.fill();line(c,[[0,0],[0,-len*.9]],vein,1.2);c.restore()}
function stem(c:CanvasRenderingContext2D,x:number,y:number,s:number,d:number,flowerColor:string,leafColor:string,ink:string){c.save();c.translate(x,y);c.scale(d*s,s);c.strokeStyle=leafColor;c.lineWidth=4;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(30,-70,-34,-108,13,-180);c.stroke();for(let i=0;i<4;i++){const yy=-32-i*35;leaf(c,5,yy,48+i*4,i%2?-1.0:1.03,leafColor,ink)}flower(c,13,-181,35,flowerColor,ink,9);c.restore()}
function guitar(c:CanvasRenderingContext2D,x:number,y:number,scale:number,angle:number){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
  c.strokeStyle="#0c0c0c";c.lineWidth=7;c.fillStyle="#e4d1ac";c.beginPath();
  c.moveTo(-12,-39);c.bezierCurveTo(-71,-81,-95,-38,-59,5);c.bezierCurveTo(-129,34,-98,102,-42,116);c.bezierCurveTo(27,159,98,96,74,46);c.bezierCurveTo(102,8,65,-46,18,-30);c.closePath();c.fill();c.stroke();
  c.fillStyle="#b91d26";c.beginPath();c.moveTo(10,-16);c.bezierCurveTo(94,8,70,101,18,113);c.lineTo(-18,105);c.lineTo(-12,-10);c.closePath();c.fill();
  box(c,-14,-218,28,250,"#664329","#0c0c0c",3,4);polygon(c,[[-19,-215],[-30,-257],[-11,-285],[25,-276],[19,-219]],"#e4d1ac");line(c,[[-19,-215],[-30,-257],[-11,-285],[25,-276],[19,-219]],"#080808",4);
  for(let i=0;i<10;i++)rect(c,-12,-202+i*20,24,2,"#d6c5ab");
  for(let i=0;i<3;i++){circle(c,-30,-243-i*11,5,"#dedad3");circle(c,26,-243-i*11,5,"#dedad3")}
  for(let i=0;i<2;i++)box(c,-23,15+i*28,46,15,"#191715","#f0eadc",2,2);
  rect(c,-30,81,60,10,"#211f1e");for(let i=0;i<6;i++)line(c,[[-10+i*4,-274],[-10+i*4,87]],"#f2e5cb",1);
  for(const [xx,yy] of [[47,64],[57,83],[34,89]]){circle(c,xx,yy,8,"#242322");ring(c,xx,yy,6,"#f7e7bf",1)}
  c.restore();
}
function boombox(c:CanvasRenderingContext2D,x:number,y:number,s:number){
  c.save();c.translate(x,y);c.scale(s,s);box(c,-96,-58,192,120,"#151515","#f8d667",10,5);box(c,-34,-80,68,27,"#151515","#f8d667",8,4);line(c,[[-45,-62],[-76,-113]],"#f5edd7",3);circle(c,-76,-113,3,"#f5edd7");
  for(const xx of [-60,60]){circle(c,xx,7,30,"#3b3b36");ring(c,xx,7,26,"#efad25",3);ring(c,xx,7,17,"#b77432",2);circle(c,xx,7,10,"#151515");for(let i=0;i<8;i++){const a=i*Math.PI/4;circle(c,xx+22*Math.cos(a),7+22*Math.sin(a),1.7,"#e8d4a4")}}
  box(c,-23,-21,46,34,"#fae4a6","#8c5d25",3,2);box(c,-17,-13,34,14,"#141414",undefined,3);circle(c,-10,-6,3,"#f6aa22");circle(c,10,-6,3,"#f6aa22");for(let i=0;i<4;i++)rect(c,-19+i*10,20,7,5,"#eebc4c");
  for(let i=0;i<13;i++)rect(c,-83+i*13,-43,8,4,i%3?"#e9b446":"#ec6e2b");c.restore()
}
function cactus(c:CanvasRenderingContext2D,x:number,y:number,scale:number,color:string){c.save();c.translate(x,y);c.scale(scale,scale);c.strokeStyle=color;c.lineCap="round";c.lineJoin="round";c.lineWidth=16;c.beginPath();c.moveTo(0,0);c.lineTo(0,-86);c.moveTo(0,-29);c.quadraticCurveTo(-32,-29,-32,-47);c.lineTo(-32,-64);c.moveTo(0,-50);c.quadraticCurveTo(25,-50,25,-68);c.lineTo(25,-77);c.stroke();c.restore()}
function sax(c:CanvasRenderingContext2D,x:number,y:number,s:number){c.save();c.translate(x,y);c.scale(s,s);c.rotate(-.25);
  const tube=(col:string,w:number)=>{c.strokeStyle=col;c.lineWidth=w;c.lineCap="round";c.lineJoin="round";c.beginPath();c.moveTo(-31,-104);c.quadraticCurveTo(-6,-152,13,-102);c.lineTo(42,31);c.bezierCurveTo(56,93,2,118,-24,70);c.quadraticCurveTo(-37,41,-19,12);c.stroke()};
  tube("#42253b",22);tube("#e7ae48",15);tube("#ffd88b",5);polygon(c,[[-17,29],[-59,-8],[-24,-33],[9,10]],"#e8ae4a");ellipse(c,-39,-12,27,10,"#41253b",-.75);ellipse(c,-39,-13,22,6,"#fbd27b",-.75);line(c,[[-31,-104],[-42,-119],[-60,-113]],"#42253b",9);
  for(let i=0;i<6;i++){circle(c,12+i*4,-74+i*20,8,"#4b2b43");circle(c,12+i*4,-74+i*20,5,"#fce6ac")}c.restore();
}
function drum(c:CanvasRenderingContext2D,x:number,y:number,s:number,body:string){c.save();c.translate(x,y);c.scale(s,s);c.fillStyle=body;c.strokeStyle="#173d31";c.lineWidth=4;c.beginPath();c.moveTo(-46,0);c.bezierCurveTo(-48,58,-30,103,-23,117);c.quadraticCurveTo(0,130,23,117);c.bezierCurveTo(30,103,48,58,46,0);c.closePath();c.fill();c.stroke();ellipse(c,0,0,48,15,"#f9dfa7");ellipse(c,0,0,38,10,"#e4b867");for(let i=-3;i<=3;i++){line(c,[[i*12,8],[i*7,110]],"#144533",2);circle(c,i*12,15,3,"#ffda55")}ellipse(c,0,116,24,7,"#173d31");c.restore()}
function violin(c:CanvasRenderingContext2D,x:number,y:number,s:number){c.save();c.translate(x,y);c.rotate(.43);c.scale(s,s);c.fillStyle="#b77b46";c.strokeStyle="#6b352c";c.lineWidth=4;c.beginPath();c.moveTo(0,-50);c.bezierCurveTo(-70,-82,-75,-28,-46,-5);c.bezierCurveTo(-24,12,-45,25,-59,37);c.bezierCurveTo(-95,86,-62,121,0,126);c.bezierCurveTo(62,121,95,86,59,37);c.bezierCurveTo(45,25,24,12,46,-5);c.bezierCurveTo(75,-28,70,-82,0,-50);c.fill();c.stroke();
  box(c,-10,-174,20,162,"#50252b",undefined,5);ellipse(c,0,-181,15,25,"#8b552f");for(let i=0;i<4;i++)ellipse(c,i%2?17:-17,-164-i*9,9,4,"#55252b");polygon(c,[[-11,69],[11,69],[21,113],[-21,113]],"#52272d");
  for(let i=0;i<4;i++)line(c,[[-5+i*3,-184],[-4+i*3,102]],"#f8e5b8",1.3);rect(c,-20,45,40,4,"#f5dfaa");for(const d of [-1,1]){c.save();c.scale(d,1);c.strokeStyle="#672c29";c.lineWidth=3;c.beginPath();c.moveTo(33,15);c.bezierCurveTo(8,30,41,45,22,64);c.stroke();circle(c,33,15,3,"#672c29");circle(c,22,64,3,"#672c29");c.restore()}c.restore()}
type HeaderLayout={height:number;x:number;w:number;y:number;size:number;align:"left"|"center";fill:string;panel:string};
const headers:Record<Motif,HeaderLayout>={
  pop:{height:402,x:60,w:760,y:42,size:90,align:"left",fill:"#fff",panel:"#1644ca"},
  rock:{height:422,x:55,w:850,y:26,size:132,align:"center",fill:"#fff1d7",panel:"#1c1919"},
  electronic:{height:404,x:60,w:840,y:34,size:91,align:"center",fill:"#effaff",panel:"#132442"},
  hiphop:{height:432,x:56,w:792,y:36,size:101,align:"left",fill:"#151515",panel:"#ffbc16"},
  country:{height:456,x:78,w:804,y:38,size:95,align:"center",fill:"#492918",panel:"#fff2d4"},
  soul:{height:424,x:64,w:455,y:66,size:92,align:"left",fill:"#331c37",panel:"#f9ebd7"},
  indie:{height:442,x:115,w:730,y:57,size:96,align:"center",fill:"#204b38",panel:"#f5efd9"},
  world:{height:418,x:72,w:816,y:30,size:111,align:"center",fill:"#fff8d4",panel:"#187140"},
  classical:{height:454,x:80,w:590,y:72,size:92,align:"center",fill:"#592143",panel:"#fff8eb"},
};
function headerArt(c:CanvasRenderingContext2D,t:Theme,h:number,artTop:number){
  c.save();c.beginPath();c.rect(0,0,W,h);c.clip();const ah=h-artTop;
  switch(t.motif){
    case "pop":{
      rect(c,0,0,W,h,"#ffdc4f");
      rays(c, W*.8,h*.7,1050,28,"#ffd746","#ffef93");
      dots(c,12,artTop+8,270,ah,"#ef44444d",15,3);
      // Off-register comic collage: music record, halftone, giant star.
      record(c, W-171,h-95,127,"#143fbd","#ee373a","#fff3d3");
      star(c,400,h-92,95,"#ef343a",12,.52);star(c,400,h-92,75,"#fff4e0",12,.52);star(c,400,h-92,63,"#ef343a",12,.52);
      for(const [x,y,r] of [[67,h-56,36],[215,h-97,17],[561,h-86,20],[902,artTop+20,28]])star(c,x,y,r,"#1644ca",5);
      for(let i=0;i<5;i++)line(c,[[26+i*28,h-19],[55+i*28,h-49]],"#ef343a",7);
      break;
    }
    case "rock":{
      rect(c,0,0,W,h,"#171616");rays(c,W*.52,h*.93,950,18,"#272323","#381e23");
      polygon(c,[[0,artTop+42],[W,artTop-12],[W,h],[0,h]],"#9d101b");
      for(let i=0;i<8;i++){const x=i*156-90;polygon(c,[[x,artTop+63],[x+70,artTop+52],[x-84,h],[x-133,h]],"#151515");}
      guitar(c,552,h-99,.76,-1.23);
      for(const [x,y,d] of [[129,artTop+34,1],[841,artTop+100,-1]]){polygon(c,[[x,y],[x+d*84,y-16],[x+d*43,y+47],[x+d*111,y+39],[x+d*12,y+141],[x+d*36,y+67],[x-d*24,y+76]],"#f3e1b7")}
      dots(c,20,artTop+42,220,ah,"#f4ddae66",13,2.7);dots(c,755,artTop+30,210,ah,"#f4ddae44",14,2.2);
      break;
    }
    case "electronic":{
      rect(c,0,0,W,h,"#08182d");
      const cy=artTop+ah*.42,cx=480;const g=c.createRadialGradient(cx,cy,3,cx,cy,260);g.addColorStop(0,"#35276c");g.addColorStop(.7,"#13294b");g.addColorStop(1,"#08182d");c.fillStyle=g;c.fillRect(0,artTop,W,ah);
      for(let i=0;i<16;i++){const x=i*112-350;line(c,[[cx,artTop+ah*.27],[x,h]],"#25c3e67d",1.5)}
      for(let i=0;i<10;i++){const y=artTop+ah*.27+ah*.76*Math.pow(i/9,1.8);line(c,[[0,y],[W,y]],"#45e6ff77",1.5)}
      c.save();c.translate(cx,cy);c.rotate(-.24);
      for(let i=0;i<7;i++){const ry=12+i*13;c.strokeStyle=i%2?"#a078ff":"#5ae9f7";c.lineWidth=2.3;c.beginPath();c.ellipse(0,0,130,ry,0,0,Math.PI*2);c.stroke()}
      for(let i=-3;i<=3;i++){c.strokeStyle="#69e9fd";c.lineWidth=1.7;c.beginPath();c.ellipse(0,0,18+Math.abs(i)*14,102,i*.35,0,Math.PI*2);c.stroke()}
      ring(c,0,0,136,"#b89bff",2.5);c.restore();
      const waveform:[number,number][]=[];for(let i=0;i<=120;i++){const x=i*8;waveform.push([x,cy+56*Math.sin(i*.39)*Math.sin(i*.18)])}line(c,waveform,"#69effe",2.5);
      for(let i=0;i<13;i++){const v=10+(i*37%72);rect(c,18+i*12,h-10-v,7,v,i%3?"#58e6ee":"#b595ff");rect(c,W-174+i*12,h-12-v,7,v,i%3?"#58e6ee":"#b595ff")}
      break;
    }
    case "hiphop":{
      rect(c,0,0,W,h,"#eeb83d");
      for(let i=0;i<16;i++){const x=i*67-16,bh=48+(i*77%135);rect(c,x,h-bh,58,bh,"#292822");rect(c,x+17,h-bh-9,20,9,"#292822");for(let a=0;a<3;a++)for(let j=0;j<(bh-20)/18;j++)if((i+a+j)%3!==0)rect(c,x+8+a*16,h-bh+13+j*18,7,9,"#d6ab48")}
      dots(c,0,artTop+5,290,ah,"#14141466",16,2.5);record(c,770,h-111,116,"#161616","#ed6a32","#f4d05a");
      boombox(c,468,h-83,1.42);
      star(c,147,h-109,43,"#ed682e",4,.27);star(c,158,h-96,26,"#ffefc8",4,.32);
      for(let i=0;i<6;i++)polygon(c,[[i*29,h],[i*29+18,h],[i*29+67,h-49],[i*29+48,h-49]],"#ee762f");
      break;
    }
    case "country":{
      rect(c,0,0,W,h,"#f9e6bf");
      const horizon=artTop+ah*.65;circle(c,665,horizon-44,105,"#e6a544");
      for(let i=0;i<7;i++)rect(c,520,horizon-104+i*16,300,3,"#f6e3bf");
      polygon(c,[[0,h],[0,horizon-14],[130,horizon-85],[240,horizon-35],[328,horizon-72],[433,horizon-3],[583,horizon-88],[688,horizon-23],[830,horizon-70],[W,horizon-15],[W,h]],"#b96c40");
      polygon(c,[[0,h],[0,horizon+22],[147,horizon-5],[251,horizon+46],[399,horizon+4],[553,horizon+59],[729,horizon+4],[W,horizon+40],[W,h]],"#435849");
      polygon(c,[[0,h],[0,h-30],[215,h-47],[348,h-14],[505,h-31],[693,h-20],[W,h-41],[W,h]],"#28503b");
      cactus(c,103,h-18,1.04,"#1c4936");cactus(c,836,h-18,.9,"#1c4936");cactus(c,742,h-3,.62,"#1d4937");
      for(let i=0;i<12;i++){const xx=146+i*53;line(c,[[xx,h-17],[xx+16,h-19]],"#c9b07d",1.5)}
      break;
    }
    case "soul":{
      rect(c,0,0,W,h,"#f9ebd7");polygon(c,[[570,0],[W,0],[W,h],[470,h]],"#482046");polygon(c,[[654,0],[W,0],[W,h],[850,h]],"#b8635b");
      circle(c,784,h*.5,179,"#eeb95f");record(c,805,h*.52,149,"#2c1e32","#e4a94e","#b16972");sax(c,732,h*.49,1.2);
      for(let i=0;i<5;i++){const y=h-39+i*6;line(c,[[20,y],[430,y-11]],"#b9705a",2)}
      star(c,90,h-78,19,"#482046",4,.24);star(c,158,h-98,9,"#b96859",4,.24);
      break;
    }
    case "indie":{
      rect(c,0,0,W,h,"#e7e6cc");circle(c,730,h*.55,123,"#f6b84f");
      polygon(c,[[0,h],[0,h*.6],[100,h*.52],[242,h*.63],[362,h*.43],[476,h*.68],[621,h*.52],[777,h*.73],[W,h*.54],[W,h]],"#9abf93");
      polygon(c,[[0,h],[0,h*.75],[130,h*.64],[280,h*.81],[411,h*.67],[545,h*.87],[676,h*.67],[826,h*.85],[W,h*.66],[W,h]],"#236449");
      for(let i=0;i<4;i++){stem(c,20+i*94,h+32,.88+i%2*.3,1,i%2?"#e5683e":"#f5b84c","#346248","#173d2c");stem(c,W-23-i*94,h+33,.85+i%2*.35,-1,i%2?"#f5b84c":"#e5683e","#346248","#173d2c")}
      for(const [xx,yy,r] of [[172,h-65,28],[350,h-53,20],[570,h-61,25],[785,h-55,23]])flower(c,xx,yy,r,"#e9a94e","#a54e31",7);
      break;
    }
    case "world":{
      rect(c,0,0,W,h,"#17653f");rays(c,480,h-65,700,24,"#19784a","#ecbc33");
      for(let i=0;i<10;i++){const x=i*104;polygon(c,[[x,artTop+10],[x+47,artTop+52],[x,artTop+94],[x-47,artTop+52]],i%2?"#f4ce45":"#e45135");polygon(c,[[x,artTop+31],[x+22,artTop+52],[x,artTop+73],[x-22,artTop+52]],"#1d5940")}
      drum(c,432,h-132,.98,"#e45c37");drum(c,551,h-117,.80,"#f1b63d");for(let i=0;i<6;i++){star(c,106+i*33,h-32-i%2*29,12,"#f5cc49",4,.4);star(c,W-106-i*33,h-32-i%2*29,12,"#f5cc49",4,.4)}
      break;
    }
    case "classical":{
      rect(c,0,0,W,h,"#fff8eb");
      c.strokeStyle="#c7a75b";c.lineWidth=3;c.strokeRect(22,22,W-44,h-44);c.lineWidth=1;c.strokeRect(32,32,W-64,h-64);
      // Engraved arch with a stringed instrument; text occupies the other side.
      c.fillStyle="#e9dbbe";c.beginPath();c.moveTo(670,h-38);c.lineTo(670,154);c.arc(790,154,120,Math.PI,0);c.lineTo(910,h-38);c.closePath();c.fill();
      c.strokeStyle="#aa8649";c.lineWidth=3;c.beginPath();c.moveTo(658,h-41);c.lineTo(658,154);c.arc(790,154,132,Math.PI,0);c.lineTo(922,h-41);c.stroke();
      violin(c,794,h*.52,.86);
      line(c,[[888,64],[720,h-71]],"#723c35",3);line(c,[[894,66],[726,h-69]],"#bd9a61",1.5);
      for(let i=0;i<4;i++){const x=52+i*26;leaf(c,x,h-27,32,-.65,"#c7a75b","#79564b");leaf(c,632-i*26,h-27,32,.65,"#c7a75b","#79564b")}
      break;
    }
  }
  c.restore();
}
type BodyLayout={x:number;w:number;align:"left"|"center";columns:boolean;bodyFill:string;ink:string;maxHead:number;dayFill:string;dayInk:string};
const bodies:Record<Motif,BodyLayout>={
  pop:{x:64,w:832,align:"center",columns:true,bodyFill:"#ffed96",ink:"#18304c",maxHead:64,dayFill:"#1644ca",dayInk:"#fff"},
  rock:{x:110,w:786,align:"left",columns:false,bodyFill:"#171616",ink:"#f8e5cb",maxHead:95,dayFill:"#c02126",dayInk:"#fff"},
  electronic:{x:68,w:824,align:"center",columns:true,bodyFill:"#08182d",ink:"#f1f4ff",maxHead:64,dayFill:"#132442",dayInk:"#58e6ee"},
  hiphop:{x:78,w:804,align:"left",columns:true,bodyFill:"#eeb83d",ink:"#141414",maxHead:74,dayFill:"#141414",dayInk:"#ffcf55"},
  country:{x:100,w:760,align:"center",columns:false,bodyFill:"#fff2d4",ink:"#492918",maxHead:74,dayFill:"#8d3a1e",dayInk:"#fff2d4"},
  soul:{x:228,w:658,align:"left",columns:false,bodyFill:"#f9ebd7",ink:"#331c37",maxHead:79,dayFill:"#482046",dayInk:"#fff1d6"},
  indie:{x:97,w:766,align:"center",columns:true,bodyFill:"#e8e9d1",ink:"#204b38",maxHead:74,dayFill:"#236449",dayInk:"#fff6e3"},
  world:{x:80,w:800,align:"left",columns:true,bodyFill:"#fff3c3",ink:"#173d2b",maxHead:83,dayFill:"#187140",dayInk:"#fff8d4"},
  classical:{x:111,w:738,align:"center",columns:false,bodyFill:"#fff8eb",ink:"#592143",maxHead:70,dayFill:"#592143",dayInk:"#fff8eb"},
};
function bodyArtwork(c:CanvasRenderingContext2D,t:Theme,top:number,H:number){
  const b=bodies[t.motif],end=H-62;c.save();c.beginPath();c.rect(0,top,W,end-top);c.clip();rect(c,0,top,W,end-top,b.bodyFill);
  switch(t.motif){
    case "pop":
      for(let y=top+16;y<end;y+=66){star(c,30,y+20,17,"#ee373a",5);star(c,W-30,y+32,17,"#1644ca",4,.28)}
      dots(c,0,end-126,95,130,"#1644ca77",12,3);dots(c,W-83,top+8,83,102,"#ee373a77",11,2);break;
    case "rock":
      for(let y=top+5;y<end;y+=62)polygon(c,[[0,y],[65,y],[0,y+44]],"#ad1923");
      line(c,[[76,top],[76,end]],"#ef4d3b",3);line(c,[[W-31,top],[W-31,end]],"#8f2430",2);
      dots(c,0,top+12,70,end-top,"#e7bf8f55",16,1.8);break;
    case "electronic":
      for(let y=top+20;y<end;y+=49){line(c,[[5,y],[24,y],[38,y+14],[38,y+39]],"#3ecce5",1.5);circle(c,38,y+39,3,"#a078ff");line(c,[[W-5,y],[W-24,y],[W-38,y+14],[W-38,y+39]],"#a078ff",1.5);circle(c,W-38,y+39,3,"#55efff")}
      for(let i=0;i<8;i++)line(c,[[i*140,top],[i*140,end]],"#5de5f90c",1);break;
    case "hiphop":
      for(let y=top+7;y<end;y+=56){rect(c,0,y,27,26,"#141414");rect(c,W-27,y+20,27,26,"#ba4b29");rect(c,30,y+10,7,8,"#141414")}
      dots(c,7,top,62,end-top,"#19191955",14,2);break;
    case "country":
      for(const x of [38,W-38]){line(c,[[x,top],[x,end]],"#b58352",3);for(let y=top+20;y<end;y+=70){star(c,x,y,12,"#8d3a1e",5);for(let i=0;i<3;i++)line(c,[[x-7,y+18+i*6],[x+7,y+10+i*6]],"#b58352",1.2)}}
      break;
    case "soul":{
      rect(c,0,top,178,end-top,"#482046");
      for(let y=top+82;y<end+105;y+=185){circle(c,54,y,102,"#c96557");record(c,42,y,80,"#342239","#eab759","#a4686c")}
      rect(c,178,top,10,end-top,"#e0ad57");
      break;
    }
    case "indie":
      for(let y=top+165,i=0;y<end+180;y+=210,i++){stem(c,30,y,.81,1,i%2?"#e5683e":"#f2b64c","#487451","#204b38");stem(c,W-30,y,.81,-1,i%2?"#f2b64c":"#e5683e","#487451","#204b38")}
      break;
    case "world":
      for(const x of [26,W-26])for(let y=top+18;y<end+20;y+=59){polygon(c,[[x-24,y-18],[x,y-35],[x+24,y-18],[x,y]],"#e45135");polygon(c,[[x-24,y+19],[x,y+2],[x+24,y+19],[x,y+36]],"#1c7547");circle(c,x,y,6,"#f1c644")}
      break;
    case "classical":
      for(const x of [37,W-37]){c.strokeStyle="#bca161";c.lineWidth=2;c.strokeRect(x-10,top+9,20,Math.max(5,end-top-17));for(let y=top+43;y<end;y+=92){leaf(c,x,y,30,-.28,"#c7a75b","#79564b");leaf(c,x,y,30,.28,"#c7a75b","#79564b");circle(c,x,y+5,3.5,"#592143")}}
      break;
  }c.restore()
}
async function loadFont(family:string,weight:number){try{await document.fonts.load(font(70,weight,family))}catch{}}
export async function loadPosterFonts(genre:string){const t=posterTheme(genre);await Promise.all([loadFont(sans,900),loadFont(t.titleFont,t.titleWeight)])}
export function drawFestivalPoster(canvas:HTMLCanvasElement,plan:PosterPlan,dayNames:string[],genre="Other"){
  const probe=canvas.getContext("2d");if(!probe)throw Error("Poster canvas unavailable.");
  const t=posterTheme(genre),hd=headers[t.motif],b=bodies[t.motif],headerOps:Paint[]=[],bodyOps:Paint[]=[];
  const total=plan.acts.length,dense=total>90,small=dense?24:35;
  // Measured lines with a flexible anchor, rather than sticking every genre
  // to one centered set of rows. Reserve room for long artist names.
  function measure(txt:string,size:number,weight:number,family=sans){probe!.font=font(size,weight,family);return probe!.measureText(txt).width}
  function text(ops:Paint[],txt:string,x:number,y:number,size:number,weight:number,fill:string,align:"left"|"center"|"right"="left",family=sans,special=false){
    const w=measure(txt,size,weight,family);
    ops.push(c=>{if(special)box(c,align==="center"?x-w/2-6:align==="right"?x-w-6:x-6,y,w+12,size*1.25,"#ffca28",undefined,4);c.font=font(size,weight,family);c.textBaseline="top";c.textAlign=align;c.fillStyle=special?"#151515":fill;c.fillText(txt,x,y)});
  }
  function block(ops:Paint[],txt:string,x:number,y:number,w:number,size:number,weight:number,fill:string,align:"left"|"center"="left",family=sans,special=false,leading=1.25){
    probe!.font=font(size,weight,family);const rows=wrap(probe!,txt,w);for(const row of rows){text(ops,row,align==="center"?x+w/2:x,y,size,weight,fill,align,family,special);y+=size*leading}return y;
  }
  const title=clean(plan.name)||"Dreamfest!";let titleSize=hd.size;
  probe.font=font(titleSize,t.titleWeight,t.titleFont);
  while(titleSize>42&&(wrap(probe,title,hd.w-20).length>2||title.split(" ").some(word=>probe!.measureText(word).width>hd.w-20))){titleSize-=3;probe.font=font(titleSize,t.titleWeight,t.titleFont)}
  const titleRows=wrap(probe,title,hd.w-20),titleBottom=hd.y+titleRows.length*titleSize*1.15;
  const meta=titleBottom+17;
  const split=t.motif==="soul"||t.motif==="classical";
  const headerH=Math.ceil(Math.max(hd.height,meta+(split?80:230)));
  const artTop=meta+45;
  headerOps.push(c=>headerArt(c,t,headerH,artTop));
  // The title panels themselves vary by genre: pop sticker, gig poster,
  // rave frame, rap placard, Western sign, jazz editorial, etc.
  const artistCount=new Set(plan.acts.map(a=>a.name.toLowerCase().trim())).size;
  const metaText=`${plan.days} ${plan.days===1?"DAY":"DAYS"}  •  ${artistCount} ${artistCount===1?"ARTIST":"ARTISTS"}  •  ${Math.max(1,...plan.stages)} ${Math.max(1,...plan.stages)===1?"STAGE":"STAGES"}`;
  const panelTop=hd.y-16,panelH=meta+36-panelTop;
  headerOps.push(c=>{
    switch(t.motif){
      case "pop":
        polygon(c,[[hd.x-17,panelTop+12],[hd.x+hd.w+49,panelTop-3],[hd.x+hd.w+15,panelTop+panelH+5],[hd.x-32,panelTop+panelH+24]],"#ee353c");
        polygon(c,[[hd.x-11,panelTop],[hd.x+hd.w+27,panelTop-10],[hd.x+hd.w+9,panelTop+panelH],[hd.x-24,panelTop+panelH+14]],hd.panel);break;
      case "rock":
        polygon(c,[[0,0],[W,0],[W,meta+38],[0,meta+58]],hd.panel);rect(c,52,panelTop,856,5,"#b91d26");break;
      case "electronic":
        polygon(c,[[hd.x-14,panelTop+20],[hd.x+9,panelTop-4],[hd.x+hd.w-12,panelTop-4],[hd.x+hd.w+14,panelTop+19],[hd.x+hd.w+14,meta+42],[hd.x-14,meta+42]],hd.panel);line(c,[[hd.x-14,meta+42],[hd.x-14,panelTop+20],[hd.x+9,panelTop-4],[hd.x+hd.w-12,panelTop-4],[hd.x+hd.w+14,panelTop+19]],"#55e9f8",2);break;
      case "hiphop":
        rect(c,hd.x-28,panelTop-2,hd.w+63,panelH+19,"#121212");rect(c,hd.x-17,panelTop-9,hd.w+63,panelH+14,"#ffca4e");rect(c,hd.x-17,meta+34,hd.w+63,7,"#f0672c");break;
      case "country":
        box(c,hd.x-22,panelTop-9,hd.w+44,panelH+19,"#fff2d4","#8d3a1e",9,3);c.strokeStyle="#b98b54";c.lineWidth=1;c.strokeRect(hd.x-13,panelTop,hd.w+26,panelH+1);break;
      case "indie":
        box(c,hd.x-40,panelTop-20,hd.w+80,panelH+39,"#f5efd9","#34634a",44,4);flower(c,hd.x-47,panelTop+20,26,"#ed793c","#244e37");flower(c,hd.x+hd.w+43,panelTop+panelH-9,31,"#efb248","#244e37");break;
      case "world":
        polygon(c,[[hd.x-18,panelTop-10],[hd.x+hd.w+22,panelTop-10],[hd.x+hd.w+48,meta+39],[hd.x-43,meta+39]],"#144f36");
        rect(c,hd.x-40,meta+36,hd.w+80,7,"#f8ce39");break;
      case "classical":line(c,[[hd.x+48,meta+38],[hd.x+hd.w-48,meta+38]],"#b69a60",1.5);break;
      case "soul":rect(c,hd.x-13,panelTop-5,hd.w+30,panelH+9,hd.panel);line(c,[[hd.x,meta+37],[hd.x+hd.w-38,meta+37]],"#b36359",4);break;
    }
  });
  block(headerOps,title,hd.x,hd.y,hd.w-20,titleSize,t.titleWeight,hd.fill,hd.align,t.titleFont,false,1.15);
  const metaSize=split?19:22;block(headerOps,metaText,hd.x,meta,hd.w-10,metaSize,850,hd.fill,hd.align,sans,false,1.10);
  let y=headerH+(t.motif==="rock"?24:38);
  // Every day has a dynamically measured text layout. Artwork never masks
  // artist names, including long names and historically preloaded festivals.
  for(let day=0;day<plan.days;day++){
    const acts=plan.acts.filter(a=>a.day===day).sort((a,b)=>b.listeners-a.listeners||a.name.localeCompare(b.name));
    const dayTitle=clean(dayNames[day]||"Day "+(day+1)).toUpperCase(),start=y,items:Paint[]=[],pad=t.motif==="rock"?0:t.motif==="soul"?12:24;
    const x=b.x+pad,w=b.w-2*pad,align=b.align;
    const daySize=t.motif==="classical"?31:t.motif==="rock"?39:30,dayFamily=t.motif==="country"||t.motif==="classical"||t.motif==="rock"?t.titleFont:sans;
    const dayWeight=dayFamily===sans?900:t.titleWeight,dayW=measure(dayTitle,daySize,dayWeight,dayFamily)+8;
    y+=t.motif==="rock"?7:12;
    if(t.motif==="pop"){
      const dw=Math.min(w,dayW+48),yy=y;items.push(c=>box(c,x,yy,dw,47,"#1644ca",undefined,23));text(items,dayTitle,x+dw/2,y+6,daySize,dayWeight,"#fff","center",dayFamily);y+=65;
    }else if(t.motif==="electronic"){
      const yy=y;items.push(c=>{line(c,[[x,yy+9],[x+25,yy+9],[x+37,yy+21]],"#62eaf8",2);line(c,[[x+w-30,yy+9],[x+w,yy+9],[x+w,yy+28]],"#a078ff",2)});text(items,dayTitle,x+w-46,y,daySize,dayWeight,"#61e8f7","right",dayFamily);y+=56;
    }else if(t.motif==="country"||t.motif==="classical"){
      const yy=y+20,cx=x+w/2,sw=Math.max(24,(w-dayW-86)/2);items.push(c=>{line(c,[[x,yy],[x+sw,yy]],t.separator,2);line(c,[[x+w-sw,yy],[x+w,yy]],t.separator,2);star(c,cx-dayW/2-24,yy,8,t.separator,4,.5);star(c,cx+dayW/2+24,yy,8,t.separator,4,.5)});
      y=block(items,dayTitle,x,y,w,daySize,dayWeight,b.ink,"center",dayFamily)+17;
    }else if(t.motif==="indie"){
      const dw=Math.min(w,dayW+64),xx=x+(w-dw)/2,yy=y;items.push(c=>box(c,xx,yy,dw,46,"#236449",undefined,24));text(items,dayTitle,x+w/2,y+5,daySize,dayWeight,"#fff6e3","center",dayFamily);y+=60;
    }else if(t.motif==="rock"||t.motif==="soul"){
      const yy=y+daySize+2;items.push(c=>line(c,[[x,yy],[x+w,yy]],t.separator,t.motif==="rock"?4:2));
      y=block(items,dayTitle,x,y,w,daySize,dayWeight,t.motif==="rock"?"#ff6955":"#9b4f49","left",dayFamily)+12;
    }else{
      const dw=Math.min(w,dayW+50),yy=y;items.push(c=>polygon(c,[[x,yy],[x+dw+17,yy],[x+dw,yy+46],[x,yy+46]],b.dayFill));text(items,dayTitle,x+13,y+7,daySize,dayWeight,b.dayInk,"left",dayFamily);y+=63;
    }
    if(!acts.length)y=block(items,"No acts booked",x,y,w,30,700,b.ink,align)+16;
    else{
      const hsize=dense?Math.min(58,b.maxHead):b.maxHead;
      y=block(items,acts[0].name,x,y,w-10,hsize,t.titleWeight,b.ink,align,t.titleFont,!!acts[0].special,1.16)+17;
      const supporting=acts.slice(1);
      // Ticket-style panels and modern designs use two columns; editorial
      // and classic styles flow names naturally within the chosen alignment.
      if(b.columns&&supporting.length>0){
        const colGap=26,colW=(w-colGap)/2,size=dense?24:36;
        for(let k=0;k<supporting.length;k+=2){
          let yy=y;for(let i=0;i<2&&k+i<supporting.length;i++){
            const a=supporting[k+i],tx=x+i*(colW+colGap);
            yy=Math.max(yy,block(items,a.name,tx,y,colW-8,size,k<2?900:750,b.ink,align,sans,!!a.special,1.17));
          }
          y=yy+11;
        }
      }else{
        let row:PosterAct[]=[],rowWidth=0;const separator=t.motif==="rock"?"  /  ":"  •  ",family=t.motif==="classical"?t.titleFont:sans,weight=t.motif==="classical"?t.titleWeight:780,size=dense?24:t.motif==="rock"?40:small;
        const sw=measure(separator,size,weight,family);
        const flush=()=>{if(!row.length)return;let xx=align==="center"?x+(w-rowWidth)/2:x;
          for(let i=0;i<row.length;i++){const a=row[i],ww=measure(a.name,size,weight,family);text(items,a.name,xx,y,size,weight,b.ink,"left",family,!!a.special);xx+=ww;if(i<row.length-1){text(items,separator,xx,y,size,weight,t.separator,"left",family);xx+=sw}}
          y+=size*1.39;row=[];rowWidth=0};
        for(const a of supporting){const ww=measure(a.name,size,weight,family);if(ww>w-10){flush();y=block(items,a.name,x,y,w-10,size,weight,b.ink,align,family,!!a.special)+6;continue}if(row.length&&rowWidth+sw+ww>w-8)flush();rowWidth+=ww+(row.length?sw:0);row.push(a)}flush();
      }
    }
    y+=22;
    const bottom=y;
    // Genre-specific compositional blocks behind the measured lettering.
    bodyOps.push(c=>{
      const hh=bottom-start;
      switch(t.motif){
        case "pop":box(c,b.x+8,start+9,b.w,hh,"#ef3739",undefined,8);box(c,b.x,start,b.w,hh,"#fff9e6","#192247",8,3);break;
        case "electronic":box(c,b.x,start,b.w,hh,"#101e35","#41dcea",4,2);line(c,[[b.x,start+40],[b.x+16,start+24],[b.x+16,start+8]],"#b69cff",3);break;
        case "hiphop":box(c,b.x+9,start+8,b.w,hh,"#26231d",undefined,2);box(c,b.x,start,b.w,hh,"#fff2c9","#161616",2,4);break;
        case "indie":box(c,b.x,start,b.w,hh,"#f9f4df","#90b48d",30,3);break;
        case "world":box(c,b.x,start,b.w,hh,day%2?"#f6da93":"#ffedb7","#227040",4,2);rect(c,b.x,start,10,hh,day%2?"#e45135":"#e7ad35");break;
        case "soul":rect(c,b.x,start,b.w,hh,"#f9ebd7");line(c,[[b.x,bottom],[b.x+b.w,bottom]],"#b36d63",1.4);break;
        case "rock":rect(c,b.x-16,start+3,5,hh-5,"#c02126");break;
        case "country":case "classical":line(c,[[b.x+26,bottom],[b.x+b.w-26,bottom]],t.separator,1.4);break;
      }
    },...items);
    y+=t.motif==="rock"||t.motif==="soul"?26:34;
  }
  const H=Math.ceil(Math.max(790,y+102));const footerY=H-62;
  const scale=Math.min(2,4096/H,4096/W,Math.sqrt(14_000_000/(W*H)));
  canvas.width=Math.max(1,Math.floor(W*scale));canvas.height=Math.max(1,Math.floor(H*scale));
  const c=canvas.getContext("2d");if(!c)throw Error("Poster canvas unavailable.");
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);rect(c,0,0,W,H,b.bodyFill);
  for(const op of headerOps)op(c);bodyArtwork(c,t,headerH,H);for(const op of bodyOps)op(c);
  // Footer artwork is restrained; the lineup remains the most important part.
  if(t.motif==="classical"||t.motif==="country"){line(c,[[80,footerY+4],[W-80,footerY+4]],t.separator,1.5);star(c,72,footerY+28,12,t.separator,4,.48);star(c,W-72,footerY+28,12,t.separator,4,.48);c.fillStyle=b.ink}
  else if(t.motif==="soul"){rect(c,0,footerY,W,62,"#482046");c.fillStyle="#fff1d6"}
  else{rect(c,0,footerY,W,62,t.motif==="pop"?"#1644ca":t.motif==="hiphop"?"#141414":t.header);c.fillStyle=t.headline}
  c.font=font(29,900);c.textAlign=t.motif==="rock"?"left":"center";c.textBaseline="middle";c.fillText("ConcertLe",t.motif==="rock"?110:480,footerY+32);
  return {width:canvas.width,height:canvas.height};
}
