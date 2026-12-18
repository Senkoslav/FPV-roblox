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
const steel = "34424a", black = "1b2428", zinc = "85969a", concrete = "a39b8c";
const white = "e4dfc9", orange = "d05626", yellow = "e9ad45", ocean = "296779";
const led = "ffd899", mint = "63ffe0";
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
function detail(parent, ClassName, Name, Properties) {
  const child = { ClassName, Name, Properties };
  (parent.Children ??= []).push(child);
  return child;
}
function stencil(panel, Face, Text, ink = white) {
  const surface = detail(panel, "SurfaceGui", "Stencil", {
    Face, SizingMode:"PixelsPerStud", PixelsPerStud:12, LightInfluence:0.72, MaxDistance:280,
  });
  detail(surface, "TextLabel", "Paint", {
    Size:{UDim2:[[1,0],[1,0]]}, BackgroundTransparency:1, TextScaled:true, TextColor3:rgb(ink),
    Text, Font:"GothamBold", AutoLocalize:false,
  });
}
function downlight(panel, range, brightness) {
  detail(panel,"SurfaceLight","Sodium",{
    Face:"Bottom", Angle:116, Range:range, Brightness:brightness, Color:rgb("ffd2a0"), Shadows:false,
  });
}
function beam(g, p1, p2, width, color) {
  const [dx,dy,dz] = p2.map((v,i) => v - p1[i]);
  part(g, "Brace", p1.map((v,i) => (v + p2[i])/2), [Math.hypot(dx,dy,dz),width,width],
    color, "Metal", Math.atan2(dz,dx)*180/Math.PI, Math.atan2(dy,Math.hypot(dx,dz))*180/Math.PI);
}
function vertical(g, name, x, y, z, height, diameter, color, material = "Metal") {
  part(g, name, [x,y,z], [height,diameter,diameter], color, material, 0, 90, { Shape: "Cylinder" });
}

const quay = group("Quay");
part(quay,"Seabed", [0,-22,0], [2048,5,2048], "34494c","Slate");
part(quay,"Foundation",[0,-5,0],[610,9,570],concrete,"Concrete");
part(quay,"Tarmac",[0,-0.25,0],[610,0.5,570],"626365","Asphalt");
const paint = { ...trim, Transparency:0.18 };
for (const x of [-94,173]) {
  for (const sign of [-1,1]) {
    part(quay,"Edge",[x+sign*17,0.025,0],[0.55,0.05,525],yellow,"Concrete",0,0,paint);
    part(quay,"Bed",[x+sign*24,-0.05,0],[5.3,0.16,535],"84847c","Concrete",0,0,trim);
    part(quay,"Channel",[x+sign*24,0.035,0],[1.32,0.05,535],black,"CorrodedMetal",0,0,trim);
    part(quay,"Rail",[x+sign*24,0.07,0],[0.65,0.14,535],zinc,"Metal",0,0,trim);
    for (let z=-240; z<265; z+=40) {
      part(quay,"Joint",[x+sign*24,0.05,z],[5.25,0.03,0.13],"343938","Metal",0,0,trim);
      part(quay,"Tire wear",[x+sign*7,-0.03,z],[1.7,0.09,39.8],"393c3e","Asphalt",0,0,{...trim,Transparency:0.62});
    }
    for(const z of [-114,51,110]) {
      const shoulder = x+sign*32;
      part(quay,"Keep clear",[shoulder,-0.04,z],[9.4,0.12,35],"434648","Asphalt",0,0,trim);
      for (let j=-14;j<=14;j+=4)
        part(quay,"Hash",[shoulder,0.03,z+j],[9.7,0.05,0.91],"c9943b","Concrete",sign*35,0,paint);
    }
  }
  for (let z=-255;z<256;z+=19) part(quay,"Divider",[x,0.03,z],[0.55,0.06,9],white,"Concrete",0,0,paint);
}
// Resurfacing and expansion seams are decoration. Only the continuous tarmac can catch a prop.
for (let i=0; i<30; i++) {
  const x = (i*149%543)-271, z = (i*83%516)-258;
  part(quay,"Patch",[x,-0.04,z],[7+i%14,0.1,10+i%6],i%2?"54575b":"6a6b69","Asphalt",i%7-3,0,trim);
}
for (let z=-250; z<270; z+=50)
  part(quay,"Seam",[0,-0.03,z],[600,0.1,0.14],"393a39","Asphalt",0,0,trim);
