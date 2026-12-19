import { advance, assign, match, credit, resetScore, spawnPoint } from "./objectives";
import { bindStance, eyes } from "../shared/stance";
import { Aircraft, STEP, RADIUS, Sticks, METRES } from "../shared/flight";
import { Loadout, WEAPONS, signal, boost, battery, health, movement, damageAt, upgrade, validAxis } from "../shared/combat";
import { landscape, season } from "./environment";
import { buildArena, enablePractice, targets, resetSupplies } from "./arena";
import { clearPath, launchAt } from "./geometry";
import { outfit, issue, pilotPose } from "./equipment";
import { Profile } from "./profiles";

const players = game.GetService("Players");
const world = game.GetService("Workspace");
const storage = game.GetService("ReplicatedStorage");
const run = game.GetService("RunService");
players.CharacterAutoLoads=false;
const yard=world.WaitForChild("Front");
landscape(yard);
let lastWeather=-10;
let lastClock=-10;
function lightCycle() {
	lastClock=time();
	const light=game.GetService("Lighting");
	const dark=light.ClockTime>6;
	light.ClockTime=dark?1.5:16.1;
	light.Brightness=dark?.44:2.85;
	light.Ambient=dark?Color3.fromRGB(28,36,53):Color3.fromRGB(54,61,73);
	light.OutdoorAmbient=dark?Color3.fromRGB(37,49,71):Color3.fromRGB(125,132,145);
	world.SetAttribute("Night",dark);
}
function cycle() {
	lastWeather=time();
	season(!world.GetAttribute("Winter"));
}
task.spawn(()=>{
	while (true) {
		task.wait(1);
		if (time()-lastWeather>360) cycle();
		if (time()-lastClock>(world.GetAttribute("Night")?70:170)) lightCycle();
	}
});
const events=new Instance("RemoteEvent");
events.Name="Combat";
events.Parent=storage;
const stream=new Instance("UnreliableRemoteEvent");
stream.Name="Telemetry";
stream.Parent=storage;
const neutral: Sticks={pitch:0,roll:0,yaw:0,lift:0};
interface Flight {
	id: number;
	ship: Aircraft;
	control: Sticks;
	filter: RaycastParams;
	overlap: OverlapParams;
	lastInput: number;
	timeLeft: number;
	core: Part;
	clearPose: ()=>void;
	armedAt: number;
}
interface Soldier {
	player: Player;
	profile: Profile;
	bag: Loadout;
	body: Model;
	root: BasePart;
	hum: Humanoid;
	tools: ReturnType<typeof issue>;
	pilot?: Flight;
	lastAction: number;
	shield: number;
	standing: number;
	assists: Map<Player,number>;
}
const soldiers = new Map<Player,Soldier>();
const profiles = new Map<Player,Profile>();
const drones = new Map<BasePart,Soldier>();
let serial=0;
const roster=new Set<Player>();
function posture(s:Soldier,pose:string) {
	const low=pose==="Crouch",flat=pose==="Prone";
	s.player.SetAttribute("Stance",pose);
	s.hum.HipHeight=math.max(0,s.standing-(low?.92:flat?1.87:0));
	s.hum.SetStateEnabled(Enum.HumanoidStateType.Jumping,!low && !flat);
	s.hum.WalkSpeed=movement(s.profile.stats.Boots)*(low?.56:flat?.25:pose==="Sprint"?1.5:1);
}
function inventory(s: Soldier) {
	s.player.SetAttribute("Ammo",s.bag.ammo);
	s.player.SetAttribute("Weapon",s.bag.weapon);
	s.tools.guns.forEach((gun,i)=>{
		if (!gun.Parent && WEAPONS[i].level<=s.profile.stats.Kills+1) s.tools.ensure(i);
	});
	s.player.SetAttribute("Stock",s.bag.drones);
	if (s.bag.reloadEnds>0 && !s.player.GetAttribute("Reloading")) {
		s.player.SetAttribute("ReloadDuration",s.bag.reloadDuration);
		s.player.SetAttribute("ReloadAt",world.GetServerTimeNow());
	}
	s.player.SetAttribute("Reloading",s.bag.reloadEnds>0);
	s.tools.kit.SetAttribute("Count",s.bag.drones);
}
function equipStats(s: Soldier) {
	const stats=s.profile.stats;
	const extra=health(stats.Armor)-s.hum.MaxHealth;
	s.hum.MaxHealth=health(stats.Armor);
	if (extra>0) s.hum.Health+=extra;
	posture(s,(s.player.GetAttribute("Stance") as string)??"Stand");
}
function release(s: Soldier, reason: string) {
	const f=s.pilot;
	if (!f) return;
	s.pilot=undefined;
	f.clearPose();
	drones.delete(f.core);
	f.core.Destroy();
	s.root.Anchored=false;
	s.player.SetAttribute("Piloting",false);
	if (s.hum.Health>0 && s.body.Parent) s.tools.equip(s.bag.weapon);
	events.FireAllClients("end",s.player.UserId,f.id,reason);
}
function damage(attacker: Soldier, model: Model, amount: number) {
	if (model===attacker.body || amount<=0) return;
	const other=players.GetPlayerFromCharacter(model);
	const victim=other && soldiers.get(other);
	if (!victim && model.Parent!==targets) return;
	if (victim && (victim.shield>time() || victim.player.Team===attacker.player.Team)) return;
	const hum=model.FindFirstChildOfClass("Humanoid");
	if (!hum || hum.Health<=0) return;
	hum.TakeDamage(amount);
	const killed=hum.Health<=0;
	events.FireClient(attacker.player,"hit",amount,killed);
	if (victim && !killed) victim.assists.set(attacker.player,time());
	if (killed) {
		credit(attacker.player,"Frags",25);
		if (victim) for(const [helper,at] of victim.assists) {
			if (helper!==attacker.player && helper.Team===attacker.player.Team && helper.Parent && time()-at<=8) {
				credit(helper,"Assists",10);
				events.FireClient(helper,"assist");
			}
		}
		attacker.profile.stats.Kills++;
		attacker.profile.sync();
		inventory(attacker);
		WEAPONS.forEach((gun,i)=>{
			if (gun.level===attacker.profile.stats.Kills+1) events.FireClient(attacker.player,"unlock",gun.name,i+2);
		});
		if (victim) release(victim,"dead");
	}
}
function explode(s: Soldier, direct?: Instance) {
	const f=s.pilot;
	if (!f) return;
	const origin=f.ship.position;
	release(s,"impact");
	events.FireAllClients("burst",origin);
	const hit=(model: Model)=>{
		const root=model.PrimaryPart;
		if (!root || model===s.body) return;
		const contact=direct!==undefined && direct.IsDescendantOf(model);
		const amount=damageAt(root.Position.sub(origin).Magnitude,s.profile.stats.Drone,contact);
		if (amount>0 && (contact || clearPath(origin,root.Position,[model,s.body]))) damage(s,model,amount);
	};
	for (const [,victim] of soldiers) hit(victim.body);
	for (const model of targets.GetChildren()) if (model.IsA("Model")) hit(model);
}
function startFlight(s: Soldier, heading: Vector3) {
	if (s.bag.drones===0) {
		events.FireClient(s.player,"empty");
		return;
	}
	if (s.hum.FloorMaterial===Enum.Material.Air) {
		events.FireClient(s.player,"ground");
		return;
	}
	const start=launchAt(yard,s.root.CFrame,heading);
	if (!s.bag.launch(time())) return;
	s.shield=0;
	if (s.player.GetAttribute("Stance")==="Sprint") posture(s,"Stand");
	s.hum.UnequipTools();
	s.root.Anchored=true;
	s.player.SetAttribute("Piloting",true);
	inventory(s);
	const core = new Instance("Part");
	core.Name="FPV_"+s.player.UserId;
	core.Shape=Enum.PartType.Ball;
	core.Size=new Vector3(1.34,1.34,1.34);
	core.Anchored=true;
	core.CanCollide=core.CanTouch=false;
	core.Transparency=1;
	core.CFrame=start;
	core.Parent=world;
	drones.set(core,s);
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=[s.body,core];
	const overlap=new OverlapParams();
	overlap.FilterDescendantsInstances=[s.body,core];
	const id=++serial;
	const timeLeft=battery(s.profile.stats.Drone);
	core.SetAttribute("FlightId",id);
	s.pilot={id,core,filter,overlap,timeLeft,ship:new Aircraft(start,"Angle",boost(s.profile.stats.Speed)),clearPose:pilotPose(s.body),armedAt:time()+0.85,control:neutral,lastInput:0};
	events.FireAllClients("launch",s.player.UserId,id,start,timeLeft);
}
function shoot(s: Soldier, target: Vector3) {
	const head=s.body.FindFirstChild("Head") as BasePart;
	if (!head) return;
	const origin=eyes(s.root,head,s.body);
	const aim=target.sub(origin);
	if (!(aim.Magnitude>0.01 && aim.Magnitude<2000)) return;
	const gun=s.tools.equip(s.bag.weapon);
	if (!s.bag.shoot(time())) {
		if (s.bag.ammo===0 && s.bag.reload(time(),s.profile.stats.Pistol)) inventory(s);
		return;
	}
	s.shield=0;
	inventory(s);
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=[s.body];
	const weapon=WEAPONS[s.bag.weapon];
	const range=aim.Unit.mul(weapon.reach);
	const ray=world.Raycast(origin,range,filter);
	const muzzle=(gun.FindFirstChild("Muzzle")??gun.FindFirstChild("Barrel")) as BasePart|undefined;
	events.FireAllClients("shot",muzzle?.Position??origin,ray ? ray.Position : origin.add(range),s.bag.weapon,s.player.UserId);
	if (!ray) return;
	const owner=drones.get(ray.Instance);
	if (owner) { if (owner.player.Team!==s.player.Team) explode(owner); return; }
	const model=ray.Instance.FindFirstAncestorOfClass("Model");
	if (model) damage(s,model,ray.Instance.Name==="Head" || ray.Instance.Name==="Helmet" ? math.round(weapon.damage*1.45) : weapon.damage);
}
events.OnServerEvent.Connect((player,action,value,vector,lift)=>{
	const s=soldiers.get(player);
	if (!s || s.hum.Health<=0 || !s.body.Parent || s.body!==player.Character) return;
	if (match.phase==="result") return;
	const now=time();
	const f=s.pilot;
	if (action==="stopSprint") {
		if (!f && player.GetAttribute("Stance")==="Sprint") posture(s,"Stand");
		return;
	}
	if (action==="stance") {
		if (!f && (value==="Crouch" || value==="Prone" || value==="Stand" || value==="Sprint")) posture(s,value);
		return;
	}
	if (action==="input") {
		if (!f || value!==f.id || now-f.lastInput<0.012 || !typeIs(vector,"Vector3") ||
			!validAxis(vector.X) || !validAxis(vector.Y) || !validAxis(vector.Z) || !validAxis(lift)) return;
		f.control={pitch:vector.X,roll:vector.Y,yaw:vector.Z,lift};
		f.lastInput=now;
		return;
	}
	if (s.lastAction===now) return;
	s.lastAction=now;
	if (f) {
		if (value!==f.id) return;
		if (action==="cancel") release(s,"cancel");
		if (action==="mode") f.ship.toggle();
		return;
	}
	if (action==="take") takeNearby(player,s.root.Position);
	if (action==="clock" && players.GetPlayers().size()===1 && now-lastClock>2) lightCycle();
	if (action==="weather" && players.GetPlayers().size()===1 && now-lastWeather>3) cycle();
	if (action==="launch" && typeIs(value,"Vector3") && value.Magnitude<=1.05) startFlight(s,value);
	if (action==="weapon" && typeIs(value,"number") && s.bag.switchTo(value,s.profile.stats.Kills)) {
		s.hum.UnequipTools();
		s.tools.equip(s.bag.weapon);
		inventory(s);
	}
	if (action==="fire" && typeIs(value,"Vector3")) shoot(s,value);
	if (action==="reload" && s.bag.reload(now,s.profile.stats.Pistol)) inventory(s);
	if (action==="upgrade" && upgrade(s.profile.stats,value)) {
		s.profile.sync();
		equipStats(s);
		events.FireClient(player,"upgraded");
	}
});

