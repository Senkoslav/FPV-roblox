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
// Keep the layout RNG independent of cosmetic detail. Each cap also works on
// clients where runtime meshes are disabled or the device budget is exhausted.
function cap(g,name,at,size,color,yaw,roll) {
  const shape=part(g,name,at,size,color,"LeafyGrass",yaw,roll,decorative);
  shape.Children=[{Name:"Canopy",ClassName:"SpecialMesh",Properties:{MeshType:"Sphere"}}];
  return shape;
}
function fir(g,x,z,h,base,bearing) {
  const width=h*.62;
  const tip=cap(g,"Fir",[x,base+h*.68,z],[width*.52,h*.64,width*.52],"4b6044",bearing,0);
  for(const [scale,y] of [[.76,.46],[1,.23]]) {
    cap(tip,"Skirt",[x,base+h*y,z],[width*scale,h*.39,width*scale],"384f3b",bearing,0);
  }
}
function tree(x,z,h,bare=false) {
  const a=range(0,6.28),dx=Math.sin(a)*h*.07,dz=Math.cos(a)*h*.07;
  const bark=pick(["4b4036","a19783","655d50","534940"]);
  const deciduous=Math.abs(Math.floor(z*37+x*11))%4!==0;
  const th=range(.8,1.7);
  const local=Math.abs(x)<225 && Math.abs(z)<196;
  const pine=!bare && !deciduous;
  const darkBark=pine?"54463a":bark;
  const top=[x+dx,h*.78,z+dz];
  rod(foliage,[x,-2,z],top,th,darkBark,"Wood",{});
  if(pine) fir(foliage,x+dx*.7,z+dz*.7,h*.76,h*.29,a*57);
  if(local && darkBark==="a19783") {
    for(let i=0;i<5;i++) {
      const t=.14+i*.103+jitter()*.05;
      const center=[x+t*dx,t*(top[1]+2)-2,z+t*dz];
      part(foliage,"Birch scar",center,[.09+jitter()*.21,th*1.02,th*1.02],"594f43","Wood",a*57,86+jitter()*8,{Shape:"Cylinder",...trim});
    }
  }
  for(let i=0;i<3;i++) {
    const t=a+2.1*i,l=h*range(.09,.18);
    const xx=x+dx+l*Math.sin(t),zz=z+dz+l*Math.cos(t);
    const yy=h*(.57+i*.16);
    const base=yy-h*.22, q=(base+2)/(top[1]+2);
    if(!pine) rod(foliage,[x+dx*q,base,z+dz*q],[xx,yy,zz],th*.35,darkBark);
    if(!pine && local) {
      // Split each bough into tapering forks even after leaf fall.
      const ax=xx-(xx-x-dx*q)*.24, az=zz-(zz-z-dz*q)*.24;
      for(const sign of [-1,1]) {
        const f=t+sign*1.03;
        const tip=[xx+Math.sin(f)*l*.72,yy+h*(sign>0?.116:.072),zz+Math.cos(f)*l*.72];
        rod(foliage,[ax,yy-h*.052,az],tip,th*.144,darkBark,"Wood",trim);
        if(sign===1) rod(foliage,tip,[tip[0]+Math.sin(t)*1.6,tip[1]+2.4,tip[2]+Math.cos(t)*1.6],.085,darkBark,"Wood",trim);
      }
    }
    if(!bare) {
      const d=h*range(.24,.34);
      const tint=pick(["506438","646d37","838951","727e40","506233","485c32"]);
      const size=[d*1.6,d*range(.99,1.36),d*1.42];
      const bank=range(-19,19);
      if(!pine) cap(foliage,"CrownLeaves",[xx,yy,zz],size,tint,t*57,bank);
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
function farm(x,z,width,depth,roof,style) {
  const g=group("Shelter");
  const block=(name,px,y,pz,w,h,d,c,mat="WoodPlanks",bank=0)=>part(g,name,[x+px,y,z+pz],[w,h,d],c,mat,0,bank);
  const a=width/2,b=depth/2;
  const facade=style==="dairy"?"a3977e":style==="mill"?"854f3a":style==="store"?"5e675f":"755741";
  const metal="454841";
  const detail=(name,px,y,pz,w,h,d,c,mat="Wood",bank=0)=>
    part(g,name,[x+px,y,z+pz],[w,h,d],c,mat,0,bank,decorative);
  const ridge=12+(a+1)*.322;
  function panel(side,u,y,v,w,h,d,material) {
    const bank=-side*18;
    block("Roof",u,y,v,w,h,d,roof,material,bank);
    // Cover the outer face only. Preserve the interior material in winter.
    const snow=detail("Roof snow",u,y+(h/2+.074)/Math.cos(rad(bank)),v,w,.156,d,"d0dbe2","Snow",bank);
    snow.Properties.Transparency=1;
  }
  detail("Ridge cap",0,ridge+.4,0,1.54,.34,depth+4.4,metal,"Metal");
  // Standing seams follow the roof slopes. Clear the central doors and flight path.
  for(const side of [-1,1]) {
    const tilt=-side*18;
    const run=(a+1)*1.072;
    for(let t=-b;t<=b;t+=6)
      detail("Seam",side*(a/2+.5),12+(a+1)*.16+.46,t,run,.13,.14,metal,"Metal",tilt);
    detail("Gutter",side*(a+1.24),11.75,0,.54,.48,depth+4,metal,"CorrodedMetal");
    detail("Downpipe",side*(a+.82),5.87,side*(b-2),.42,11.86,.42,metal,"CorrodedMetal");
    detail("Foundation",side*a,.21,0,1.45,2.14,depth,"625f56","Concrete");
    detail("Window ledge",side*a,3.21,0,1.75,.28,10.4,"938475");
    const face=side*(b+.73);
    for(const f of [-1,1]) {
      detail("Bargeboard",f*(a/2+.5),12+(a+1)*.16,side*(b+2),run,1,.28,"897963","Wood",f*-18);
      const center=f*(a+5)/2;
      detail("Plinth",center,.19,side*b,a-5,2.02,1.36,"6a645b","Concrete");
      detail("Shutter",f*7.9,5,face,4.55,9.95,.31,"4d493b","WoodPlanks");
      for(const y of [1.25,8.7]) detail("Brace",f*7.9,y,face+side*.22,4.57,.49,.21,"988064");
      detail("Diagonal",f*7.9,5,face+side*.22,8,.52,.24,"8c7458","Wood",f*60);
      detail("Strut",side*a,7.23,f*5.22,1.49,8,.65,dark);
    }
    detail("Door track",0,10.26,face,21,.29,.42,metal,"Metal");
    detail("Gable vent",0,13.87,face,5.22,2.4,.29,"292924");
    for(let i=0;i<4;i++) detail("Louver",0,13+i*.55,face+side*.2,5.45,.23,.31,"918779");
  }
  if(style==="mill" || style==="dairy") {
    // Brick stacks are solid so launchAt also clears their caps.
    const u=a*.63,base=ridge-u*.32,high=style==="mill"?11:7;
    block("Chimney",u,base+high/2-1,-b*.52,3.4,high+2,3.7,"844d3b","Brick");
    block("Chimney cap",u,base+high,-b*.52,4.1,.69,4.2,"575349","Concrete");
    detail("Soot",u,base+high+.36,-b*.52,2.85,.1,2.9,"262423");
  }
  if(style==="barn" || style==="store") {
    const count=style==="barn"?2:1;
    for(let i=0;i<count;i++) {
      const t=count===1?0:(i-.5)*b;
      block("Roof vent",0,ridge+1,t,7,5,7,facade);
      for(const side of [-1,1]) {
        detail("Vent",0,ridge+1.87,t+side*3.53,5,2,.22,"302f28");
        for(let l=0;l<3;l++) detail("Louver",0,ridge+1+l*.69,t+side*3.66,5.4,.25,.25,"978263");
        panel(side,side*2,ridge+4,t,4.34,.42,8.65,"Metal");
      }
    }
  }
  for(const s of [-1,1]) {
    // Doorways on both ends and generous openings in both long walls.
    for(const f of [-1,1]) {
      block("Wall",f*(a+5)/2,6,s*b,a-5,12,1,facade);
      block("Wall",s*a,6,f*(b+5)/2,1,12,b-5,facade);
      block("Post",s*a,6,f*b,1.4,13,1.4,dark,"Wood");
      block("Post",s*5,5,f*b,1.15,10,1.4,dark,"Wood");
    }
    block("Lintel",0,11,s*b,10,2,1,dark);
    block("Sill",s*a,1.6,0,1,3.2,10,plank);
    block("Lintel",s*a,11,0,1,2.1,10,dark);
    panel(s,s*(a/2+.5),12+(a+1)*.16,0,(a+1)*1.072,.88,depth+4,"CorrodedMetal");
    block("Beam",0,12.25,s*b,width,1,1.6,dark);
    for(const f of [-1,1]) {
      // A wedge rises towards its local +Z, here towards the ridge.
      const wedge=part(g,"Gable",[x+f*a*.5,12+a*.16,z+s*b],[1,a*.32,a],facade,"WoodPlanks",f*90);
      wedge.ClassName="WedgePart";
    }
    const light=block("Bulb",0,10.6,s*(b-2),2,.35,.55,"ffd18e","Neon");
    light.Children=[{Name:"Lantern",ClassName:"PointLight",Properties:{Brightness:1.75,Range:24,Color:rgb("ffd59f")}}];
  }
  for(let i=-1;i<=1;i++) {
    const t=i*depth/4;
    block("Rafter",0,11.8,t,width,1,1,dark);
    detail("King post",0,11.8+a*.16,t,.55,a*.32,.7,dark);
    for(const side of [-1,1]) {
      detail("Knee brace",side*(a-2.65),9.46,t,6.6,.64,.65,"68523d","Wood",-side*45);
      detail("Truss",side*a*.21,11.9+a*.088,t,a*.444,.54,.67,dark,"Wood",side*22);
    }
  }
  // Opposite corners only. The line through the doors, both windows and the
  // open space around the supply crate stay clear.
  for(const s of [-1,1]) {
    const u=s*(a-4.9),v=s*(b-6.5);
    for(const f of [-1,1]) {
      const px=u+f*1.86;
      block("Crate",px,1.85,v,3.65,3.7,4.4,"896647");
      for(const rail of [-1,1]) {
        detail("Packing rail",px+rail*1.34,1.86,v,.31,3.8,4.58,"b7976d");
        detail("Batten",px,1.84,v+rail*2.24,4.56,.36,.15,"a68a62","Wood",38*s*f);
      }
    }
    if(style==="barn" || style==="dairy") {
      block("Bale",u,5,v,5.64,2.54,3.92,"b09960","Grass");
      for(const f of [-1,1]) detail("Twine",u+f*1.7,5,v,.16,2.59,3.95,"54442d");
    }
    for(let i=0;i<2;i++) {
      const dz=v-s*(4.15+i*2.6);
      part(g,"Drum",[x+u,1.81,z+dz],[3.62,2.44,2.44],i?"4a554f":"88432f","CorrodedMetal",0,90,{Shape:"Cylinder"});
      for(const y of [.23,1.1,2.52,3.46])
        part(g,"Rim",[x+u,y,z+dz],[.105,2.51,2.51],"3c3a31","Metal",0,90,{Shape:"Cylinder",...trim});
    }
  }
}
farm(34,5,52,82,"574b45","barn");
farm(-193,138,38,53,"685244","dairy");
farm(157,-189,35,47,"5c625b","store");
farm(-169,-138,46,48,"615247","mill");
// Fragments of old paddock fences. Gaps follow the tracks and stair landings.
for(const [x,z,n,turn] of [[-144,110,4,0],[-60,110,5,0],[-17,34,6,90],[81,-30,6,90],
  [137,-144,5,0],[-210,-108,4,0],[-157,158,5,0],[153,-9,4,90]]) {
  const pos=(u,y)=>turn?[x,y,z+u]:[x+u,y,z];
  for(let i=0;i<=n;i++) {
    part(land,"Fencepost",pos(i*7,1.77),[.62,4.45,.64],"554435","Wood",turn,jitter()*8-4);
    if(i===n || i===2) continue;
    for(const h of [1.32,2.74]) {
      const loose=i===1 && h>2;
      part(land,"Fence rail",pos(i*7+3.5,h-(loose?1.13:0)),[7.25,.48,.29],
        "82694e","Wood",turn,loose?-19:jitter()*4-2);
    }
  }
}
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
  fir(land,x,z,h,h*.22,360*jitter());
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
