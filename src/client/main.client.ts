import { training, shortcuts } from "./training";
import { START, clockText } from "../shared/course";
import { bootprints, snowfall } from "./weather";
import { woodland } from "./foliage";
import { bindStance, eyes } from "../shared/stance";
import { FirstPerson } from "./firstPerson";
import { METRES, Mode } from "../shared/flight";
import { BRANCHES, WEAPONS, unlocked } from "../shared/combat";
import { Airframe } from "./airframe";
import { Controls } from "./controls";
import { MotorAudio } from "./motors";
import { Hud, Readout, stat } from "./hud";
import { WeaponAudio } from "./weaponAudio";
import { handling, ObserverPose, reloadState } from "./handling";
import { burst, eject, shot } from "./effects";

const world=game.GetService("Workspace");
const me=game.GetService("Players").LocalPlayer;
const run=game.GetService("RunService");
const input=game.GetService("UserInputService");
const starter=game.GetService("StarterGui");
const shared=game.GetService("ReplicatedStorage");
const events=shared.WaitForChild("Combat") as RemoteEvent;
const stream=shared.WaitForChild("Telemetry") as UnreliableRemoteEvent;
if (!game.IsLoaded()) game.Loaded.Wait();
task.spawn(woodland);
task.spawn(snowfall);
bootprints();
for (const kind of [Enum.CoreGuiType.Backpack,Enum.CoreGuiType.Health,Enum.CoreGuiType.Chat,Enum.CoreGuiType.PlayerList])
	starter.SetCoreGuiEnabled(kind,false);
const sound=new MotorAudio();
const first=new FirstPerson();
const weapons=new WeaponAudio();
const players=game.GetService("Players");
const observers=new Map<Player,ObserverPose>();
const fired=new Map<number,number>();
const rest=handling(0,false);
function follow(player:Player) {
	const bind=(body:Model)=>{
		body.WaitForChild("UpperTorso",5);
		body.WaitForChild("Head",5);
		if (body.Parent) bindStance(player,body);
	};
	player.CharacterAdded.Connect(bind);
	if(player.Character) task.spawn(bind,player.Character);
}
players.PlayerAdded.Connect(follow);
for (const p of players.GetPlayers()) follow(p);

function forget(p:Player) {
	observers.get(p)?.destroy();
	observers.delete(p);
	fired.delete(p.UserId);
	weapons.reload(p,0);
}
players.PlayerRemoving.Connect(forget);

function updateObservers(now:number) {
	for(const p of players.GetPlayers()) {
		if (p===me) continue;
		const body=p.Character;
		const tool=body?.FindFirstChildOfClass("Tool");
		const root=body?.PrimaryPart;
		let observer=observers.get(p);
		if (!tool || !body || !root || !tool.FindFirstChild("Handle") || p.GetAttribute("Piloting")) {
			if(observer) forget(p);
			continue;
		}
		if (observer?.gun!==tool) {
			observer?.destroy();
			observer=new ObserverPose(tool,body);
			observers.set(p,observer);
		}
		const state=reloadState(p,now);
		const id=(p.GetAttribute("Weapon") as number)??0;
		weapons.reload(p,id,state,root.Position);
		const kick=math.max(0,1-(time()-(fired.get(p.UserId)??-1))*10);
		observer.update(id,state?.motion??rest,kick);
	}
}
me.GetAttributeChangedSignal("Weapon").Connect(()=>weapons.equip(stat("Weapon")));
const hud=new Hud(b=>events.FireServer("upgrade",b));
training();
const key=Enum.KeyCode;
const idle=[0,0,0,0];
interface View {
	id:number;
	model:Airframe;
	target:CFrame;
	pose:CFrame;
	motors:number[];
	velocity:Vector3;
	mode:Mode;
	ttl:number;
	seen:number;
}
const views=new Map<number,View>();
const lastEnded=new Map<number,number>();
let current:View|undefined;
let wearing=0;
let nv=false;
let trigger=false;
let nextFire=0;
let localParts=new Array<BasePart>();
let trim=0;
let yaw=0;
let pitch=0;
let aim=false;
let stick=Vector2.zero;
let recoil=0;
let shake=0;
let lastControl=0;
let character:Model|undefined;