const probe=new Vector3(0,-4,0);
function tickPilot(s: Soldier,f: Flight,steps: number,dt: number,broadcast: boolean) {
	if (time()<f.armedAt) return;
	f.timeLeft-=dt;
	if (f.timeLeft<=0) {release(s,"battery");return;}
	if (time()-f.lastInput>0.35) f.control=neutral;
	const d=f.ship;
	for (let i=0;i<steps;i++) {
		const ground=world.Raycast(d.position,probe,f.filter);
		const gap=ground && ground.Normal.Y>0.85 ? ground.Distance-RADIUS : math.huge;
		let contact: BasePart | undefined;
		d.step(f.control,(from,delta)=>{
			const ray=world.Spherecast(from,0.82,delta,f.filter);
			if (ray) contact=ray.Instance;
			return ray;
		},gap);
		if (contact) {explode(s,contact);return;}
		if (d.failure) {release(s,d.failure);return;}
	}
	if (d.position.sub(s.root.Position).Magnitude*METRES>signal(s.profile.stats.Range)) {release(s,"range");return;}
	f.core.CFrame=d.attitude.add(d.position);
	// A running character can enter a stationary drone without the sweep hitting anything.
	for (const part of world.GetPartsInPart(f.core,f.overlap)) {
		const model=part.FindFirstAncestorOfClass("Model");
		if (model && model.FindFirstChildOfClass("Humanoid")) {explode(s,part);return;}
	}
	if (broadcast) stream.FireAllClients(s.player.UserId,f.id,f.core.CFrame,d.velocity,d.motors,d.mode,f.timeLeft);
}

