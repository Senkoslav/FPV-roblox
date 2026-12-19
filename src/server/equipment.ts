import { WEAPONS } from "../shared/combat";
const dark = Color3.fromRGB(28, 35, 39);
const fabric = Color3.fromRGB(83, 91, 73);
const olive = Color3.fromRGB(61, 71, 57);
const sand = Color3.fromRGB(168, 139, 94);
const flash = Color3.fromRGB(255, 139, 53);

function gear(parent: Instance, base: BasePart, name: string, size: Vector3, offset: CFrame, color: Color3, mat: Enum.Material = Enum.Material.Fabric) {
	const piece = new Instance("Part");
	piece.Name = name;
	piece.Size = size;
	piece.CFrame = base.CFrame.mul(offset);
	piece.Material = mat;
	piece.Color = color;
	piece.Massless = true;
	piece.CanCollide = piece.CanQuery = piece.CanTouch = false;
	const weld = new Instance("WeldConstraint");
	weld.Part0 = base;
	weld.Part1 = piece;
	weld.Parent = piece;
	piece.Parent = parent;
	return piece;
}

export function outfit(model: Model, training = false) {
	const chest = (model.FindFirstChild("UpperTorso") ?? model.FindFirstChild("Torso")) as BasePart;
	const head = model.FindFirstChild("Head") as BasePart;
	if (!chest || !head) return;
	for (const limb of model.GetChildren()) {
		if (!limb.IsA("BasePart") || limb === head) continue;
		limb.Material = Enum.Material.Fabric;
		limb.Color = limb.Name.match("Foot")[0] || limb.Name.match("Hand")[0] ? dark : fabric;
	}
	const add = (name: string, size: Vector3, offset: CFrame, color: Color3, part = chest) =>
		gear(model, part, name, size, offset, color);
	const z = chest.Size.Z / 2;
	const player=game.GetService("Players").GetPlayerFromCharacter(model);
	if (player) {
		const band=add("Squad",new Vector3(1.48,.21,1.4),new CFrame(0,.39,0),player.TeamColor.Color,head);
		const refresh=player.GetPropertyChangedSignal("TeamColor").Connect(()=>band.Color=player.TeamColor.Color);
		band.Destroying.Once(()=>refresh.Disconnect());
	}
	add("Plate carrier",new Vector3(1.95,1.43,0.3),new CFrame(0,-0.05,-z-0.09),olive);
	add("Pack",new Vector3(1.46,1.65,0.63),new CFrame(0,-0.1,z+0.28),dark);
	add("Webbing",new Vector3(1.54,0.76,0.39),new CFrame(0,-0.28,z+0.57),olive);
	add("Radio",new Vector3(0.08,1.08,0.08),new CFrame(0.57,0.84,z+0.44),dark);
	add("Patch",new Vector3(0.84,0.22,0.05),new CFrame(0,0.31,-z-0.26),training ? flash : sand);
	for (const side of [-1,1]) {
		add("Harness",new Vector3(0.29,1.56,0.17),new CFrame(side*0.68,0.01,-z-0.22),dark);
		add("Strap",new Vector3(1.48,0.12,0.08),new CFrame(0,side*0.38,z+0.76),fabric);
		add("Headset",new Vector3(0.23,0.52,0.48),new CFrame(side*0.64,-0.02,0),olive,head);
	}
	for (let i=-1;i<=1;i++) add("Pouch",new Vector3(0.5,0.61,0.32),new CFrame(i*0.56,-0.33,-z-0.36),fabric);
	head.Color = dark;
	add("Helmet",new Vector3(1.46,0.55,1.36),new CFrame(0,0.42,0),training ? flash : olive,head).CanQuery=true;
	add("Crown",new Vector3(1.14,0.2,1.08),new CFrame(0,0.73,0),fabric,head);
	add("Visor",new Vector3(1.29,0.28,0.19),new CFrame(0,0.02,-0.58),dark,head).Material=Enum.Material.Metal;
	add("Lens",new Vector3(1.09,0.15,0.05),new CFrame(0,0.02,-0.69),sand,head).Material=Enum.Material.Glass;
}