for (const z of [-172,158]) {
  for (const side of [-1,1]) part(quay,"Lane",[30,0.04,z+side*17],[213,0.08,0.55],yellow,"SmoothPlastic",0,0,trim);
}
for (const sign of [-1,1]) {
  for (let i=-260;i<=260;i+=40) {
    vertical(quay,"Bollard",sign*300,1.35,i,2.7,3.8,black);
    vertical(quay,"Cap",sign*300,2.9,i,0.55,4.7,yellow);
    part(quay,"Fender",[i,-3,sign*286],[8,6,2],black,"Rubber");
  }
}

function gantry(x,z,h) {
  const g = group("Portal crane");
  for (const s of [-1,1]) {
    for (const end of [-1,1]) {
      const foot = [x+s*24,2,z+end*10], joint = [x+s*24,h,z+end*4];
      part(g,"Bogie",foot,[5,4,9],steel);
      part(g,"Buffer",[foot[0],2,foot[2]+end*4.6],[5,2.7,0.25],yellow);
      for (let j=-1;j<=1;j++) {
        part(g,"Danger",[foot[0]+j*1.35,2,foot[2]+end*4.75],[0.69,2.95,0.1],black,"Metal",0,-25,trim);
      }
      beam(g,foot,joint,3.2,orange);
      beam(g,[x+s*24,h-14,z+end*6],[x+s*11,h,z+end*6],1.6,orange);
    }
    part(g,"Tie",[x+s*24,9,z],[3,2,21],orange);
    part(g,"Header",[x,h,z+s*5],[82,4.5,3.5],orange);
    part(g,"Runway",[x,h+2.7,z+s*5],[83,1,1.4],steel);
    downlight(part(g,"Lamp",[x+s*17,h-2.5,z+5],[7,0.5,1.4],led,"Neon"),57,2.2);
    for (let j=-36;j<=36;j+=6) {
      part(g,"Rib",[x+j,h,z+s*6.86],[0.38,4.4,0.25],"ea733b");
      part(g,"Baluster",[x+j,h+4.2,z+s*6.7],[0.18,3.8,0.18],yellow,"Metal",0,0,trim);
    }
    for(const dy of [4.1,5.9]) part(g,"Rail",[x,h+dy,z+s*6.7],[75,0.18,0.18],yellow,"Metal",0,0,trim);
    const board=part(g,"Capacity",[x,h,z+s*7.16],[21,4.55,0.34],steel,"Metal",0,0,trim);
    stencil(board,s===1?"Back":"Front","DOCK  17");
    for (let j=-3;j<3;j++)
      beam(g,[x+j*12,h+3,z+s*5],[x+j*12+6,h+3,z-s*5],0.65,steel);
  }
  for (const shift of [-3,-1,1,3])
    part(g,"Cable",[x-12+shift,h-9,z],[0.15,18,0.15],black);
  part(g,"Spreader",[x-12,h-18,z],[13,1.7,5],yellow);
  for(const s of [-1,1]) part(g,"Lock",[x-12+s*5,h-19,z],[1.6,2.3,4],steel);
  part(g,"Trolley",[x+11,h+4.2,z],[12,3,14],steel);
  part(g,"Cab",[x+11,h-3,z],[8,8,7],yellow);
  part(g,"Window",[x+11,h-2,z],[8.2,3.4,7.3],"173846","Glass");
  for (const end of [-1,1]) {
    beam(g,[x+end*31,h+3,z],[x+end*16,h+13,z],1.2,orange);
    beam(g,[x+end*16,h+13,z],[x,h+4,z],1.2,orange);
    vertical(g,"Beacon",x+end*16,h+14,z,1.8,1.1,"ff5327","Neon");
  }
}
gantry(-94,-29,46);
gantry(173,18,53);