let bank=0,send=0;
run.Heartbeat.Connect(dt=>{
	bank+=math.min(0.1,dt);
	const steps=math.floor(bank/STEP);
	bank-=steps*STEP;
	send+=dt;
	const broadcast=send>=1/25;
	if (broadcast) send%=1/25;
	for (const [,s] of soldiers) {
		if (s.hum.Health<=0 || !s.body.Parent) {release(s,"dead");continue;}
		if (s.root.Position.Y<-14 || math.abs(s.root.Position.X)>360 || math.abs(s.root.Position.Z)>360) {s.hum.Health=0;continue;}
		if (s.bag.finishReload(time(),s.profile.stats.Pistol)) inventory(s);
		if (s.pilot) tickPilot(s,s.pilot,steps,dt,broadcast);
	}
});

const takeNearby=buildArena((player,box)=>{
	const s=soldiers.get(player);
	if (match.phase==="result" || !s || s.hum.Health<=0 || s.pilot || s.bag.drones!==0) return false;
	if (!clearPath(s.root.Position,box.Position,[s.body,box])) return false;
	if (!s.bag.replenish(s.root.Position.sub(box.Position).Magnitude,true)) return false;
	inventory(s);
	events.FireClient(player,"restock");
	return true;
});
enablePractice();
function place(player:Player,body:Model) {
	const spot=spawnPoint(player);
	player.SetAttribute("Heading",spot.Z<0 ? 180 : 0);
	body.PivotTo(CFrame.lookAt(spot,spot.add(new Vector3(0,0,spot.Z<0?1:-1))));
}
let elapsed=0;
run.Heartbeat.Connect(dt=>{
	elapsed+=dt;
	if (elapsed<.1) return;
	const units=new Array<Soldier>();
	for(const [,s] of soldiers) units.push(s);
	const changed=advance(elapsed,[...roster],units);
	elapsed=0;
	if (!changed) return;
	const result=match.phase==="result";
	if (!result) {
		resetSupplies();
		for (const p of roster) resetScore(p);
	}
	for(const s of units) {
		release(s,"round");
		s.root.Anchored=result;
		if (result) continue;
		s.assists.clear();
		s.hum.Health=s.hum.MaxHealth;
		s.shield=time()+2;
		posture(s,"Stand");
		s.bag.reset(s.profile.stats.Pistol);
		s.hum.UnequipTools();
		s.tools.equip(s.bag.weapon);
		inventory(s);
		place(s.player,s.body);
	}
});
function join(player: Player) {
	if (profiles.has(player)) return;
	const profile=new Profile(player);
	profiles.set(player,profile);
	assign(player);
	function respawn() {
		if (!player.Parent) return;
		player.SetAttribute("Heading",spawnPoint(player).Z<0?180:0);
		player.LoadCharacterAsync();
		// Roblox performs the default spawn move after CharacterAdded.
		const body=player.Character;
		if (!body || !body.Parent) return;
		place(player,body);
		roster.add(player);
	}
	player.CharacterAdded.Connect(body=>{
		const hum=body.WaitForChild("Humanoid") as Humanoid;
		const root=body.WaitForChild("HumanoidRootPart") as BasePart;
		body.WaitForChild("Head");
		if (body!==player.Character || !player.Parent) return;
		outfit(body);
		bindStance(player,body);
		player.SetAttribute("Stance","Stand");
		root.Anchored=match.phase==="result";
		hum.BreakJointsOnDeath=false;
		hum.AutoRotate=false;
		const tools=issue(player,hum);
		const bag=new Loadout();
		bag.reset(profile.stats.Pistol);
		const s: Soldier={player,profile,body,hum,tools,root,bag,standing:hum.HipHeight,assists:new Map<Player,number>(),shield:time()+2,lastAction:-1};
		soldiers.set(player,s);
		equipStats(s);
		inventory(s);
		player.SetAttribute("Piloting",false);
		hum.Died.Once(()=>{
			release(s,"dead");
			for (const gun of s.tools.guns) if (!gun.Parent) gun.Destroy();
			if (soldiers.get(player)===s) soldiers.delete(player);
			task.delay(3,respawn);
		});
	});
	player.CharacterRemoving.Connect(body=>{
		const s=soldiers.get(player);
		if (s && s.body===body) {release(s,"dead");soldiers.delete(player);}
	});
	profile.load();
	if (player.Presence===Enum.PlayerPresence.Connected) respawn();
	else {
		const ready=player.GetPropertyChangedSignal("Presence").Connect(()=>{
			if (player.Presence===Enum.PlayerPresence.Connected) {ready.Disconnect();respawn();}
		});
	}
}
players.PlayerAdded.Connect(join);
for (const player of players.GetPlayers()) task.spawn(join,player);
players.PlayerRemoving.Connect(player=>{
	roster.delete(player);
	const s=soldiers.get(player);
	if (s) release(s,"dead");
	soldiers.delete(player);
	const profile=profiles.get(player);
	profile?.save(true);
	profiles.delete(player);
});
task.spawn(()=>{
	while (true) {
		task.wait(60);
		for (const [,profile] of profiles) task.spawn(()=>profile.save());
	}
});
game.BindToClose(()=>{
	for (const [,profile] of profiles) profile.save(true);
});
print("[Lost Signal] Birch Line ready");
