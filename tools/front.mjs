// One stud = 28 cm. Y is up. Headings run clockwise from -Z.
// Static scenery is baked into the place, so it is editable and visible before Play.
import { mkdirSync, writeFileSync } from "node:fs";

const root = { ClassName: "Model", Children: [] };
let count = 0;
function group(Name, parent = root) {
  const model = { Name, ClassName: "Model", Children: [] };
  parent.Children.push(model);
  return model;
}
const rgb = hex => hex.match(/../g).map(v => parseInt(v, 16) / 255);
const rad = degrees => degrees * Math.PI / 180;
function part(parent, Name, pos, size, color, material = "Metal", heading = 0, bank = 0, props = {}) {
  const c = Math.cos(rad(heading)), s = Math.sin(rad(heading));
  const a = Math.cos(rad(bank)), b = Math.sin(rad(bank));
  const rotation = [c*a,-c*b,-s, b,a,0, s*a,-s*b,c].map(n => Math.abs(n) < 1e-8 ? 0 : n);
  parent.Children.push({ Name, ClassName: "Part", Properties: {
    Anchored: true, CanTouch: false, Size: size, Color: rgb(color), Material: material,
    CFrame: [...pos, ...rotation], TopSurface: "Smooth", BottomSurface: "Smooth", ...props,
  } });
  count++;
  return parent.Children.at(-1);
}
const trim = { CanCollide: false, CanQuery: false, CastShadow: false };
let seed=917349;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
const range=(min,max)=>min+random()*(max-min);
const pick=xs=>xs[Math.floor(random()*xs.length)];
const decorative={CanQuery:false,CanCollide:false};
let canopySeed = 12345;
const jitter=()=>((canopySeed=(canopySeed*48271)%2147483647)/2147483647);
const dark="413528", plank="725538", rust="75543e", sand="99835c";
const foliage=group("Windbreaks"),land=group("No mans land"),line=group("Trenches");
function rod(g,a,b,width,color,mat="Wood",props=decorative) {
  const [dx,dy,dz]=a.map((v,i)=>b[i]-v);
  part(g,"Spar",a.map((v,i)=>(v+b[i])/2),[Math.hypot(dx,dy,dz),width,width],
    color,mat,Math.atan2(dz,dx)*180/Math.PI, Math.atan2(dy,Math.hypot(dx,dz))*180/Math.PI,{Shape:"Cylinder",...props});
}
function tree(x,z,h,bare=false) {
  const a=range(0,6.28),dx=Math.sin(a)*h*.07,dz=Math.cos(a)*h*.07;
  const darkBark=pick(["4b4036","877867","655d50","534940"]);
  const deciduous=Math.abs(Math.floor(z*37+x*11))%4!==0;
  const th=range(.8,1.7);
  rod(foliage,[x,-2,z],[x+dx,h*.78,z+dz],th,darkBark,"Wood",{});
  for(let i=0;i<3;i++) {
    const t=a+2.1*i,l=h*range(.09,.18);
    const xx=x+dx+l*Math.sin(t),zz=z+dz+l*Math.cos(t);
    const yy=h*(.57+i*.16);
    rod(foliage,[x+dx*.7,yy-h*.22,z+dz*.7],[xx,yy,zz],th*.4,darkBark);
    if(deciduous && Math.abs(x)<225 && Math.abs(z)<196) {
      // Forks on the nearest trunks stay visible through winter.
      const ax=xx-(xx-x)*.24, az=zz-(zz-z)*.24;
      for(const sign of [-1,1]) {
        const f=t+sign*1.03;
        rod(foliage,[ax,yy-h*.052,az],[xx+Math.sin(f)*l*.72,yy+h*(sign>0?.116:.072),zz+Math.cos(f)*l*.72],th*.144,darkBark,"Wood",trim);
      }
    }
    if(!bare) {
      const d=h*range(.24,.34);
      const tint=pick(["455438","57633d","737849","626b36","4a5833","455635"]);
      const name=deciduous?"CrownLeaves":"Leaves";
      const cap=part(foliage,name,[xx,yy,zz],[d*1.12,d*range(.48,.84),d*.9],
        tint,"LeafyGrass",t*57,range(-19,19),decorative);
      cap.Children=[{Name:"Canopy",ClassName:"SpecialMesh",Properties:{MeshType:"Sphere"}}];
      for (let k=0;k<3;k++) {
        const az=t+2.09*k,ss=d*(.43+jitter()*.39);
        const offset=d*(.34+.23*jitter());
        const branch=part(foliage,name,[xx+offset*Math.sin(az),yy+(jitter()-.35)*d*.91,zz+offset*Math.cos(az)],
          [ss*1.35,ss*.73,ss],k===1?"718053":tint,"LeafyGrass",az*57,k*16-14,trim);
        branch.Children=cap.Children;
      }
    }
  }
}
for(const x of [-247,-137,-48,98,220]) {
  for(let z=-284;z<282;z+=range(11,17)) {
    if(Math.abs(z-68)<12 || Math.abs(z+88)<12 || (x===-137&&z>90&&z<160)) continue;
    tree(x+range(-6,6),z,range(18,42),random()<.11);
  }
}
for(let i=0;i<65;i++) {
  const x=range(-300,300), z=range(-285,285);
  if(Math.abs(x+94)<14 || Math.abs(z-68)<10 || Math.abs(z+88)<10 || Math.abs(x-34)<37) continue;
  tree(x,z,range(9,24),true);
  for(let j=0;j<3;j++)
    part(land,"Brush",[x+range(-6,6),1,z+range(-5,5)],[range(3,7),range(2,5),range(3,7)],
      pick(["5c693f","73753f","4c653a"]),"LeafyGrass",0,8,{Shape:"Ball",...trim});
}
for(let i=0;i<105;i++) {
  const t=i*.21, r=range(390,605);
  part(land,"Ridge",[r*Math.cos(t),-65,r*Math.sin(t)],[range(170,295),range(77,203),range(135,213)],
    pick(["696f4b","67734e","657256"]),"Grass",0,0,{Shape:"Ball",...trim});
}
// The terrain generator excavates each timber-lined channel between these coordinates.
const sections=[[-192,52,68,"x"],[-52,192,-88,"x"],[-121,-67,-60,"z"],[105,152,132,"x"]];
for(const [lo,hi,n,axis] of sections) {
  const across=axis==="x";
  const pos=(u,y,v)=>across?[u,y,n+v]:[n+v,y,u];
  const yaw=across?0:90;
  for(let u=lo;u<hi;u+=10) {
    const w=Math.min(hi-u,10),center=u+w/2;
    part(line,"Boardwalk",pos(center,-7.76,0),[w-.1,.5,8],plank,"WoodPlanks",yaw);
    for(const side of [-1,1]) {
      if(!across && u>-96 && u<-80) continue;
      part(line,"Shoring",pos(center,-4.4,side*5.25),[w,7.8,.54],pick([plank,dark,"66513a"]),"WoodPlanks",yaw);
      part(line,"Stake",pos(u,-3.6,side*4.82),[.55,9,.55],dark,"Wood",yaw);
      if(Math.floor((u-lo)/10)%4===1) continue;
      for(let j=0;j<3;j++)
        part(line,"Sandbag",pos(u+(j+.5)*w/3,range(.1,.46),side*6.9),[w/3-.06,1.22,2.38],
          pick([sand,"8d7955","796f51"]),"Fabric",yaw+range(-7,7),range(-6,6));
    }
  }
  for(const s of [-1,1]) for(let i=0;i<8;i++) {
    const u=(s===1?hi:lo)-s*(i*1.35+.65);
    part(line,"Step",pos(u,-.52-i*.94,0),[1.45,1.2,9],plank,"WoodPlanks",yaw);
  }
}
function farm(x,z,width,depth,roof) {
  const g=group("Shelter");
  const block=(name,px,y,pz,w,h,d,c,mat="WoodPlanks",bank=0)=>part(g,name,[x+px,y,z+pz],[w,h,d],c,mat,0,bank);
  const a=width/2,b=depth/2;
  for(const s of [-1,1]) {
    // Doorways on both ends and generous openings in both long walls.
    for(const f of [-1,1]) {
      block("Wall",f*(a+5)/2,6,s*b,a-5,12,1,plank);
      block("Wall",s*a,6,f*(b+5)/2,1,12,b-5,"635540");
      block("Post",s*a,6,f*b,1.4,13,1.4,dark,"Wood");
      block("Post",s*5,5,f*b,1.15,10,1.4,dark,"Wood");
    }
    block("Lintel",0,11,s*b,10,2,1,dark);
    block("Sill",s*a,1.6,0,1,3.2,10,plank);
    block("Lintel",s*a,11,0,1,2.1,10,dark);
    block("Roof",s*(a/2+.5),12+(a+1)*.16,0,(a+1)*1.072,.88,depth+4,roof,"CorrodedMetal",-s*18);
    block("Beam",0,12.25,s*b,width,1,1.6,dark);
    for(let i=1;i<=5;i++)
      block("Gable",0,12+i*.32*a/5,s*b,width*(1-i*.17),.32*a/5,1,plank);
    const light=block("Bulb",0,10.6,s*(b-2),2,.35,.55,"ffd18e","Neon");
    light.Children=[{Name:"Lantern",ClassName:"PointLight",Properties:{Brightness:1.75,Range:24,Color:rgb("ffd59f")}}];
  }
  for(let i=-1;i<=1;i++) block("Rafter",0,11.8,i*depth/4,width,1,1,dark);
}
farm(34,5,52,82,"574b45");
farm(-193,138,38,53,"685244");
farm(157,-189,35,47,"5c625b");
farm(-169,-138,46,48,"615247");
// Collapsed masonry, field obstacles and weathered telegraph poles.
for(const [x,z] of [[-150,37],[-79,21],[70,55],[151,-39],[-8,-134],[54,144],[227,37],[-222,-37]]) {
  for(let i=0;i<6;i++) {
    const h=range(2,10);
    part(land,"Ruin",[x+i*4,h/2,z],[4.05,h,1.62],"966f57","Brick");
    part(land,"Rubble",[x+i*4,.35,z+range(-5,5)],[3.3,1.73,2.12],"837468","Rock",range(-40,40),range(-28,28));
  }
  if(x===-150 || x===70 || x===151 || x===-8)
    part(land,"Embers",[x+7,.47,z+2],[3,.22,1.7],"bb4829","Neon",15,0,trim);
}
for (let i=0;i<94;i++) {
  const x=-330+jitter()*660,z=(i%2===0?1:-1)*(289+jitter()*55);
  const h=12+jitter()*21;
  rod(land,[x,0,z],[x,h,z],1.7,dark,"Wood",trim);
  part(land,"Leaves",[x,h,z],[20,25,20],"435635","LeafyGrass",0,0,{Shape:"Ball",...trim});
}
// Abandoned ruts, scattered piles of old tyres, low field hedges.
for (let i=0;i<62;i++) {
  const x=pick([-140,-52,94,216])+range(-4,4),z=range(-266,268);
  if (Math.abs(z-68)<14 || Math.abs(z+88)<14) continue;
  for(let n=0;n<4;n++) {
    const d=range(2,5);
    part(land,"Brush",[x+range(-2,2),1,z+n*1.93],[d,d,d],pick(["636941","696e3f","667843"]),"LeafyGrass",0,0,{Shape:"Ball",...trim});
  }
}
for (const x of [-119,119]) {
  for (let z=-240;z<250;z+=55) {
    part(land,"Pole",[x,13,z],[.86,27,.86],dark,"Wood");
    part(land,"Crossarm",[x,24.5,z],[8,.55,.55],dark,"Wood");
    for (const f of [-1,1]) {
      part(land,"Insulator",[x+3*f,25,z],[.48,1,.48],"acac96");
      if(z>195) continue;
      rod(land,[x+3*f,25,z],[x+3*f,22,z+27.5],.11,"271f1a","Metal",trim);
      rod(land,[x+3*f,22,z+27.5],[x+3*f,25,z+55],.11,"271f1a","Metal",trim);
    }
  }
}
for(const [x,z] of [[-74,101],[-108,84],[86,122],[-87,9],[20,-110],[112,-31],[126,21],[-9,-56]]) {
  for(const spin of [-48,48]) part(land,"Obstacle",[x,2.3,z],[8,.72,.72],"634b3a","CorrodedMetal",34,spin);
  part(land,"Obstacle",[x,2.3,z],[7,.72,.72],"635444","CorrodedMetal",124,0);
}
mkdirSync("build",{recursive:true});
writeFileSync("build/Front.model.json",JSON.stringify(root));
console.log("Birch Line •",count,"anchored parts");