const controls=new Controls(action=>{
	if (!current) return;
	switch (action) {
		case "cancel": events.FireServer("cancel",current.id);break;
		case "mode": events.FireServer("mode",current.id);break;
		case "tiltUp": trim=math.min(24,trim+3);break;
		case "tiltDown": trim=math.max(-18,trim-3);break;
	}
});

let inviteAt=-10;
shortcuts(action=>{
	if(hud.menu || controls.paused()) return;
	const phase=world.GetAttribute("Phase");
	if(action==="invite") {
		if(current || time()-inviteAt<5) return;
		inviteAt=time();
		const social=game.GetService("SocialService");
		const [ok,shown]=pcall(()=>{
			if(!social.CanSendGameInviteAsync(me)) return false;
			social.PromptGameInvite(me);
			return true;
		});
		if(!ok || !shown) hud.say("ПРИГЛАШЕНИЯ НЕДОСТУПНЫ","INVITES UNAVAILABLE");
	} else if(action==="trial") {
		if(!current && phase==="practice") events.FireServer("trial");
	} else if(phase==="live") events.FireServer("ping",action);
});

function detach(owner:number,id:number) {
	lastEnded.set(owner,id);
	const v=views.get(owner);
	if (!v || v.id!==id) return;
	v.model.destroy();
	views.delete(owner);
	if (owner===me.UserId) {
		current=undefined;
		controls.bind(false);
	}
}
function track(owner:number,id:number,pose:CFrame,ttl:number) {
	if (id<=(lastEnded.get(owner)??0)) return undefined;
	const prev=views.get(owner);
	if (prev && prev.id===id) return prev;
	if (prev && prev.id>id) return undefined;
	if (prev) detach(owner,prev.id);
	const view:View={id,model:new Airframe(),target:pose,pose,motors:[0.51,0.51,0.51,0.51],mode:"Angle",velocity:Vector3.zero,ttl,seen:time()};
	views.set(owner,view);
	if (owner===me.UserId) {
		current=view;
		aim=hud.menu=nv=trigger=false;
		wearing=time()+.85;
		controls.bind(true);
		lastControl=0;
	}
	return view;
}
stream.OnClientEvent.Connect((owner:number,id:number,pose:CFrame,velocity:Vector3,motors:number[],mode:Mode,ttl:number)=>{
	const view=track(owner,id,pose,ttl);
	if (!view) return;
	view.target=pose;
	view.velocity=velocity;
	view.motors=motors;
	view.mode=mode;
	view.ttl=ttl;
	view.seen=time();
});
events.OnClientEvent.Connect((action:string,a:unknown,b:unknown,c:unknown,d:number)=>{
	if (action==="delivered") {
		const ours=(me.Team?.Name==="Azure")===(a===1);
		hud.say(ours?"ДОСТАВКА   +10 КОМАНДЕ":"СОПЕРНИК ДОСТАВИЛ ЯЩИК   +10",ours?"DELIVERED   +10 TEAM":"ENEMY DELIVERED   +10");
	}
	if (action==="carrying") hud.say("ДОСТАВЬ САМОПИСЕЦ","DELIVER THE RECORDER");
	if (action==="ping") hud.ping(a as string,b as Vector3);
	if (action==="finish") {
		const t=clockText(a as number)+" s";
		hud.say((b?"РЕКОРД  ":"ФИНИШ  ")+t+"    [T] ЕЩЁ РАЗ",(b?"PERSONAL BEST  ":"FINISH  ")+t+"    [T] RETRY",4);
	}
	if (action==="launch") track(a as number,b as number,c as CFrame,d);
	if (action==="end") {
		detach(a as number,b as number);
		if (a!==me.UserId) return;
		if (c==="retry") hud.say("ТРЕНИРОВКА    [T] ПОВТОРИТЬ","TRAINING    [T] RETRY",3);
		if (c==="impact") hud.say("FPV   /   ПОДРЫВ","FPV   /   DETONATED",1.1);
		if (c==="battery") hud.say("АККУМУЛЯТОР РАЗРЯЖЕН","BATTERY EMPTY");
		if (c==="range" || c==="water") hud.say("СИГНАЛ ПОТЕРЯН","SIGNAL LOST");
		if (c==="cancel") hud.say("СВЯЗЬ ПРЕРВАНА    −1 FPV","DISCONNECTED    −1 FPV");
	}
	if (action==="shot") {
		const own=d===me.UserId;
		weapons.fire(c as number,own?undefined:a as Vector3);
		fired.set(d,time());
		if (own && world.CurrentCamera && !current) eject(world.CurrentCamera,c as number);
		shot(a as Vector3,b as Vector3);
	}
	if (action==="burst") {
		burst(a as Vector3,sound.volume());
		const camera=world.CurrentCamera;
		if (camera) shake=math.max(0,1-camera.CFrame.Position.sub(a as Vector3).Magnitude/55)*0.065;
	}
	if (action==="hit") hud.hit(a as number,b as boolean);
	if (action==="unlock") hud.say("ДОСТУПНО    "+tostring(a)+"    [ "+tostring(b)+" ]","UNLOCKED    "+tostring(a)+"    [ "+tostring(b)+" ]",3);
	if (action==="assist") hud.say("ПОМОЩЬ   +10","ASSIST   +10");
	if (action==="empty") hud.say("НАЙДИ ЯЩИК   /   ЗАЖМИ E","FIND A CACHE   /   HOLD E");
	if (action==="ground") hud.say("ДЛЯ ЗАПУСКА ВСТАНЬ НА ЗЕМЛЮ","LAND BEFORE DEPLOYING");
	if (action==="restock") hud.say("ЗАПАС ПОПОЛНЕН    +2 FPV","RESUPPLIED    +2 FPV");
});

