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

export function issue(player: Player, humanoid: Humanoid) {
	const pack = player.WaitForChild("Backpack") as Backpack;
	const gun = new Instance("Tool");
	gun.Name = "P-9";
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
	gear(gun,handle,"Slide",new Vector3(0.34,0.33,1.37),new CFrame(0,0.49,-0.41),dark,Enum.Material.Metal);
	gear(gun,handle,"Barrel",new Vector3(0.27,0.22,0.67),new CFrame(0,0.27,-0.68),olive,Enum.Material.Metal);
	gear(gun,handle,"Sight",new Vector3(0.08,0.1,0.11),new CFrame(0,0.68,-0.97),flash,Enum.Material.Neon);
	gun.Parent=pack;
	const kit = new Instance("Tool");
	kit.Name="FPV";
	kit.RequiresHandle=false;
	kit.CanBeDropped=false;
	kit.ManualActivationOnly=true;
	kit.SetAttribute("Count",2);
	kit.Parent=pack;
	humanoid.EquipTool(gun);
	return {gun, kit};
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
