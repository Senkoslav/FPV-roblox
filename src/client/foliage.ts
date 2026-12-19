// The server keeps simple crowns for Studio, low-memory devices and experiences
// without mesh permissions. Each client builds just two shared pieces of geometry.
const assets=game.GetService("AssetService");
const world=game.GetService("Workspace");
const up=Vector3.yAxis;
function radial(a:number) { return new Vector3(math.cos(a),0,math.sin(a)); }

function canopy(pine:boolean) {
	const mesh=assets.CreateEditableMesh();
	if (!mesh) return;
	const random=new Random(pine?882:517);
	const shades=[.46,.63,.77,.94,1].map(v=>mesh.AddColor(new Color3(v,v,math.min(1,v+.034)),1));
	const point=(p:Vector3)=>mesh.AddVertex(p);
	function triangle(a:number,b:number,c:number,shade:number) {
		const id=mesh.AddTriangle(a,b,c);
		const tone=shades[shade];
		mesh.SetFaceColors(id,[tone,tone,tone]);
	}
	// Irregular, closed clumps with lighter upper facets and serrated edges.
	function tuft(center:Vector3,width:number,height:number,shade:number,angle:number) {
		const high=point(center.add(up.mul(height)));
		const low=point(center.sub(up.mul(height*.69)));
		const loop=new Array<number>();
		for(let i=0;i<7;i++) {
			const ray=radial(angle+i*math.pi*2/7);
			const v=center.add(ray.mul(width*random.NextNumber(.63,1.22))).add(up.mul(height*random.NextNumber(-.42,.39)));
			loop.push(point(v));
		}
		for(let i=0;i<7;i++) {
			const a=loop[i],b=loop[(i+1)%7];
			triangle(high,b,a,math.min(4,shade+random.NextInteger(0,1)));
			triangle(low,a,b,shade-1);
			// Sprays of smaller leaves interrupt the outline of each clump.
			const bearing=angle+i*math.pi*2/7;
			const ray=radial(bearing);
			const tip=center.add(ray.mul(width*random.NextNumber(.96,1.51)));
			const outside=point(tip.add(up.mul(height*random.NextNumber(-.52,.62))));
			const inside=point(tip.add(radial(bearing+1.57).mul(width*.25)).sub(up.mul(height*.22)));
			triangle(a,inside,outside,shade);
			triangle(a,outside,inside,shade+1);
		}
	}
	if(pine) {
		// Descending, overlapping whorls. Gaps near the tips break up the outline.
		for(let layer=0;layer<10;layer++) {
			const y=layer*.095;
			const count=11-math.floor(layer*.61);
			const span=(1-y)*.48+.034;
			for(let i=0;i<count;i++) {
				const a=i*math.pi*2/count+layer*2.39;
				const out=radial(a),across=radial(a+1.57);
				const length=span*random.NextNumber(.72,1.08);
				const start=up.mul(y+random.NextNumber(0,.068));
				const peak=point(start.add(up.mul(.17)));
				const base=point(start.sub(up.mul(.014)));
				const mid=start.add(out.mul(length*.53));
				const left=point(mid.sub(across.mul(length*.32)));
				const right=point(mid.add(across.mul(length*.35)));
				const tip=point(start.add(out.mul(length)).sub(up.mul(length*.23)));
				const tint=random.NextInteger(1,3);
				triangle(peak,right,tip,tint+1);
				triangle(peak,tip,left,tint);
				triangle(base,left,tip,0);
				triangle(base,tip,right,1);
				triangle(peak,left,base,1);
				triangle(peak,base,right,1);
			}
		}
	} else {
		tuft(Vector3.zero,.36,.38,2,0);
		for(let i=0;i<24;i++) {
			const h=random.NextNumber(-.31,.34),a=i*2.4;
			const r=math.sqrt(.13-h*h)*random.NextNumber(.62,1.09);
			const center=radial(a).mul(r).add(up.mul(h));
			const d=random.NextNumber(.138,.24);
			tuft(center,d,d*random.NextNumber(.74,1.36),h<-.13?1:h>.14?3:2,a);
		}
	}
	const prefab=assets.CreateMeshPartAsync(Content.fromObject(mesh),{CollisionFidelity:Enum.CollisionFidelity.Box});
	prefab.Anchored=true;
	prefab.CanCollide=prefab.CanTouch=prefab.CanQuery=false;
	prefab.Material=Enum.Material.LeafyGrass;
	return prefab;
}

export function woodland() {
	const front=world.WaitForChild("Front");
	const trees=new Instance("Folder");
	trees.Name="LocalCanopy";
	const [ok,templates]=pcall(()=>[canopy(false),canopy(true)]);
	if (!ok || !templates[0] || !templates[1]) {
		trees.Destroy();
		return;
	}
	const [broad,fir]=templates;
	const crowns=new Array<{part:MeshPart; summer:Color3; pine:boolean}>();
	const originals=new Array<BasePart>();
	for(const group of ["Windbreaks","No mans land"]) {
		for(const p of front.WaitForChild(group).GetChildren()) {
			const pine=p.Name==="Fir";
			if (!p.IsA("Part") || (!pine && p.Name!=="CrownLeaves")) continue;
			const part=(pine?fir:broad).Clone();
			part.Name=p.Name;
			part.Size=pine?p.Size.mul(new Vector3(1/.52,1/.64,1/.52)):p.Size;
			part.CFrame=pine?p.CFrame.mul(new CFrame(0,-part.Size.Y*.18,0)):p.CFrame;
			crowns.push({part,summer:pine?Color3.fromRGB(73,98,68):p.Color,pine});
			originals.push(p);
			if(pine) for(const child of p.GetChildren()) if(child.IsA("Part")) originals.push(child);
			part.Parent=trees;
			if(crowns.size()%90===0) task.wait();
		}
	}
	function update() {
		const winter=world.GetAttribute("Winter")===true;
		for(const {part,summer,pine} of crowns) {
			part.Transparency=winter && !pine?1:0;
			part.Color=winter && pine?Color3.fromRGB(151,168,166):summer;
		}
	}
	world.GetAttributeChangedSignal("Winter").Connect(update);
	update();
	trees.Parent=world;
	for(const p of originals) p.LocalTransparencyModifier=1;
}
