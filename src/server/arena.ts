import { RESTOCK } from "../shared/combat";
import { makeTarget } from "./equipment";
const world = game.GetService("Workspace");
const players = game.GetService("Players");
const studio = game.GetService("RunService").IsStudio();
const arena = new Instance("Folder");
arena.Name = "Arena";
arena.Parent = world;
const supplies = new Instance("Folder");
supplies.Name = "Supplies";
supplies.Parent = arena;
export const targets = new Instance("Folder");
targets.Name = "Range";
targets.Parent = arena;

function solid(g: Instance, name: string, p: Vector3, size: Vector3, hex: string, physical = false) {
	const part = new Instance("Part");
	part.Name = name;
	part.Anchored = true;
	part.Color = Color3.fromHex(hex);
	part.Material = Enum.Material.Metal;
	part.CanCollide=part.CanQuery=physical;
	part.CanTouch=false;
	part.Size=size;
	part.Position=p;
	part.Parent=g;
	return part;
}

const deliveries=new Array<()=>void>();
export function resetSupplies() {
	for(const refill of deliveries) refill();
}

export function buildArena(pickup: (player: Player, box: Part) => boolean) {
	// A first-person camera may have a nearby crate just outside the viewport.
	const collectors=new Map<Part,(player:Player)=>void>();
	let i = 0;
	for (const coords of [[-102,116],[25,32],[-110,52],[162,-114],[127,-72],[146,146]]) {
		const p = new Vector3(coords[0],1.22,coords[1]);
		const g = new Instance("Model");
		g.Name = "Drop"+(++i);
		const box = solid(g,"Cache",p,new Vector3(4.5,2.4,2.85),"464f42",true);
		g.PrimaryPart=box;
		solid(g,"Lid",p.add(new Vector3(0,1.19,0)),new Vector3(4.64,0.27,3),"273329");
		for (const s of [-1,1]) {
			solid(g,"Band",p.add(new Vector3(1.63*s,0,0)),new Vector3(0.26,2.75,3.05),"222724");
			for (const f of [-1,1]) {
				const rotor=p.add(new Vector3(s*0.81,1.68,f*0.75));
				const prop=solid(g,"Rotor",rotor,new Vector3(0.12,1.11,1.11),"252e34");
				prop.Shape=Enum.PartType.Cylinder;
				prop.CFrame=new CFrame(rotor).mul(CFrame.Angles(0,0,math.pi/2));
				solid(g,"Hub",rotor.add(new Vector3(0,0.07,0)),new Vector3(0.3,0.21,0.3),"ff7828");
			}
			const arm=solid(g,"Arm",p.add(new Vector3(0,1.49,0)),new Vector3(2.4,0.2,0.27),"24252b");
			arm.CFrame=arm.CFrame.mul(CFrame.Angles(0,s*0.75,0));
		}
		solid(g,"Battery",p.add(new Vector3(0,1.71,0)),new Vector3(0.61,0.48,1.05),"ff7d32");
		const strip=solid(g,"Stock",p.add(new Vector3(0,0,1.46)),new Vector3(2.1,0.22,0.1),"62ffcd");
		strip.Material=Enum.Material.Neon;
		const prompt = new Instance("ProximityPrompt");
		prompt.Name="Collect";
		prompt.ActionText="Забрать 2 FPV";
		prompt.ObjectText="Запас дронов";
		prompt.MaxActivationDistance=9;
		prompt.HoldDuration=0.25;
		prompt.KeyboardKeyCode=Enum.KeyCode.E;
		prompt.GamepadKeyCode=Enum.KeyCode.ButtonX;
		prompt.RequiresLineOfSight=false;
		prompt.Parent=box;
		g.Parent=supplies;
		let available = true;
		let delivery=0;
		function refill() {
			if(available) return;
			delivery++;
			for (const item of g.GetChildren()) if (item.IsA("Part")) item.Transparency=0;
			box.CanQuery=box.CanCollide=true;
			box.SetAttribute("ReadyAt",undefined);
			available=true;
		}
		deliveries.push(refill);
		function collect(player: Player) {
			if (!available || !pickup(player,box)) return;
			available=false;
			box.SetAttribute("ReadyAt",world.GetServerTimeNow()+RESTOCK);
			for (const item of g.GetChildren()) {
				if (item.IsA("Part") && item !== box) item.Transparency=1;
			}
			box.Transparency=1;
			box.CanCollide=box.CanQuery=false;
			const pending=delivery;
			task.delay(RESTOCK,()=>{if(pending===delivery) refill();});
		}
		prompt.Triggered.Connect(collect);
		collectors.set(box,collect);
	}
	// Mid-height cover turns long sight lines into short crossings and gives pilots shelter.
	for (const [x,z] of [[-110,95],[-78,77],[-81,-64],[-113,-75],[11,22],[52,-35],[15,-52],[59,18],[161,-65],[185,-12],[158,79],[75,120]]) {
		const p=new Vector3(x,2, z);
		const slab=solid(arena,"Barricade",p,new Vector3(8,4,2.3),"87877d",true);
		slab.Material=Enum.Material.Concrete;
		for (const s of [-1,1]) {
			const stripe=solid(arena,"Stripe",p.add(new Vector3(s*2.7,0,0)),new Vector3(.61,4.05,2.35),"b58a4d");
			stripe.Material=Enum.Material.Concrete;
			const foot=solid(arena,"Foot",p.add(new Vector3(s*2.7,-1.7,0)),new Vector3(1.34,.66,3.18),"58594f");
			foot.Material=Enum.Material.Concrete;
			for(const y of [-.85,.85]) {
				const tie=solid(arena,"Tie",p.add(new Vector3(s*1.67,y,0)),new Vector3(2.34,.17,.17),"413f39");
				tie.Shape=Enum.PartType.Cylinder;
				tie.CFrame=tie.CFrame.mul(CFrame.Angles(0,math.pi/2,0));
			}
			for(const f of [-1,1]) {
				solid(arena,"Lug",p.add(new Vector3(s*2.1+f*.23,2.2,0)),new Vector3(.096,.41,.097),"594232");
			}
			solid(arena,"Lug",p.add(new Vector3(s*2.1,2.4,0)),new Vector3(.54,.094,.1),"594232");
		}
	}
	return (player: Player,position: Vector3)=>{
		for (const [box,collect] of collectors) {
			if (box.Position.sub(position).Magnitude<=9 && box.GetAttribute("ReadyAt")===undefined) {
				collect(player);
				return;
			}
		}
	};
}

export function enablePractice() {
	if (!studio) return;
	const positions=[new Vector3(-94,0,87), new Vector3(-68,0,92), new Vector3(34,0,-18)];
	let round = 0;
	function reset() {
		round++;
		const generation=round;
		targets.ClearAllChildren();
		if (players.GetPlayers().size()!==1) return;
		function spawnTarget(index: number) {
			if (generation!==round) return;
			const model=makeTarget(positions[index],index+1);
			model.Parent=targets;
			model.FindFirstChildOfClass("Humanoid")!.Died.Once(()=>{
				task.delay(0.22,()=>model.Destroy());
				task.delay(6,()=>spawnTarget(index));
			});
		}
		for (let i=0;i<positions.size();i++) spawnTarget(i);
	}
	players.PlayerAdded.Connect(()=>task.defer(reset));
	players.PlayerRemoving.Connect(()=>task.defer(reset));
	reset();
}