function warehouse(x,z,w,d,h) {
  const g = group("Assembly hall");
  // Open on both ends with a raised roof lantern.
  for (const s of [-1,1]) {
    const wall = x+s*w/2;
    part(g,"Siding",[wall,h/2,z],[2,h,d],"78878a");
    part(g,"Plinth",[wall,4,z],[2.5,8,d],concrete,"Concrete");
    part(g,"Window ribbon",[wall,h-8,z],[2.2,8,d],"28414a","Glass",0,0,{Reflectance:0.19});
    part(g,"Transom",[wall,h-8,z],[2.5,0.3,d],steel);
    for (let i=0;i<10;i++) {
      const bay = z-d/2+(i+0.5)*d/10;
      part(g,"Mullion",[wall,h-8,bay],[2.45,8,0.24],zinc);
      if (i%3===0) {
        const face = wall+s*1.4;
        const top = h-17;
        part(g,"Shutter",[face,top/2,bay],[0.25,top,12],"545e60","DiamondPlate");
        for (let j=2;j<top;j+=3)
          part(g,"Slat",[face+s*0.15,j,bay],[0.07,0.19,12],steel,"Metal",0,0,trim);
        part(g,"Canopy",[face+s*3,top,bay],[6,0.6,14],steel);
        downlight(part(g,"Strip light",[face+s*4,top-0.42,bay],[0.5,0.36,9],led,"Neon"),37,1.5);
      } else {
        for(const f of [-1,0,1])
          part(g,"Vertical seam",[wall+s*1.08,(h-7)/2,bay+f*4],[0.2,h-15,0.27],"616f72","Metal",0,0,trim);
      }
    }
    part(g,"Fascia",[wall,h-14,z],[2.5,2.2,d],orange);
    for(let i=0;i<=10;i++) part(g,"Column",[wall,h/2,z-d/2+i*d/10],[3,h,1.5],steel);
    const end = z+s*d/2;
    part(g,"Lintel",[x,h-6,end],[w,12,2],steel);
    for(const side of [-1,1]) {
      part(g,"Flank",[x+side*w*0.37,(h-12)/2,end],[w*0.26,h-12,2],"849397");
      part(g,"Door trim",[x+side*w*0.24,(h-12)/2,end],[1.3,h-12,2.4],yellow);
    }
    part(g,"Eaves",[x,h+1,end],[w+5,2,4],zinc);
  }
  part(g,"Roof",[x,h+0.5,z],[w+4,1,d+2],zinc);
  part(g,"Lantern",[x,h+3,z],[16,5,d*0.83],steel);
  part(g,"Crown",[x,h+6,z],[18,1,d*0.84],concrete);
  for (let i=-3;i<=3;i++) {
    part(g,"Rafter",[x,h-2,z+i*d/8],[w,3,1.3],steel);
    const light=part(g,"Work light",[x,h-4,z+i*d/8],[22,1.1,1.3],led,"Neon");
    if (i%2===0) downlight(light,57,3);
  }
  // Painted 17 on the loading bay.
  for (const [dx,dy,sx,sy] of [[-5,0,1.6,8],[2,3.2,7,1.6],[4,0,1.6,8]]) {
    part(g,"Stencil",[x+dx,h-6+dy,z+d/2+1.1],[sx,sy,0.16],white,"SmoothPlastic",0,0,trim);
  }
}
warehouse(34,-17,112,148,49);
warehouse(-233,133,85,157,38);

let tankNumber = 0;
function tank(x,z,h,d) {
  const g = group("Fuel tank");
  vertical(g,"Foot",x,1.5,z,3,d+3,concrete,"Concrete");
  vertical(g,"Shell",x,h/2+2,z,h,d,"c7c7b9");
  for(const f of [0.18,0.81,1]) vertical(g,"Band",x,h*f+2,z,1.2,d+0.6,steel);
  vertical(g,"Warning",x,h*0.68+2,z,3,d+0.25,orange);
  vertical(g,"Vent",x,h+4,z,4,d*0.25,zinc);
  const radius=d/2;
  for(let j=0;j<12;j++) {
    const yaw=30*j, r=radius-1.6;
    const rx=x-r*Math.sin(rad(yaw)), rz=z+r*Math.cos(rad(yaw));
    part(g,"Post",[rx,h+4.1,rz],[0.2,3.7,0.2],steel,"Metal",0,0,trim);
    const mid=rad(yaw+15), apothem=r*Math.cos(rad(15));
    part(g,"Guard",[x-apothem*Math.sin(mid),h+5.9,z+apothem*Math.cos(mid)],
      [2*r*Math.sin(rad(15))+0.12,0.23,0.23],yellow,"Metal",yaw+15,0,trim);
  }
  const yaw=x<0?-42:42;
  const panel = part(g,"Tank ID",[x-(radius+0.1)*Math.sin(rad(yaw)),h*0.48+2,z+(radius+0.1)*Math.cos(rad(yaw))],
    [d*0.39,h*0.19,0.34], "c7c7b9","Metal",yaw,0,trim);
  stencil(panel,"Back","TK-0"+(++tankNumber),steel);
  const side=x<0?1:-1;
  vertical(g,"Riser",x+side*(radius+1),h/2,z,h,1.35,"755347","CorrodedMetal");
  for (const y of [5,h/2,h-3]) vertical(g,"Flange",x+side*(radius+1),y,z,0.55,2.2,zinc);
  part(g,"Intake",[x+side*(radius-1.5),h,z],[6,1.35,1.35],zinc,"Metal",0,0,{Shape:"Cylinder"});
  for(const side of [-1,1]) vertical(g,"Ladder",x+side*1.35,h/2+2,z+d/2+0.7,h+4,0.36,steel);
  for(let y=2;y<h+3;y+=3) part(g,"Step",[x,y,z+d/2+0.7],[3,0.3,0.4],steel);
}
for(const x of [-223,-166]) for(const z of [-141,-81,-21]) tank(x,z,x===-166?43:53,45);
for(const x of [242,278]) tank(x,-135,34,32);
function stack(x,z,h) {
  const g = group("Stack");
  vertical(g,"Base",x,10,z,20,20,concrete,"Concrete");
  vertical(g,"Flue",x,h/2,z,h,13,"af644b","Brick");
  for (let i=0;i<5;i++) vertical(g,"Daymark",x,h-5-i*10,z,10,13.2,i%2?white:orange);
  for(const y of [26,h-52,h]) vertical(g,"Walkway",x,y,z,1.4,16,steel);
  part(g,"Outlet",[x,h+0.75,z],[7,0.1,7],black,"Metal",0,0,trim);
  vertical(g,"Beacon",x+7,h+2,z,3,1.25,"ff4725","Neon");
}
stack(-191,-229,149);
stack(-224,-229,122);
stack(232,230,112);