function makeGun(id:number) {
	const spec=WEAPONS[id];
	const gun = new Instance("Tool");
	gun.Name = spec.name;
	gun.CanBeDropped = false;
	gun.ManualActivationOnly = true;
	const handle = new Instance("Part");
	handle.Name="Handle";
	handle.Size = new Vector3(0.28,0.82,0.4);
	handle.Material=Enum.Material.Metal;
	handle.Color=dark;
	handle.Massless=true;
	handle.CanCollide=handle.CanTouch=handle.CanQuery=false;
	handle.Parent=gun;
	function movable(name:string,size:Vector3,offset:CFrame,color:Color3,material:Enum.Material) {
		const part=gear(gun,handle,name,size,offset,color,material);
		part.FindFirstChildOfClass("WeldConstraint")!.Destroy();
		const joint=new Instance("Weld",part);
		joint.Name="Motion";
		joint.C0=offset;
		joint.Part0=handle;
		joint.Part1=part;
	}
	movable("Slide",new Vector3(0.34,0.33,1.37),new CFrame(0,0.49,-0.41),dark,Enum.Material.Metal);
	gear(gun,handle,"Barrel",new Vector3(0.27,0.22,0.67),new CFrame(0,0.27,-0.68),olive,Enum.Material.Metal);
	gear(gun,handle,"Sight",new Vector3(0.08,0.1,0.11),new CFrame(0,0.68,-0.97),flash,Enum.Material.Neon);
	if (id===0) movable("Clip",new Vector3(.28,.65,.38),new CFrame(0,-.16,0),dark,Enum.Material.Metal);
	if(id>0) {
		gear(gun,handle,"Receiver",new Vector3(.42,.52,spec.length-.5),new CFrame(0,.44,-spec.length/2+.24),olive,Enum.Material.Metal);
		movable("Clip",new Vector3(.32,.97,.45),new CFrame(0,-.08,-.78),dark,Enum.Material.Metal);
		gear(gun,handle,"Muzzle",new Vector3(.17,.18,.72),new CFrame(0,.46,-spec.length+.17),dark,Enum.Material.Metal);
		if (id>=2) gear(gun,handle,"Optic",new Vector3(.32,.39,.69),new CFrame(0,.85,-.54),dark,Enum.Material.Metal);
	}
	return gun;
}

export function issue(player: Player, humanoid: Humanoid) {
	const pack = player.WaitForChild("Backpack") as Backpack;
	const guns=WEAPONS.map((_,id)=>makeGun(id));
	// Roblox can clear tool parts while rebuilding a character or changing its backpack.
	function ensure(id:number) {
		let gun=guns[id];
		if (!gun.FindFirstChild("Handle") || !gun.FindFirstChild("Barrel") || !gun.FindFirstChild("Clip")) {
			gun.Destroy();
			gun=makeGun(id);
			guns[id]=gun;
		}
		if (!gun.Parent) gun.Parent=pack;
		return gun;
	}
	function equip(id:number) {
		const gun=ensure(id);
		if (gun.Parent!==humanoid.Parent) humanoid.EquipTool(gun);
		return gun;
	}
	const kit = new Instance("Tool");
	kit.Name="FPV";
	kit.RequiresHandle=false;
	kit.CanBeDropped=false;
	kit.ManualActivationOnly=true;
	kit.SetAttribute("Count",2);
	kit.Parent=pack;
	equip(0);
	return {equip,ensure,guns,kit};
}

// A non-firing stand-in for a second player during solo Studio tests.
export function makeTarget(at: Vector3, id: number) {
	const model = new Instance("Model");
	model.Name="Target"+id;
	const body = (name: string, size: Vector3, delta: Vector3) => {
		const part = new Instance("Part");
		part.Name=name;
		part.Anchored=true;
		part.Size=size;
		part.CFrame=new CFrame(at.add(delta));
		part.Parent=model;
		return part;
	};
	const root = body("HumanoidRootPart",new Vector3(2,2,1),new Vector3(0,3,0));
	root.Transparency=1;
	root.CanCollide=root.CanQuery=false;
	model.PrimaryPart=root;
	body("Torso",new Vector3(2,2,1),new Vector3(0,3,0));
	body("Head",new Vector3(1.3,1.14,1.2),new Vector3(0,4.55,0));
	for(const d of [-1,1]) {
		const side=d<0?"Left ":"Right ";
		body(side+"Leg",new Vector3(0.88,2,0.94),new Vector3(d*0.52,1,0));
		body(side+"Arm",new Vector3(0.78,1.92,0.92),new Vector3(d*1.41,3,0));
	}
	const hum = new Instance("Humanoid");
	hum.RequiresNeck=false;
	hum.BreakJointsOnDeath=false;
	hum.DisplayName="TARGET  0"+id;
	hum.DisplayDistanceType=Enum.HumanoidDisplayDistanceType.Viewer;
	hum.Parent=model;
	outfit(model,true);
	return model;
}

