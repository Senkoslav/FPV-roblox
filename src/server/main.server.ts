import { Beacon } from "./beacon";
import { Course, START, LIMIT } from "../shared/course";
import { advance, assign, match, credit, resetScore, spawnPoint, side, takeAssists } from "./objectives";
import { bindStance, eyes } from "../shared/stance";
import { Aircraft, STEP, RADIUS, Sticks, METRES } from "../shared/flight";
import { Loadout, WEAPONS, signal, boost, battery, health, movement, damageAt, upgrade, validAxis } from "../shared/combat";
import { landscape, season, illuminate } from "./environment";
import { buildArena, enablePractice, targets, resetSupplies } from "./arena";
import { clearPath, launchAt } from "./geometry";
import { outfit, issue, pilotPose } from "./equipment";
import { Profile } from "./profiles";
import { fleet, orbit, REAPER, TANK, validCraft } from "../shared/fleet";
import { Tank } from "./tanks";
import { armorConfig } from "../shared/armor";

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
	illuminate(!world.GetAttribute("Night"));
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
	craft:number;
	lastMove:number;
	tank?:Tank;
	focus:Vector3;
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
	course?:Course;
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
	lastTrial:number;
	lastPing:number;
	shield: number;
	standing: number;
	assists: Map<Player,number>;
}
const soldiers = new Map<Player,Soldier>();
const profiles = new Map<Player,Profile>();
const drones = new Map<BasePart,Soldier>();
const tanks=new Map<number,Tank>();
function resetTanks() {
	for(const [,tank] of tanks) tank.model.Destroy();
	for(const team of [1,-1]) tanks.set(team,new Tank(team,match.duel,match.phase==="practice"));
}
const beacon=new Beacon();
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
	if(f.tank) f.tank.exit(s.body,s.hum);
	if(f.tank && reason==="cancel") reason="park";
	if(f.course) {
		s.player.SetAttribute("Gate",0);
		s.player.SetAttribute("TrialStart",undefined);
		if(reason!=="round") reason=reason==="finished"?"finished":"retry";
	}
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
	if(victim?.pilot?.tank) return;
	if (!victim && model.Parent!==targets) return;
	if (victim && match.phase!=="live") return;
	if (victim && (victim.shield>time() || victim.player.Team===attacker.player.Team)) return;
	const hum=model.FindFirstChildOfClass("Humanoid");
	if (!hum || hum.Health<=0) return;
	hum.TakeDamage(amount);
	const killed=hum.Health<=0;
	events.FireClient(attacker.player,"hit",amount,killed);
	if (victim && !killed) victim.assists.set(attacker.player,time());
	if (killed) {
		credit(attacker.player,"Frags",25);
		if (victim && match.phase==="live") attacker.profile.award(match.round,"Kill",victim.player.UserId);
		if (victim) for(const helper of takeAssists(victim.assists,attacker.player,time())) {
			if(match.phase==="live") profiles.get(helper)?.award(match.round,"Assist",victim.player.UserId);
			events.FireClient(helper,"assist");
		}
		attacker.profile.stats.Kills++;
		attacker.profile.sync();
		inventory(attacker);
		WEAPONS.forEach((gun,i)=>{
			if (gun.level===attacker.profile.stats.Kills+1) events.FireClient(attacker.player,"unlock",gun.name,i+2);
		});
		if (victim?.pilot) {victim.player.SetAttribute("PilotDeath",true);release(victim,"dead");}
	}
}
function hitTank(s:Soldier,part:Instance,amount?:number,point?:Vector3) {
	for(const [team,tank] of tanks) {
		if(!part.IsDescendantOf(tank.model)) continue;
		if(side(s.player)===team || tank.armor.hp<=0) return true;
		const zone=tank.hit(part,amount,s.pilot?.craft);
		const hp=tank.armor.hp;
		events.FireClient(s.player,"armor",hp,zone,amount===undefined);
		if(point) events.FireAllClients("armorContact",point,zone);
		if(amount===undefined) {
			credit(s.player,"TankHits",armorConfig.hitPoints);
			if(hp===0) credit(s.player,"TanksDestroyed",armorConfig.killPoints);
		}
		if(hp===0) {
			const driver=tank.driver && soldiers.get(tank.driver);
			if(driver) release(driver,"destroyed");
			events.FireAllClients("wreck",tank.pose);
			tank.model.Destroy();
			task.delay(armorConfig.respawn,()=>{
				if(tanks.get(team)===tank) tanks.set(team,new Tank(team,match.duel,match.phase==="practice"));
			});
		}
		return true;
	}
	return false;
}
function cannon(s:Soldier,tank:Tank) {
	if(!tank.fire()) return;
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=[tank.model,s.body];
	const origin=tank.sight.PointToWorldSpace(new Vector3(0,0,7.32));
	const line=tank.sight.LookVector.mul(armorConfig.shotRange);
	const ray=world.Raycast(origin,line,filter);
	const point=ray?.Position??origin.add(line);
	events.FireAllClients("cannon",tank.sight,point,s.player.UserId);
	if(!ray) return;
	events.FireAllClients("burst",point);
	if(hitTank(s,ray.Instance,armorConfig.shell)) return;
	const model=ray.Instance.FindFirstAncestorOfClass("Model");
	if(model) damage(s,model,armorConfig.crewShotDamage);
}
function explode(s: Soldier, direct?: BasePart,point?:Vector3) {
	const f=s.pilot;
	if (!f) return;
	if(f.course) {release(s,"retry");return;}
	const origin=f.ship.position;
	const armorHit=f.craft!==REAPER && direct!==undefined && hitTank(s,direct,undefined,point??direct.GetClosestPointOnSurface(origin));
	release(s,armorHit?"armor":"impact");
	if(!armorHit) events.FireAllClients("burst",origin);
	if(f.craft===REAPER || armorHit) return;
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
function startFlight(s: Soldier, heading: Vector3,trial=false,craft=0) {
	const spec=fleet[craft];
	let tank:Tank|undefined;
	if(craft===TANK) {
		for(const [team,t] of tanks) {
			if(t.driver || t.armor.hp<=0 || (match.phase!=="practice" && team!==side(s.player))) continue;
			const distance=t.pose.Position.sub(s.root.Position).Magnitude;
			if(distance<=armorConfig.entryRadius && (!tank || distance<tank.pose.Position.sub(s.root.Position).Magnitude)
				&& clearPath(s.root.Position,t.pose.Position,[s.body,t.model])) tank=t;
		}
		if(!tank) {events.FireClient(s.player,"busyTank");return;}
	}
	if(beacon.carrying(s.player)) {
		events.FireClient(s.player,"carrying");
		return;
	}
	if(trial && (match.phase!=="practice" || roster.size()!==1 || time()-s.lastTrial<1)) return;
	if (!trial && !tank && s.bag.drones===0) {
		events.FireClient(s.player,"empty");
		return;
	}
	if (s.hum.FloorMaterial===Enum.Material.Air) {
		events.FireClient(s.player,"ground");
		return;
	}
	const start=tank?tank.sight:craft===REAPER?orbit(0).pose:trial?new CFrame(START):launchAt(yard,s.root.CFrame,heading);
	if (!trial && !tank && !s.bag.launch(time())) return;
	if(trial) {
		s.lastTrial=time();
		s.player.SetAttribute("Gate",1);
		s.player.SetAttribute("TrialStart",world.GetServerTimeNow()+.85);
	}
	if(!tank) s.profile.session.once("FirstLaunch",trial?"course":"field");
	if(match.phase==="live") s.profile.session.action(match.round);
	s.shield=0;
	if (tank || s.player.GetAttribute("Stance")==="Sprint") posture(s,"Stand");
	s.hum.UnequipTools();
	if(tank) tank.enter(s.player,s.body,s.hum);
	else s.root.Anchored=true;
	s.player.SetAttribute("Piloting",true);
	inventory(s);
	const core = new Instance("Part");
	core.Name="FPV_"+s.player.UserId;
	core.Shape=Enum.PartType.Ball;
	core.Size=craft===REAPER?new Vector3(12,2,12):new Vector3(1.34,1.34,1.34);
	if(tank) core.CanQuery=false;
	core.Anchored=true;
	core.CanCollide=core.CanTouch=false;
	core.Transparency=1;
	core.CFrame=start;
	core.Parent=world;
	if(!tank) drones.set(core,s);
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=trial?[s.body,core,targets,...[...tanks].map(entry=>entry[1].model)]:[s.body,core];
	const overlap=new OverlapParams();
	overlap.FilterDescendantsInstances=[s.body,core];
	const id=++serial;
	const timeLeft=trial?LIMIT:tank?0:craft===REAPER?50:battery(s.profile.stats.Drone)*spec.endurance;
	core.SetAttribute("FlightId",id);
	s.pilot={id,craft,tank,lastMove:time()+.85,focus:Vector3.zero,core,filter,overlap,timeLeft,course:trial?new Course():undefined,ship:new Aircraft(start,"Angle",trial?1:boost(s.profile.stats.Speed)*spec.speed),clearPose:tank?()=>{}:pilotPose(s.body),armedAt:time()+0.85,control:neutral,lastInput:0};
	events.FireAllClients("launch",s.player.UserId,id,start,timeLeft,craft);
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
	if(match.phase==="live") s.profile.session.action(match.round);
	inventory(s);
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=[s.body];
	const weapon=WEAPONS[s.bag.weapon];
	const range=aim.Unit.mul(weapon.reach);
	const ray=world.Raycast(origin,range,filter);
	const muzzle=(gun.FindFirstChild("Muzzle")??gun.FindFirstChild("Barrel")) as BasePart|undefined;
	events.FireAllClients("shot",muzzle?.Position??origin,ray ? ray.Position : origin.add(range),s.bag.weapon,s.player.UserId);
	if (!ray) return;
	if(hitTank(s,ray.Instance,armorConfig.bullet)) return;
	const owner=drones.get(ray.Instance);
	if (owner) {
		if(owner.player.Team!==s.player.Team && !owner.pilot?.course) {
			if(match.phase==="live") s.profile.award(match.round,"Intercept");
			explode(owner);
		}
		return;
	}
	const model=ray.Instance.FindFirstAncestorOfClass("Model");
	if (model) damage(s,model,ray.Instance.Name==="Head" || ray.Instance.Name==="Helmet" ? math.round(weapon.damage*1.45) : weapon.damage);
}
events.OnServerEvent.Connect((player,action,value,vector,lift)=>{
	const s=soldiers.get(player);
	if (!s || s.hum.Health<=0 || !s.body.Parent || s.body!==player.Character) return;
	if(action==="ready") {s.profile.session.once("ControlReady");return;}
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
	if (action==="ping" && match.phase==="live" && now-s.lastPing>=3 &&
		(value==="guard" || value==="help" || value==="cache")) {
		s.lastPing=now;
		const at=f?.craft===REAPER?f.focus:f?.ship.position??s.root.Position;
		for (const mate of roster) if(mate.Team===player.Team) events.FireClient(mate,"ping",value,at);
		return;
	}
	if (f) {
		if (value!==f.id) return;
		if (action==="cancel") release(s,"cancel");
		if (action==="mode" && f.craft<REAPER) f.ship.toggle();
		if (action==="cannon" && f.tank && now>=f.armedAt) cannon(s,f.tank);
		return;
	}
	if (action==="trial") startFlight(s,new Vector3(0,0,-1),true);
	if (action==="take") takeNearby(player,s.root.Position);
	if (action==="clock" && players.GetPlayers().size()===1 && now-lastClock>2) lightCycle();
	if (action==="weather" && players.GetPlayers().size()===1 && now-lastWeather>3) cycle();
	if (action==="launch" && typeIs(value,"Vector3") && value.Magnitude<=1.05 && validCraft(vector??0))
		startFlight(s,value,false,(vector??0) as number);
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
	if(f.tank) {
		if(!f.tank.occupiedBy(s.hum)) {release(s,"cancel");return;}
	} else {
		f.timeLeft-=dt;
		if (f.timeLeft<=0) {release(s,"battery");return;}
	}
	if (time()-f.lastInput>0.35) f.control=neutral;
	const d=f.ship;
	if(f.tank || f.craft===REAPER) {
		if(!broadcast) return;
		const delta=math.min(.15,time()-f.lastMove);
		f.lastMove=time();
		if(f.tank) {
			if(time()-f.lastInput<=.35) f.tank.aim(f.control.yaw*math.pi,f.control.lift,delta);
			d.velocity=f.tank.move(f.control,delta);
			f.core.CFrame=f.tank.sight;
		} else {
			const path=orbit(50-f.timeLeft);
			f.core.CFrame=path.pose;
			d.velocity=path.velocity;
			const candidate=f.focus.add(new Vector3(f.control.roll,0,-f.control.pitch).mul(90*delta));
			f.focus=new Vector3(math.clamp(candidate.X,-255,255),0,math.clamp(candidate.Z,-180,180));
		}
		d.position=f.core.Position;
		stream.FireAllClients(s.player.UserId,f.id,f.core.CFrame,d.velocity,d.motors,d.mode,f.timeLeft,f.craft,f.focus);
		return;
	}
	for (let i=0;i<steps;i++) {
		const ground=world.Raycast(d.position,probe,f.filter);
		const gap=ground && ground.Normal.Y>0.85 ? ground.Distance-RADIUS : math.huge;
		let contact: RaycastResult | undefined;
		const before=d.position;
		d.step(f.control,(from,delta)=>{
			const ray=world.Spherecast(from,0.82,delta,f.filter);
			if (ray && !contact) contact=ray;
			return ray;
		},gap);
		if (contact) {explode(s,contact.Instance,contact.Position);return;}
		if (d.failure) {release(s,d.failure);return;}
		if(f.course && f.course.move(before,d.position,STEP)) {
			s.profile.session.once("Gate");
			if(f.course.finished()) {
				const ms=f.course.record();
				const best=s.profile.record(ms);
				release(s,"finished");
				events.FireClient(s.player,"finish",ms,best);
				return;
			}
			s.player.SetAttribute("Gate",f.course.index+1);
		}
	}
	if (d.position.sub(f.course?START:s.root.Position).Magnitude*METRES>(f.course?68:signal(s.profile.stats.Range)*fleet[f.craft].range)) {release(s,"range");return;}
	f.core.CFrame=d.attitude.add(d.position);
	// A vehicle or character can move into a hovering drone between sweeps.
	if(!f.course) for (const part of world.GetPartsInPart(f.core,f.overlap)) {
		if(part.GetAttribute("HitZone")!==undefined) {explode(s,part);return;}
		const model=part.FindFirstAncestorOfClass("Model");
		if (model && model.FindFirstChildOfClass("Humanoid")) {explode(s,part);return;}
	}
	if (broadcast) stream.FireAllClients(s.player.UserId,f.id,f.core.CFrame,d.velocity,d.motors,d.mode,f.timeLeft,f.craft);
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
		if (s.hum.Health<=0 || !s.body.Parent) {
			if(s.pilot) s.player.SetAttribute("PilotDeath",true);
			release(s,"dead");continue;
		}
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
	s.profile.session.log("Resupply","cache");
	events.FireClient(player,"restock");
	return true;
});
enablePractice();
resetTanks();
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
	const changed=advance(elapsed,[...roster],units,(p,i)=>profiles.get(p)?.award(match.round,"Capture",i));
	const delivered=beacon.step(elapsed,units);
	if(delivered) events.FireAllClients("delivered",delivered);
	elapsed=0;
	if (!changed) return;
	const result=match.phase==="result";
	for(const p of roster) {
		const profile=profiles.get(p);
		if(match.phase==="live") profile?.begin(match.round);
		if(match.phase==="practice") profile?.session.log("Practice","opponent_left");
		if(result && profile) {
			profile.award(match.round,"Finish");
			profile.session.result(match.round,match.winner()===0?"tie":match.winner()===side(p)?"win":"loss");
		}
	}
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
	resetTanks();
});
function join(player: Player) {
	if (profiles.has(player)) return;
	const profile=new Profile(player);
	profiles.set(player,profile);
	assign(player);
	let reserve:{round:number;stock:number}|undefined;
	function respawn() {
		if (!player.Parent) return;
		player.SetAttribute("Heading",spawnPoint(player).Z<0?180:0);
		player.LoadCharacterAsync();
		// Roblox performs the default spawn move after CharacterAdded.
		const body=player.Character;
		if (!body || !body.Parent) return;
		place(player,body);
		roster.add(player);
		profile.session.once("Spawn",roster.size()===1?"alone":match.phase==="live"?"late":"group");
		if(match.phase==="live") profile.begin(match.round);
	}
	player.CharacterAdded.Connect(body=>{
		const hum=body.WaitForChild("Humanoid") as Humanoid;
		const root=body.WaitForChild("HumanoidRootPart") as BasePart;
		body.WaitForChild("Head");
		if (body!==player.Character || !player.Parent) return;
		outfit(body);
		bindStance(player,body);
		player.SetAttribute("PilotDeath",false);
		player.SetAttribute("Stance","Stand");
		root.Anchored=match.phase==="result";
		hum.BreakJointsOnDeath=false;
		hum.AutoRotate=false;
		const tools=issue(player,hum);
		const bag=new Loadout();
		const inRound=match.phase==="live" && reserve?.round===match.round;
		const carry=inRound && world.GetAttribute("CarryStock")===true;
		bag.reset(profile.stats.Pistol,carry?reserve?.stock:undefined);
		if(inRound) profile.session.log("Resupply",carry?"carry":"respawn",bag.drones);
		reserve=undefined;
		const s: Soldier={player,profile,body,hum,tools,root,bag,standing:hum.HipHeight,assists:new Map<Player,number>(),shield:time()+2,lastAction:-1,lastTrial:-2,lastPing:-5};
		soldiers.set(player,s);
		equipStats(s);
		inventory(s);
		player.SetAttribute("Piloting",false);
		hum.Died.Once(()=>{
			if(match.phase==="live") reserve={round:match.round,stock:s.bag.drones};
			if(s.pilot) player.SetAttribute("PilotDeath",true);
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
	if(!player.Parent) return;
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
	profile?.session.leave();
	profile?.save(true);
	profiles.delete(player);
});
task.spawn(()=>{
	while (true) {
		task.wait(60);
		for (const [,profile] of profiles) task.spawn(()=>{
			const prior=profile.career.Week;
			profile.rollWeek();
			if(prior!==profile.career.Week) profile.sync();
			profile.save();
		});
	}
});
game.BindToClose(()=>{
	let pending=0;
	for (const [,profile] of profiles) {
		pending++;
		task.spawn(()=>{
			profile.save(true);
			pending--;
		});
	}
	while(pending>0) task.wait(.1);
});
print("[Lost Signal] Birch Line ready");