function fire() {
	const cam=world.CurrentCamera;
	if (!cam || !me.Character || current || hud.menu || world.GetAttribute("Phase")==="result") return;
	if (time()<nextFire || me.GetAttribute("Reloading")) return;
	nextFire=time()+WEAPONS[stat("Weapon")].interval+.012;
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=[me.Character];
	const ray=world.Raycast(cam.CFrame.Position,cam.CFrame.LookVector.mul(750),filter);
	events.FireServer("fire",ray ? ray.Position : cam.CFrame.Position.add(cam.CFrame.LookVector.mul(750)));
	if (stat("Ammo")>0) recoil=[.026,.019,.032,.048][stat("Weapon")];
}
const numbers:Enum.KeyCode[]=[key.One,key.Two,key.Three,key.Four,key.Five,key.Six,key.Seven];
input.InputBegan.Connect((e,busy)=>{
	if (busy || controls.paused()) return;
	const k=e.KeyCode;
	if (k===key.L) hud.ru=!hud.ru;
	if (k===key.H || k===key.DPadDown) hud.help=!hud.help;
	if (k===key.V || k===key.DPadLeft) {sound.cycle();weapons.volume(sound.volume());}
	if (current) {
		if(k===key.N || k===key.ButtonB) {
			if(stat("Camera")>0 || world.GetAttribute("Night")) nv=!nv;
			else hud.say("ОТКРОЙ ПНВ В МЕНЮ U","UNLOCK NIGHT VISION IN U");
		}
		return;
	}
	if(world.GetAttribute("Phase")==="result") return;
	if (k===key.U || k===key.DPadUp) {
		hud.menu=!hud.menu;
		trigger=false;
		aim=false;
		return;
	}
	if (hud.menu) {
		const idx=numbers.indexOf(k);
		if (idx>=0) events.FireServer("upgrade",BRANCHES[idx]);
		return;
	}
	if (k===key.E && stat("Stock")===0) {
		task.delay(.25,()=>{
			if (input.IsKeyDown(key.E) && !controls.paused() && !current && !hud.menu && stat("Stock")===0)
				events.FireServer("take");
		});
	}
	if (k===key.LeftShift || k===key.ButtonL3) events.FireServer("stance","Sprint");
	if (k===key.C || k===key.Z || k===key.ButtonR3) {
		const pose=k===key.Z?"Prone":"Crouch";
		events.FireServer("stance",me.GetAttribute("Stance")===pose?"Stand":pose);
	}
	if (k===key.K) events.FireServer("weather");
	if (k===key.J) events.FireServer("clock");
	const slot=numbers.indexOf(k);
	if (slot===0 || (slot>=2 && slot<=4)) {
		const id=slot===0 ? 0 : slot-1;
		if (unlocked(id,stat("Kills"))) events.FireServer("weapon",id);
		else hud.say(WEAPONS[id].name+"    /    ОТКРОЕТСЯ НА УР. "+WEAPONS[id].level,WEAPONS[id].name+"    /    REQUIRES LV. "+WEAPONS[id].level);
	}
	if (k===key.Two || k===key.ButtonY) events.FireServer("launch",CFrame.Angles(0,yaw,0).LookVector);
	if (k===key.R || k===key.ButtonB) events.FireServer("reload");
	if (e.UserInputType===Enum.UserInputType.MouseButton1 || k===key.ButtonR2) {trigger=true;fire();}
	if (e.UserInputType===Enum.UserInputType.MouseButton2 || k===key.ButtonL2) aim=true;
});
function stopSprint() {
	if (!current) events.FireServer("stopSprint");
}
input.InputEnded.Connect(e=>{
	if (e.KeyCode===key.LeftShift || e.KeyCode===key.ButtonL3) stopSprint();
	if (e.UserInputType===Enum.UserInputType.MouseButton1 || e.KeyCode===key.ButtonR2) trigger=false;
	if (e.UserInputType===Enum.UserInputType.MouseButton2 || e.KeyCode===key.ButtonL2) aim=false;
});
input.InputChanged.Connect(e=>{
	if (e.KeyCode===key.Thumbstick2) stick=new Vector2(e.Position.X,e.Position.Y);
});
input.WindowFocusReleased.Connect(()=>{stopSprint();aim=trigger=false;stick=Vector2.zero;});
input.GamepadDisconnected.Connect(()=>stick=Vector2.zero);

