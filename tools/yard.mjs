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
const steel = "263845", black = "15222b", zinc = "85969a", concrete = "a39b8c";
const white = "ece6ce", orange = "ea5623", yellow = "f9b439", ocean = "226474";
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
}
const trim = { CanCollide: false, CanQuery: false, CastShadow: false };
function beam(g, p1, p2, width, color) {
  const [dx,dy,dz] = p2.map((v,i) => v - p1[i]);
  part(g, "Brace", p1.map((v,i) => (v + p2[i])/2), [Math.hypot(dx,dy,dz),width,width],
    color, "Metal", Math.atan2(dz,dx)*180/Math.PI, Math.atan2(dy,Math.hypot(dx,dz))*180/Math.PI);
}
function vertical(g, name, x, y, z, height, diameter, color, material = "Metal") {
  part(g, name, [x,y,z], [height,diameter,diameter], color, material, 0, 90, { Shape: "Cylinder" });
}

const quay = group("Quay");
part(quay,"Harbour", [0,-9,0], [1950,5,1950], "305865","Glass");
part(quay,"Foundation",[0,-5,0],[610,9,570],concrete,"Concrete");
part(quay,"Tarmac",[0,-0.25,0],[610,0.5,570],"51565a","Asphalt");
for (const x of [-94,173]) {
  for (const sign of [-1,1]) {
    part(quay,"Edge",[x+sign*17,0.025,0],[0.44,0.05,525],yellow,"SmoothPlastic",0,0,trim);
    part(quay,"Rail",[x+sign*24,0.07,0],[0.65,0.14,535],zinc,"Metal",0,0,trim);
  }
  for (let z=-255;z<256;z+=19) part(quay,"Divider",[x,0.03,z],[0.55,0.06,9],white,"SmoothPlastic",0,0,trim);
}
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
      beam(g,foot,joint,3.2,orange);
      beam(g,[x+s*24,h-14,z+end*6],[x+s*11,h,z+end*6],1.6,orange);
    }
    part(g,"Tie",[x+s*24,9,z],[3,2,21],orange);
    part(g,"Header",[x,h,z+s*5],[82,4.5,3.5],orange);
    part(g,"Runway",[x,h+2.7,z+s*5],[83,1,1.4],steel);
    part(g,"Lamp",[x+s*17,h-2.5,z+5],[7,0.5,1.4],led,"Neon");
    for (let j=-36;j<=36;j+=6) part(g,"Rib",[x+j,h,z+s*6.86],[0.38,4.4,0.25],"f67c3c");
  }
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
    part(g,"Siding",[wall,h/2,z],[2,h,d],"667c80");
    part(g,"Plinth",[wall,4,z],[2.5,8,d],concrete,"Concrete");
    part(g,"Window ribbon",[wall,h-8,z],[2.2,8,d],"28414a","Glass");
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
    part(g,"Work light",[x,h-4,z+i*d/8],[22,1.1,1.3],led,"Neon");
  }
  // Painted 17 on the loading bay.
  for (const [dx,dy,sx,sy] of [[-5,0,1.6,8],[2,3.2,7,1.6],[4,0,1.6,8]]) {
    part(g,"Stencil",[x+dx,h-6+dy,z+d/2+1.1],[sx,sy,0.16],white,"SmoothPlastic",0,0,trim);
  }
}
warehouse(34,-17,112,148,49);
warehouse(-233,133,85,157,38);

function tank(x,z,h,d) {
  const g = group("Fuel tank");
  vertical(g,"Foot",x,1.5,z,3,d+3,concrete,"Concrete");
  vertical(g,"Shell",x,h/2+2,z,h,d,"c7c7b9");
  for(const f of [0.18,0.81,1]) vertical(g,"Band",x,h*f+2,z,1.2,d+0.6,steel);
  vertical(g,"Warning",x,h*0.68+2,z,3,d+0.25,orange);
  vertical(g,"Vent",x,h+4,z,4,d*0.25,zinc);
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
  vertical(g,"Beacon",x,h+2,z,3,2,"ff4725","Neon");
}
stack(-191,-229,149);
stack(-224,-229,122);
stack(232,230,112);

function container(x,z,level,color) {
  const g = group("Freight");
  const y = 5+level*10;
  part(g,"Shell",[x,y,z],[10,10,28],color);
  for(const side of [-1,1]) {
    part(g,"Door",[x,y,z+side*14.07],[9,9,0.18],steel);
    for (const f of [-1,1]) part(g,"Latch",[x+f*2.7,y,z+side*14.3],[0.34,8.5,0.4],zinc);
    for (let i=-11;i<14;i+=4) part(g,"Ridge",[x+side*5,y,z+i],[0.42,9.3,0.68],color);
    part(g,"ID",[x+side*5.25,y+1.9,z+8],[0.1,2.4,4],white,"SmoothPlastic",0,0,trim);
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
    rail("Strip",at(0,side*9.8,1),[26,0.86,0.14],index===0?mint:yellow,"Neon");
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
