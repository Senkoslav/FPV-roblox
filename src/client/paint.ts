// Share geometry across castings to leave room for foliage on low-budget clients.
const assets=game.GetService("AssetService");
const templates=new Map<string,MeshPart>();
const waiting=new Array<Part>();
let ready=false;
let tread:MeshPart|undefined;
export function shoeTemplate() {return tread;}

function coating() {
	const n=256, size=new Vector2(n,n);
	function map(base:number,amount:number,wear:number) {
		const image=assets.CreateEditableImage({Size:size});
		const pixels=buffer.create(n*n*4);
		for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
			const edge=math.min(x,y,n-1-x,n-1-y);
			const grain=math.noise(x*.74,y*.74,3.8);
			const stain=math.noise(x/8,y/64,1.27);
			const variation=math.clamp(math.noise(x/40,y/35,.71)*.55+grain*.78+stain*.37,-1,1);
			const chipped=math.clamp((5+grain*9+stain*7-edge)/4,0,1);
			const c=math.round(math.clamp(base+amount*variation+chipped*wear,0,1)*255);
			buffer.writeu32(pixels,(y*n+x)*4,0xff000000+c*0x010101);
		}
		image.WritePixelsBuffer(Vector2.zero,size,pixels);
		return Content.fromObject(image);
	}
	return assets.CreateSurfaceAppearanceAsync({ColorMap:map(.88,.145,.12),RoughnessMap:map(.8,.05,-.21),MetalnessMap:map(.275,.075,.48)});
}

// A single instanced, open-web cast link. Local +Y is the road-facing surface.
function makeTread() {
	const mesh=assets.CreateEditableMesh();
	const colors=[.39,.67,.91,1].map(v=>mesh.AddColor(new Color3(v,v*.97,v*.91),1));
	function box(x:number,y:number,z:number,w:number,h:number,d:number,tone:number) {
		const ids=new Array<number>();
		for(const k of [-1,1]) for(const j of [-1,1]) for(const i of [-1,1])
			ids.push(mesh.AddVertex(new Vector3(x+i*w*.5,y+j*h*.5,z+k*d*.5)));
		for(const [a,b,c,e] of [[0,2,3,1],[4,5,7,6],[1,3,7,5],[0,4,6,2],[2,6,7,3],[0,1,5,4]]) {
			const col=colors[tone];
			for(const face of [mesh.AddTriangle(ids[a],ids[b],ids[c]),mesh.AddTriangle(ids[a],ids[c],ids[e])])
				mesh.SetFaceColors(face,[col,col,col]);
		}
	}
	box(0,0,0,1.58,.12,.19,1);
	box(0,.086,0,1.62,.08,.063,3);
	for(const i of [-1,1]) {
		box(i*.73,.015,0,.135,.17,.4,2);
		box(i*.46,0,.12,.18,.12,.21,1);
		box(i*.25,0,-.12,.21,.115,.22,1);
		box(i*.47,.081,.13,.09,.056,.13,2);
		box(i*.78,0,-.21,.135,.095,.085,3);
	}
	box(0,0,.18,.19,.12,.12,0);
	const m=assets.CreateMeshPartAsync(Content.fromObject(mesh),{CollisionFidelity:Enum.CollisionFidelity.Box});
	m.Name="Shoe";
	m.Anchored=true;
	m.CanCollide=false;
	m.CanQuery=m.CanTouch=m.CastShadow=false;
	m.Material=Enum.Material.Metal;
	return m;
}

// Project a subdivided box onto a smaller box plus a sphere. Adjacent faces
// share the same analytic edge normals, while the central plates remain planar.
function bevel(size:Vector3,r:number) {
	const mesh=assets.CreateEditableMesh();
	const half=size.mul(.5), inner=half.sub(Vector3.one.mul(r));
	const axes=[Vector3.xAxis,Vector3.yAxis,Vector3.zAxis];
	const cuts=(h:number)=>[-h,-h+r*.48,-h+r,h-r,h-r*.48,h];
	for(let i=0;i<3;i++) for(const side of [-1,1]) {
		const normal=axes[i].mul(side),u=axes[(i+1)%3],v=axes[(i+2)%3].mul(side);
		const a=math.abs(half.Dot(u)),b=math.abs(half.Dot(v));
		const grid=new Array<number[]>();
		for(const y of cuts(b)) for(const x of cuts(a)) {
			const p=normal.mul(math.abs(normal.Dot(half))).add(u.mul(x)).add(v.mul(y));
			const q=new Vector3(math.clamp(p.X,-inner.X,inner.X),math.clamp(p.Y,-inner.Y,inner.Y),math.clamp(p.Z,-inner.Z,inner.Z));
			const n=p.sub(q).Unit;
			grid.push([mesh.AddVertex(q.add(n.mul(r))),mesh.AddNormal(n),mesh.AddUV(new Vector2(.5+x/(2*a),.5-y/(2*b)))]);
		}
		function tri(x:number,y:number,z:number) {
			const A=grid[x],B=grid[y],C=grid[z];
			const f=mesh.AddTriangle(A[0],B[0],C[0]);
			mesh.SetFaceNormals(f,[A[1],B[1],C[1]]);
			mesh.SetFaceUVs(f,[A[2],B[2],C[2]]);
		}
		for(let y=0;y<5;y++) for(let x=0;x<5;x++) {
			const k=y*6+x;
			tri(k,k+1,k+7);tri(k,k+7,k+6);
		}
	}
	return assets.CreateMeshPartAsync(Content.fromObject(mesh),{CollisionFidelity:Enum.CollisionFidelity.Box});
}

export function castPlate(p:Part) {
	if(!ready) {waiting.push(p);return;}
	const source=templates.get(p.Name);
	if(!source || !p.Parent) return;
	const m=source.Clone();
	m.Name=p.Name+" • bevel";
	m.Anchored=true;
	m.CanCollide=m.CanTouch=m.CanQuery=false;
	m.CFrame=p.CFrame;
	m.Size=p.Size;
	m.FindFirstChildOfClass("SurfaceAppearance")!.Color=p.Color;
	m.Parent=p.Parent;
	p.Transparency=1;
}

export function preparePaint() {
	task.spawn(()=>{
		const [ok]=pcall(()=>{
			const finish=coating();
			for(const [names,size,radius] of [
				[["Mantlet","Shield","Turret core"],new Vector3(4.78,1.92,1.38),.4],
				[["Deck","Chassis","Bin","Fender","Mudguard","Glacis","Bin lid","Brow","Cheek","Toolbox"],new Vector3(6.1,1.93,10.6),.14],
			] as const) {
				const m=bevel(size,radius);
				finish.Clone().Parent=m;
				for(const name of names) templates.set(name,m);
			}
			finish.Destroy();
			tread=makeTread();
		});
		ready=true;
		for(const p of waiting) castPlate(p);
		waiting.clear();
		if(!ok) print("[Lost Signal] Using lightweight armor finish");
	});
}