me.GetAttributeChangedSignal("Stance").Connect(()=>{
	const stance=me.GetAttribute("Stance");
	me.Character?.FindFirstChildOfClass("Humanoid")?.SetStateEnabled(Enum.HumanoidStateType.Jumping,stance!=="Crouch" && stance!=="Prone");
});
me.GetAttributeChangedSignal("Heading").Connect(()=>yaw=math.rad(stat("Heading")));
function soldierCamera(camera:Camera, root: BasePart, canLook:boolean, dt:number) {
	if (canLook) {
		const mouse=input.GetMouseDelta();
		const speed=aim ? 0.00155 : 0.0031;
		const pad=stick.Magnitude>0.14 ? stick.mul(dt*(aim?1.45:3.15)) : Vector2.zero;
		yaw-=mouse.X*speed+pad.X;
		pitch=math.clamp(pitch-mouse.Y*speed+pad.Y,-1.34,1.3);
	}
	const course=CFrame.Angles(0,yaw,0);
	if (!root.Anchored) root.CFrame=course.add(root.Position);
	const head=me.Character?.FindFirstChild("Head") as BasePart|undefined;
	const pos=head && me.Character ? eyes(root,head,me.Character) : root.Position.add(new Vector3(0,1.55,0));
	const sprint=me.GetAttribute("Stance")==="Sprint" && root.AssemblyLinearVelocity.Magnitude>4;
	const look=course.mul(CFrame.Angles(pitch+recoil,0,0));
	camera.CFrame=look.add(pos);
	camera.FieldOfView+=((aim?(stat("Weapon")===3?29:51):sprint?84:77)-camera.FieldOfView)*(1-math.exp(-19*dt));
}