// Cosmetic pose is authored on the server. Motor offsets replicate even when an idle animation runs.
export function pilotPose(model:Model) {
	const chest=(model.FindFirstChild("UpperTorso")??model.FindFirstChild("Torso")) as BasePart;
	const head=model.FindFirstChild("Head") as BasePart;
	const controller=new Instance("Folder",model);
	controller.Name="OperatorKit";
	const poses=new Array<{joint:Motor6D;base:CFrame;side:number}>();
	const tween=game.GetService("TweenService");
	const animations=new Array<Tween>();
	const hands=new Array<{ik:IKControl;target:Attachment;side:number}>();
	// R15 uses AnimationConstraints. Replicate IK targets, so each viewer's Animator solves the arms.
	for (const side of [-1,1]) {
		const prefix=side===1?"Right":"Left";
		const upper=model.FindFirstChild(prefix+"UpperArm");
		const hand=model.FindFirstChild(prefix+"Hand");
		if (!upper || !hand) continue;
		const target=new Instance("Attachment",chest);
		target.Name=prefix+"Grip";
		target.Position=new Vector3(1.05*side,1.35,-0.83);
		const ik=new Instance("IKControl");
		ik.Name=prefix+"Operator";
		ik.Type=Enum.IKControlType.Position;
		ik.ChainRoot=upper;
		ik.EndEffector=hand;
		ik.Target=target;
		ik.Priority=10;
		ik.SmoothTime=0.075;
		ik.Weight=0;
		ik.Parent=model.FindFirstChildOfClass("Humanoid");
		hands.push({ik,target,side});
		const blend=tween.Create(ik,new TweenInfo(.2),{Weight:1});
		blend.Play();
		animations.push(blend);
	}
	for (const item of model.GetDescendants()) {
		if (hands.size()===0 && item.IsA("Motor6D") && item.Name.lower().match("shoulder")[0]) {
			poses.push({joint:item,base:item.C0,side:item.Name.lower().match("left")[0]?-1:1});
		}
	}
	function reach(high:boolean) {
		for (const {joint,base,side} of poses) {
			const lift=high ? 2.24 : 1.15;
			const goal=new CFrame(base.Position).mul(CFrame.Angles(lift,0,-0.38*side)).mul(base.Rotation);
			const animation=tween.Create(joint,new TweenInfo(high?0.31:0.37),{C0:goal});
			animations.push(animation);
			animation.Play();
		}
	}
	const goggles=gear(controller,head,"FPV visor",new Vector3(1.59,0.64,0.65),new CFrame(0,0.57,-0.67),dark,Enum.Material.Metal);
	const weld=goggles.FindFirstChildOfClass("WeldConstraint")!;
	weld.Destroy();
	const mount=new Instance("Weld",goggles);
	mount.Part0=head;
	mount.Part1=goggles;
	mount.C0=new CFrame(0,0.57,-0.67).mul(CFrame.Angles(-0.38,0,0));
	gear(controller,goggles,"Visor shell",new Vector3(1.34,0.43,0.09),new CFrame(0,0,-0.36),fabric);
	gear(controller,goggles,"Indicator",new Vector3(0.25,0.08,0.06),new CFrame(0.43,0,-0.427),flash,Enum.Material.Neon);
	for(const side of [-1,1]) gear(controller,goggles,"Aerial",new Vector3(0.06,0.44,0.06),new CFrame(0.54*side,0.44,-0.2),dark);
	reach(true);
	const lower=tween.Create(mount,new TweenInfo(0.35,Enum.EasingStyle.Quad,Enum.EasingDirection.InOut,0,false,0.14),{C0:new CFrame(0,0.02,-0.77)});
	lower.Play();
	animations.push(lower);
	task.delay(0.42,()=>{
		if (!controller.Parent) return;
		reach(false);
		for (const {target,side} of hands) {
			const grab=tween.Create(target,new TweenInfo(.29),{Position:new Vector3(side*.93,-.43,-1.34)});
			animations.push(grab);
			grab.Play();
		}
		const deck=gear(controller,chest,"Controller",new Vector3(1.89,0.41,0.98),new CFrame(0,-0.56,-1.57).mul(CFrame.Angles(0.28,0,0)),dark,Enum.Material.Metal);
		gear(controller,deck,"Display",new Vector3(0.46,0.05,0.41),new CFrame(0,.22,0),Color3.fromRGB(100,233,206),Enum.Material.Neon);
		for(const s of [-1,1]) {
			gear(controller,deck,"Stick",new Vector3(.14,.28,.14),new CFrame(.59*s,.32,0),sand);
			gear(controller,deck,"Grip",new Vector3(.37,.45,.65),new CFrame(.86*s,0,.26),olive);
			gear(controller,deck,"Radio antenna",new Vector3(.08,.72,.08),new CFrame(.47*s,.38,-.46),dark);
		}
	});
	return ()=>{
		for(const anim of animations) anim.Cancel();
		for(const {ik,target} of hands) {ik.Destroy();target.Destroy();}
		for(const {joint,base} of poses) if (joint.Parent) joint.C0=base;
		controller.Destroy();
	};
}