function container(x,z,level,color) {
  const g = group("Freight");
  const y = 5+level*10;
  part(g,"Shell",[x,y,z],[10,10,28],color);
  for(const side of [-1,1]) {
    part(g,"Door",[x,y,z+side*14.07],[9.3,9.3,0.18],color);
    part(g,"Seal",[x,y,z+side*14.2],[0.17,9.4,0.1],black,"Rubber",0,0,trim);
    for (const f of [-1,1]) {
      part(g,"Latch",[x+f*2.7,y,z+side*14.3],[0.21,9,0.3],zinc);
      part(g,"Lock",[x+f*2.1,y-2,z+side*14.5],[1.5,0.32,0.21],steel,"Metal",0,0,trim);
    }
    const id = part(g,"Serial",[x+1.39,y+2.6,z+side*14.23],[2.1,1.38,0.13],"e4d7b6","Metal",0,0,trim);
    stencil(id,side===1?"Back":"Front","LSU\n"+(1000+Math.abs(x*13+z+level)),black);
    for (let i=-12;i<=12;i+=2.4) part(g,"Ridge",[x+side*5,y,z+i],[0.42,9.3,0.68],color,"Metal",0,0,trim);
    const owner=part(g,"Mark",[x+side*5.23,y+0.8,z],[0.09,3.7,20],color,"Metal",0,0,trim);
    stencil(owner,side===1?"Right":"Left",level===1?"LINE  /  17":"NORTHLINE");
    part(g,"Corner",[x+side*5,y,z+13.8],[0.44,9.95,0.7],steel);
    part(g,"Corner",[x+side*5,y,z-13.8],[0.44,9.95,0.7],steel);
    for(const dy of [-4.7,4.7])
      part(g,"Frame",[x+side*5,y+dy,z],[0.47,0.49,27.2],color,"CorrodedMetal",0,0,trim);
  }
}
const paints = ["aa482c", ocean, "bf7c2d", "425a68", "7c928d"];
for(const [x,z,n] of [[-53,55,2],[-42,55,1],[-51,-99,1],[-145,45,2],[-155,78,1],
  [123,-65,2],[134,-65,1],[113,59,1],[115,90,2],[83,108,1],[16,104,1],
  [-50,-232,2],[113,-229,2],[124,-229,1],[-108,229,1],[36,238,2],[47,238,1],
  [246,31,2],[257,31,1],[246,-2,1],[234,83,2]]) {
  for(let j=0;j<n;j++) container(x,z,j,paints[Math.abs(x+z+j)%paints.length]);
}
for(const [x,z] of [[-135,95],[-134,-180],[139,125],[221,-76],[106,-127],[-30,125]]) {
  const g = group("Floodlight");
  vertical(g,"Mast",x,25,z,50,1,steel);
  part(g,"Housing",[x,50,z],[11,4,2],steel);
  downlight(g.Children.at(-1),60,2.5);
  for(const s of [-1,1]) for(const dx of [-3,0,3]) part(g,"Light",[x+dx,50,z+s],[2.5,3,0.3],led,"Neon");
}

