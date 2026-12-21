import { castPlate, preparePaint, shoeTemplate } from "./paint";
import { fittings } from "./fittings";
import { armorConfig } from "../shared/armor";
// Cosmetic parts stay local and never participate in hit tests.
const world=game.GetService("Workspace");
const steel="464341",rubber="272524",edge="85827b";
const vertical=CFrame.Angles(0,0,math.pi/2),along=CFrame.Angles(0,math.pi/2,0);

function build(team:number) {
	const root=new Instance("Model");
	root.Name="Tiger I";
	function group(name:string) {
		const m=new Instance("Model");
		m.Name=name;
		m.Parent=root;
		return m;
	}
	const hull=group("hull"),tower=group("turret"),mount=group("gun_mantlet"),tube=group("barrel");
	const tracks=[group("track_left"),group("track_right")];
	const links=new Array<{part:BasePart,i:number,s:number}>();
	const wheels=new Array<{part:Part,i:number,axis:CFrame,offset:CFrame}>();
	const faults=new Array<ParticleEmitter>();
	const paint=team===1?"999c9b":"b3a28a", shade=team===1?"737778":"8a7966";
	const band=team===1?"487fa0":"a55442";
	function part(model:Model,name:string,color:string,x:number,y:number,z:number,w:number,h:number,d:number,rot=CFrame.identity,round=false) {
		const p=new Instance("Part");
		p.Name=name;
		p.Anchored=true;
		p.CanCollide=p.CanTouch=p.CanQuery=false;
		p.Material=Enum.Material.Metal;
		p.CastShadow=w*h*d>.08;
		p.Color=Color3.fromHex(color);
		if(round) p.Shape=Enum.PartType.Cylinder;
		p.Size=new Vector3(w,h,d);
		p.CFrame=new CFrame(x,y,z).mul(rot);
		p.Parent=model;
		if(name==="Mantlet" || name==="Shield" || name==="Deck" || name==="Chassis" || name==="Bin" || name==="Turret core" ||
			name==="Fender" || name==="Mudguard" || name==="Glacis" || name==="Bin lid" || name==="Brow" || name==="Cheek" || name==="Toolbox") castPlate(p);
		return p;
	}
	function lid(parent:Model,x:number,y:number,z:number,r:number,h:number,color:string) {
		return part(parent,"Plate",color,x,y,z,h,r,r,vertical,true);
	}
	function barrel(z:number,l:number,d:number,color:string) {
		return part(tube,"Tube",color,0,0,z+2.14,l,d,d,along,true);
	}
	hull.PrimaryPart=part(hull,"Chassis",shade,0,0,0,6.1,1.93,10.6);
	part(hull,"Deck",paint,0,.7,0,8.15,1.02,10.9);
	part(hull,"Glacis",paint,0,.03,-5.27,6.04,.62,1.09,CFrame.Angles(.53,0,0));
	part(hull,"Visor",shade,-1.7,.74,-5.49,1.37,.57,.24);
	part(hull,"Triplex","29383e",-1.7,.77,-5.625,1.05,.13,.06).Material=Enum.Material.Glass;
	part(hull,"Brow",paint,-1.7,.99,-5.62,1.5,.16,.28);
	part(hull,"Port",shade,1.84,.71,-5.51,.7,.74,.74,along).Shape=Enum.PartType.Ball;
	part(hull,"Port",steel,1.84,.71,-5.79,.5,.18,.18,along,true);
	part(hull,"Spare links",rubber,0,-.31,-5.66,4.7,.66,.24);
	for(let n=-5;n<=5;n++) {
		part(hull,"Link",steel,.41*n,-.31,-5.84,.27,.67,.13);
		part(hull,"Link ridge",edge,.41*n,-.31,-5.93,.085,.69,.065);
		part(hull,"Pin",shade,.41*n,-.05,-5.97,.11,.11,.11,along,true);
	}
	for(const i of [-1,1]) {
		const track=tracks[i<0?0:1];
		const bed=part(track,"Track bed",rubber,i*3.55,-.58,0,1.28,1.85,10.3);
		track.PrimaryPart=bed;
		bed.PivotOffset=bed.CFrame.Inverse();
		const smoke=new Instance("ParticleEmitter");
		smoke.Texture="rbxasset://textures/particles/smoke_main.dds";
		smoke.Color=new ColorSequence(Color3.fromRGB(102,90,77),Color3.fromRGB(35,34,32));
		smoke.Size=new NumberSequence(.6,2.1);
		smoke.Transparency=new NumberSequence(.32,1);
		smoke.Lifetime=new NumberRange(.4,.85);
		smoke.Speed=new NumberRange(2,5);
		smoke.Rate=15;
		smoke.Enabled=false;
		smoke.Parent=bed;
		faults.push(smoke);
		part(hull,"Weld",edge,i*3.99,1.23,0,.065,.05,10.56);
		lid(hull,1.6*i,1.25,-3.85,1.57,.14,shade);
		part(hull,"Hatch grip",steel,1.6*i,1.38,-3.85,.61,.12,.1);
		part(hull,"Lamp guard",shade,i*3.28,1.43,-4.75,.48,.48,.48,along,true);
		part(hull,"Headlamp","c5bea1",i*3.28,1.43,-5.01,.06,.37,.37,along,true).Material=Enum.Material.Glass;
		for(const j of [-1,1]) {
			part(hull,"Tow lug",edge,i*2.72+j*.16,-.28,-5.68,.14,.53,.78);
			part(hull,"Tow pin",steel,i*2.72,-.29,-6,.62,.18,.18,CFrame.identity,true);
		}
		for(const j of [-1,1]) {
			part(track,"Belt",rubber,i*3.55,-.46,j*4.86,1.33,1.94,1.94,CFrame.identity,true);
		}
		for(let k=0;k<52;k++) {
			const color=k%7===0?"aa9677":k%3===0?"786953":"6a6862";
			links.push({part:part(track,"Shoe",color,i*3.57,0,0,1.54,.15,.41),i,s:k/52});
		}
		for(let k=0;k<10;k++) {
			const z=-4.86+k*1.08, outer=k===0 || k===9;
			const x=4.18+(k%2)*.13, y=outer?-.45:-.65;
			part(track,"Rim",rubber,i*x,y,z,.19,1.73,1.73,CFrame.identity,true);
			part(track,"Wheel",k%2===0?shade:paint,i*(x+.1),y,z,.14,1.47,1.47,CFrame.identity,true);
			part(track,"Axle",outer?steel:edge,i*(x+.21),y,z,.21,.56,.56,CFrame.identity,true);
			const axis=new CFrame(i*(x+.19),y,z);
			function spin(p:Part) {wheels.push({part:p,i,axis,offset:axis.ToObjectSpace(p.CFrame)});}
			part(track,"Sealed bearing",shade,i*(x+.34),y,z,.07,.36,.36,CFrame.identity,true);
			part(track,"Hub cap",steel,i*(x+.39),y,z,.06,.17,.17,CFrame.identity,true);
			if(!outer) for(let n=0;n<6;n++) {
				const a=n*math.pi/3;
				spin(part(track,"Wheel bolt",n===0?edge:steel,i*(x+.2),y+.51*math.sin(a),z+.51*math.cos(a),.08,.104,.104,CFrame.identity,true));
			}
			if(k===0) for(let n=0;n<14;n++) {
				const a=n*math.pi/7;
				spin(part(track,"Tooth",edge,i*x,y+.87*math.cos(a),z+.87*math.sin(a),.38,.22,.18,CFrame.Angles(a,0,0)));
			}
			if(outer) for(let n=0;n<8;n++) {
				const a=n*math.pi/4;
				spin(part(track,"Bolt",steel,i*(x+.19),y+.54*math.sin(a),z+.54*math.cos(a),.08,.17,.17,CFrame.identity,true));
			}
		}
		for(let k=-2;k<=2;k++) {
			part(hull,"Fender",k===-2?shade:paint,4.22*i,.58,2.18*k,.35,.63,2.13,CFrame.Angles(0,0,i*.16));
			part(hull,"Lip",edge,4.27*i,.89,2.18*k,.41,.075,2.14);
			for(const j of [-1,1]) part(hull,"Rivet",steel,4.415*i,.65,2.18*k+j*.82,.06,.105,.105,CFrame.identity,true);
		}
		part(hull,"Mudguard",paint,3.54*i,.57,-5.66,1.74,.12,1.41,CFrame.Angles(-.31,0,0));
		part(hull,"Tow cable",steel,3.52*i,1.32,-.4,.15,.15,8.4);
		part(hull,"Exhaust",steel,i*1.54,.48,5.63,2.42,.54,.54,vertical,true);
		part(hull,"Heat shield",shade,i*1.54,.13,5.68,1.8,.87,.87,vertical,true);
		part(hull,"Cap",steel,i*1.54,1.81,5.63,.12,.8,.8,vertical,true);
		for(let k=0;k<8;k++) part(hull,"Louver",steel,i*1.84,1.24,3.49+k*.23,2.25,.09,.13);
	}
	lid(hull,0,1.23,0,5.4,.24,steel);
	tower.PrimaryPart=part(tower,"Turret core",paint,0,0,0,4.14,1.89,3.26);
	lid(tower,0,0,.18,5.32,1.93,paint);
	lid(tower,0,.98,.18,5.38,.13,shade);
	part(tower,"Bin",shade,0,.18,2.71,4.04,1.44,1.03);
	part(tower,"Bin lid",paint,0,.96,2.71,4.13,.14,1.1);
	lid(tower,-1.05,1.24,.71,1.93,.41,paint);
	lid(tower,-1.05,1.51,.71,1.8,.19,steel);
	lid(tower,-1.05,1.66,.71,1.92,.17,shade);
	lid(tower,1.05,1.12,-.35,1.48,.14,paint);
	for(let k=0;k<8;k++) {
		const a=k*math.pi/4;
		part(tower,"Vision block","354c52",-1.05+.9*math.sin(a),1.48,.71+.9*math.cos(a),.42,.16,.14,CFrame.Angles(0,a,0)).Material=Enum.Material.Glass;
	}
	mount.PrimaryPart=part(mount,"Mantlet",paint,0,0,0,4.78,1.92,1.38);
	part(mount,"Shield",paint,0,0,-.65,4.16,1.51,.48);
	for(const i of [-1,1]) {
		part(tower,"ID band",band,i*2.59,.04,.05,.18,.17,1.24);
		part(tower,"Lift ring",steel,i*1.84,1.13,-1.04,.17,.34,.3);
		for(const y of [-.54,.54]) part(mount,"Bolt",edge,i*1.79,y,-.92,.12,.14,.14,along,true);
		for(let j=0;j<3;j++) {
			const rot=CFrame.Angles(.94,-i*.38,0).mul(along);
			const can=part(tower,"Smoke launcher",shade,i*2.52,.62,-1.24+j*.35,.83,.3,.3,rot,true);
			part(tower,"Launcher recess",rubber,0,0,0,.03,.225,.225,rot,true).CFrame=can.CFrame.mul(new CFrame(.42,0,0));
		}
	}
	tube.PrimaryPart=barrel(-3.31,1.03,1.16,paint);
	tube.PrimaryPart.PivotOffset=tube.PrimaryPart.CFrame.Inverse();
	barrel(-4.52,2.63,.61,paint);
	barrel(-7.09,3.06,.43,shade);
	barrel(-5.84,.38,.54,edge);
	barrel(-8.43,.2,.57,steel);
	barrel(-8.57,.14,.76,shade);
	barrel(-9.2,.18,.76,shade);
	barrel(-9.34,.14,.57,edge);
	barrel(-9.42,.045,.36,rubber);
	for(const sign of [-1,1]) for(let k=-3;k<=3;k++) {
		const a=k*.26;
		part(tube,"Brake web",shade,sign*.34*math.sin(a),sign*.34*math.cos(a),-6.75,.108,.085,.59,CFrame.Angles(0,0,-a));
	}
	fittings(hull,tower,mount,tube,paint,shade,part);
	return {root,hull,tower,mount,tube,tracks,links,wheels,faults,left:0,right:0,last:undefined as CFrame|undefined,updated:0};
}