function pilotCamera(camera:Camera, v: View,dt:number,paused:boolean): Readout {
	if (time()-lastControl>=1/40) {
		const move=controls.sample(v.mode);
		events.FireServer("input",v.id,paused ? Vector3.zero : new Vector3(move.pitch,move.roll,move.yaw),paused?0:move.lift);
		lastControl=time();
	}
	const tilt=(v.mode==="Angle"?3:15)+trim;
	const pose=v.pose;
	camera.CFrame=pose.mul(CFrame.Angles(math.rad(tilt),0,0));
	camera.FieldOfView=83;
	const speed=v.velocity.Magnitude*METRES;
	sound.update(v.motors,speed,false,paused,dt);
	if (!paused) sound.warnBattery(v.ttl);
	const distance=(stat("Gate")>0?START:me.Character?.PrimaryPart?.Position)?.sub(pose.Position).Magnitude??0;
	return {mode:v.mode,time:v.ttl,speed:speed*3.6,alt:pose.Position.Y*METRES,tilt,nv,range:math.floor(distance*METRES)};
}

run.BindToRenderStep("LostSignal",Enum.RenderPriority.Camera.Value+1,dt=>{
	const camera=world.CurrentCamera;
	if (!camera) return;
	const avatar=me.Character;
	const hum=avatar?.FindFirstChildOfClass("Humanoid");
	const root=avatar?.FindFirstChild("HumanoidRootPart") as BasePart|undefined;
	const alive=hum!==undefined && hum.Health>0;
	const result=world.GetAttribute("Phase")==="result";
	if (!alive || result) hud.menu=aim=trigger=false;
	if (avatar && avatar!==character && root) {
		character=avatar;
		task.spawn(()=>{
			while(avatar===me.Character && me.GetAttribute("Stock")===undefined) task.wait(.1);
			if(avatar===me.Character) events.FireServer("ready");
		});
		localParts=avatar.GetDescendants().filter((o):o is BasePart=>o.IsA("BasePart"));
		avatar.DescendantAdded.Connect(o=>{if(avatar===character && o.IsA("BasePart")) localParts.push(o);});
		yaw=math.rad((me.GetAttribute("Heading") as number)??0);
		pitch=-0.028;
		aim=false;
	}
	const paused=controls.paused();
	const locked=!hud.menu && !paused && alive && !result;
	input.MouseBehavior=locked?Enum.MouseBehavior.LockCenter:Enum.MouseBehavior.Default;
	input.MouseIconEnabled=!locked;
	camera.CameraType=Enum.CameraType.Scriptable;
	for (const [owner,v] of views) {
		const age=time()-v.seen;
		const goal=v.target.add(v.velocity.mul(math.min(0.055,age)));
		v.pose=v.pose.Lerp(goal,1-math.exp(-45*dt));
		if (owner!==me.UserId) v.model.show(v.pose,dt,v.motors);
	}
	const now=world.GetServerTimeNow();
	updateObservers(now);
	weapons.beacon();
	const reload=alive && !current ? reloadState(me,now) : undefined;
	weapons.reload(me,stat("Weapon"),reload);
	let readings: Readout|undefined;
	const ready=current && alive && time()>=wearing;
	for (const item of localParts) {
		if (item.Parent) item.LocalTransparencyModifier=ready ? 0 : 1;
	}
	first.night(camera,!!ready && nv);
	if (current && ready) {
		first.hide();
		readings=pilotCamera(camera,current,dt,paused);
	}
	else {
		if (root && alive) {
			soldierCamera(camera,root,locked && !current,dt);
			if (current) first.suitUp(camera,math.clamp(1-(wearing-time())/.85,0,1));
			else {
				const id=stat("Weapon");
				if (trigger && locked && WEAPONS[id].auto) fire();
				first.show(camera,id,aim,reload?.motion,root.AssemblyLinearVelocity.Magnitude,recoil,dt,stat("XP")>=60);
			}
		} else first.hide();
		sound.update(idle,0,false,true,dt);
	}
	if (shake>0.001) camera.CFrame=camera.CFrame.mul(CFrame.Angles((math.random()-0.5)*shake,(math.random()-0.5)*shake,0));
	shake*=math.exp(-9*dt);
	recoil*=math.exp(-16*dt);
	camera.Focus=camera.CFrame.mul(new CFrame(0,0,-36));
	hud.draw(camera,hum,readings,sound.volume(),reload?.t);
});
script.Destroying.Connect(()=>{sound.destroy();weapons.destroy();input.MouseBehavior=Enum.MouseBehavior.Default;input.MouseIconEnabled=true;});
print("[Lost Signal] Soldier ready");