// A distant, deterministic skyline beyond the flight boundary.
const shore = group("Across the channel");
const backdrop = { CanCollide: false, CanQuery: false, CastShadow: false };
for(let i=0;i<52;i++){
  const t = i*2*Math.PI/52, h = 22+(i*83%61), d = 690+(i*97%116);
  const x = Math.sin(t)*d, z = Math.cos(t)*d;
  const heading = -t*180/Math.PI;
  part(shore,"Mill",[x,h/2-7,z],[96,h,85],i%3?"78838a":"596773","Concrete",heading,0,backdrop);
  part(shore,"Eave",[x,h-7,z],[99,3,88],steel,"Metal",heading,0,backdrop);
  part(shore,"Roof vent",[x,h-2,z],[50,8,27],"687a80","Metal",heading,0,backdrop);
  for (let y=12; y<h-9; y+=14) {
    part(shore,"Louvres",[x,y,z],[91,5,85.5],i%7===2?concrete:steel,"Metal",heading,0,backdrop);
  }
  if(i%4===0) {
    vertical(shore,"Flue",x+17,h+22,z,60,8,"7d6660","Brick");
    vertical(shore,"Cowl",x+17,h+52,z,3,9,steel);
    vertical(shore,"Flue",x-3,h+14,z,44,7,"89706b","Brick");
  }
}

for(const x of [-223,-166]) {
  const g = group("Pipe rack");
  const y = x===-223 ? 42 : 31;
  for (const z of [-111,-51]) {
    part(g,"Catwalk",[x,y,z],[7,1,25],steel);
    for(const side of [-1,1]) {
      part(g,"Pipe",[x+side*2,y-3,z],[26,2,2],side>0?orange:zinc,"Metal",90,0,{Shape:"Cylinder"});
      part(g,"Rail",[x+side*3.4,y+3.4,z],[0.2,0.2,24],yellow);
      for(const offset of [-9,0,9]) part(g,"Baluster",[x+side*3.4,y+1.6,z+offset],[0.2,3.4,0.2],yellow);
    }
  }
}
for(const side of [-1,1]) {
  const g = group("Breakwater");
  part(g,"Pier",[0,-6,side*595],[1300,13,52],zinc,"Concrete",0,0,backdrop);
  for(let i=-3;i<=3;i++) {
    const x = i*170 + 30, z = side*595;
    part(g,"Mast",[x,41,z],[8,82,8],"87554a","Metal",0,0,backdrop);
    part(g,"Jib",[x+24,61,z],[111,5,6],orange,"Metal",0,0,backdrop);
    part(g,"Counterweight",[x-24,56,z],[15,8,11],steel,"Metal",0,0,backdrop);
    beam(g,[x,80,z],[x+77,64,z],1,steel);
    beam(g,[x,80,z],[x-29,64,z],1,steel);
  }
}

const gates = group("Gates");
const track = [
  [-94,12,65,0],[-94,12,-90,12],[-48,15,-172,60],[90,16,-172,112],
  [173,14,-90,157],[173,12,60,198],[100,15,155,248],[-35,14,165,300]
];
for(const [index,[x,y,z,heading]] of track.entries()){
  const gate = group(String(index+1), gates);
  const c = Math.cos(rad(heading)), s = Math.sin(rad(heading));
  const at = (u,v,w=0) => [x+c*u-s*w,y+v,z+s*u+c*w];
  const rail = (name,p,sz,col,mat="Metal") => part(gate,name,p,sz,col,mat,heading);
  // The frame's local +Z is the entry side. Trigger dimensions are the clear opening.
  part(gate,"Opening",at(0,0),[26,18,0.1],white,"SmoothPlastic",heading,0,{ ...trim, Transparency: 1 });
  for (const side of [-1,1]) {
    rail("Foot",at(side*13.9,-y+0.75),[5.2,1.5,5.2],black);
    rail("Post",at(side*13.9,(10-y)/2),[1.8,y+10,1.9],steel);
    rail("Crossbar",at(0,side*9.85),[26,1.7,1.9],steel);
    rail("Strip",at(side*13.82,0,1),[0.95,18,0.14],index===0?mint:yellow,"Neon");
    const strip=rail("Strip",at(0,side*9.8,1),[26,0.86,0.14],index===0?mint:yellow,"Neon");
    if(side===-1) detail(strip,"SurfaceLight","Spill",{
      Face:"Bottom", Angle:135, Range:11, Brightness:1.55, Color:rgb(mint), Enabled:index===0,
    });
    for(const s of [-1,1]) rail("Collar",at(side*13.9,s*9.85),[2.2,2.1,2.2],white);
    for(let j=0;j<3;j++) {
      const p=at(side*3,-y+0.12,12+j*4);
      part(gate,"Arrow",p,[7.1,0.09,1.1],white,"SmoothPlastic",heading+side*27,0,trim);
    }
  }
}

mkdirSync("build",{recursive:true});
writeFileSync("build/Dock17.model.json",JSON.stringify(root));
console.log("Dock 17 •",count,"anchored parts •",track.length,"gates");