const straight=9.72,radius=1.01,arc=math.pi*radius,loop=2*(straight+arc);
function belt(i:number,distance:number,broken:boolean) {
	const s=distance%loop;
	let z=0,y=0,a=0;
	if(s<straight) {z=4.86-s;y=radius;}
	else if(s<straight+arc) {
		a=-(s-straight)/radius;
		z=-4.86+radius*math.sin(a);y=radius*math.cos(a);
	} else if(s<2*straight+arc) {
		z=-4.86+s-straight-arc;y=-radius;a=math.pi;
	} else {
		a=math.pi-(s-2*straight-arc)/radius;
		z=4.86+radius*math.sin(a);y=radius*math.cos(a);
	}
	const sag=broken && s<straight?math.sin(s/straight*math.pi):0;
	return new CFrame(i*(3.57+sag*.59),y-.5-sag*.7,z).mul(CFrame.Angles(a,0,sag*.35));
}
type Art=ReturnType<typeof build>;
function runningGear(art:Art,pose:CFrame,now:number,broken:boolean,near:boolean) {
	const last=art.last;
	const moved=!last || !last.FuzzyEq(pose,.0001);
	if(last && moved) {
		const delta=last.ToObjectSpace(pose);
		const angle=math.atan2(-delta.LookVector.X,-delta.LookVector.Z);
		art.left+=-delta.Z-3.57*angle;
		art.right+=-delta.Z+3.57*angle;
	}
	art.last=pose;
	if(moved) {
		art.hull.PivotTo(pose);
		for(const track of art.tracks) track.PivotTo(pose);
	}
	if(last && (!moved && !broken || now-art.updated<(near?1/30:1/8))) return;
	art.updated=now;
	const parts=new Array<BasePart>(),frames=new Array<CFrame>();
	for(const link of art.links) {
		const left=link.i<0;
		parts.push(link.part);
		frames.push(pose.mul(belt(link.i,loop*link.s+(left?art.left:art.right),art.faults[left?0:1].Enabled)));
	}
	if(near) for(const wheel of art.wheels) {
		parts.push(wheel.part);
		frames.push(pose.mul(wheel.axis).mul(CFrame.Angles(-(wheel.i<0?art.left:art.right)/.87,0,0)).mul(wheel.offset));
	}
	world.BulkMoveTo(parts,frames,Enum.BulkMoveMode.FireCFrameChanged);
}
export function watchTanks() {
	preparePaint();
	const visuals=new Map<Model,ReturnType<typeof build>>();
	function attach(obj:Instance) {
		if(!obj.IsA("Model") || obj.GetAttribute("TankTeam")===undefined || visuals.has(obj)) return;
		const art=build(obj.GetAttribute("TankTeam") as number);
		visuals.set(obj,art);
		function hide(p:Instance) {
			if(p.IsA("BasePart")) p.LocalTransparencyModifier=1;
		}
		for(const p of obj.GetDescendants()) hide(p);
		obj.DescendantAdded.Connect(hide);
	}
	world.ChildAdded.Connect(attach);
	for(const obj of world.GetChildren()) attach(obj);
	world.ChildRemoved.Connect(obj=>{
		if(!obj.IsA("Model")) return;
		const art=visuals.get(obj);
		if(art) {art.root.Destroy();visuals.delete(obj);}
	});
	game.GetService("RunService").PreRender.Connect(dt=>{
		const now=world.GetServerTimeNow();
		const camera=world.CurrentCamera;
		for(const [obj,art] of visuals) {
			const turret=obj.FindFirstChild("turret");
			const ring=turret?.FindFirstChild("Ring") as BasePart|undefined;
			const gun=turret?.FindFirstChild("gun_mantlet")?.FindFirstChild("Mantlet") as BasePart|undefined;
			const hull=obj.FindFirstChild("Hull") as BasePart|undefined;
			if(!ring || !hull || !gun) continue;
			const shoe=shoeTemplate();
			if(shoe && art.links[0].part.IsA("Part")) {
				for(const link of art.links) {
					const original=link.part,model=shoe.Clone();
					model.CFrame=original.CFrame;
					model.Color=original.Color;
					model.Parent=original.Parent;
					link.part=model;
					original.Destroy();
				}
			}
			const alpha=art.last?1-math.exp(-28*dt):1;
			const pose=art.last?.Lerp(hull.CFrame,alpha)??hull.CFrame;
			let changed=false;
			const repair=((obj.GetAttribute("RepairAt") as number|undefined)??0)>now;
			for(let i=0;i<2;i++) {
				const effect=art.faults[i];
				const active=repair && obj.GetAttribute(i===0?"LeftDown":"RightDown")===true;
				if(effect.Enabled!==active) {
					effect.Enabled=active;
					if(!active) effect.Clear();
					changed=true;
				}
			}
			if(changed) art.updated=0;
			runningGear(art,pose,now,changed,!!camera && camera.CFrame.Position.sub(pose.Position).Magnitude<130);
			const mount=art.mount.GetPivot().Lerp(gun.CFrame,alpha);
			const elapsed=now-((obj.GetAttribute("ReloadTank") as number|undefined)??0)+armorConfig.reload;
			const recoil=elapsed>=0 && elapsed<.55?.84*math.sin(math.min(math.pi/2,elapsed*30))*(1-elapsed/.55)**2:0;
			const tube=mount.mul(new CFrame(0,0,recoil));
			if(!art.tower.GetPivot().FuzzyEq(ring.CFrame,.0001)) art.tower.PivotTo(art.tower.GetPivot().Lerp(ring.CFrame,alpha));
			if(!art.mount.GetPivot().FuzzyEq(mount,.0001)) art.mount.PivotTo(mount);
			if(!art.tube.GetPivot().FuzzyEq(tube,.0001)) art.tube.PivotTo(tube);
			if(!art.root.Parent) art.root.Parent=world;
		}
	});
}
