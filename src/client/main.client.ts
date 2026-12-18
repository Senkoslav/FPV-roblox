import { METRES, Mode } from "../shared/flight";
import { BRANCHES } from "../shared/combat";
import { Airframe } from "./airframe";
import { Controls } from "./controls";
import { MotorAudio } from "./motors";
import { Hud, Readout } from "./hud";
import { burst, shot } from "./effects";

const world=game.GetService("Workspace");
const me=game.GetService("Players").LocalPlayer;
const run=game.GetService("RunService");
const input=game.GetService("UserInputService");
const starter=game.GetService("StarterGui");
const shared=game.GetService("ReplicatedStorage");
const events=shared.WaitForChild("Combat") as RemoteEvent;
const stream=shared.WaitForChild("Telemetry") as UnreliableRemoteEvent;
if (!game.IsLoaded()) game.Loaded.Wait();
for (const kind of [Enum.CoreGuiType.Backpack,Enum.CoreGuiType.Health,Enum.CoreGuiType.Chat,Enum.CoreGuiType.PlayerList])
	starter.SetCoreGuiEnabled(kind,false);
const sound=new MotorAudio();
const hud=new Hud(b=>events.FireServer("upgrade",b));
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
let chase=false;
let trim=0;
let yaw=0;
let pitch=0;
let aim=false;
let stick=Vector2.zero;
let recoil=0;
let shake=0;
let lastControl=0;
let character:Model|undefined;
const camFilter = new RaycastParams();
camFilter.RespectCanCollide=true;

const controls=new Controls(action=>{
	if (!current) return;
	switch (action) {
		case "cancel": events.FireServer("cancel",current.id);break;
		case "mode": events.FireServer("mode",current.id);break;
		case "view": chase=!chase;break;
		case "tiltUp": trim=math.min(24,trim+3);break;
		case "tiltDown": trim=math.max(-18,trim-3);break;
	}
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
		aim=hud.menu=chase=false;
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
	if (action==="launch") track(a as number,b as number,c as CFrame,d);
	if (action==="end") {
		detach(a as number,b as number);
		if (a!==me.UserId) return;
		if (c==="impact") hud.say("FPV   /   ПОДРЫВ","FPV   /   DETONATED",1.1);
		if (c==="battery") hud.say("АККУМУЛЯТОР РАЗРЯЖЕН","BATTERY EMPTY");
		if (c==="range" || c==="water") hud.say("СИГНАЛ ПОТЕРЯН","SIGNAL LOST");
		if (c==="cancel") hud.say("СВЯЗЬ ПРЕРВАНА    −1 FPV","DISCONNECTED    −1 FPV");
	}
	if (action==="shot") shot(a as Vector3,b as Vector3,sound.volume());
	if (action==="burst") {
		burst(a as Vector3,sound.volume());
		const camera=world.CurrentCamera;
		if (camera) shake=math.max(0,1-camera.CFrame.Position.sub(a as Vector3).Magnitude/55)*0.065;
	}
	if (action==="hit") hud.hit(a as number,b as boolean);
	if (action==="empty") hud.say("НАЙДИ ЯЩИК   /   ЗАЖМИ E","FIND A CACHE   /   HOLD E");
	if (action==="ground") hud.say("ДЛЯ ЗАПУСКА ВСТАНЬ НА ЗЕМЛЮ","LAND BEFORE DEPLOYING");
	if (action==="restock") hud.say("ЗАПАС ПОПОЛНЕН    +2 FPV","RESUPPLIED    +2 FPV");
});

function fire() {
	const cam=world.CurrentCamera;
	if (!cam || !me.Character || current || hud.menu) return;
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=[me.Character];
	const ray=world.Raycast(cam.CFrame.Position,cam.CFrame.LookVector.mul(500),filter);
	events.FireServer("fire",ray ? ray.Position : cam.CFrame.Position.add(cam.CFrame.LookVector.mul(500)));
	if ((me.GetAttribute("Ammo") as number)>0 && !me.GetAttribute("Reloading")) recoil=0.024;
}
const numbers:Enum.KeyCode[]=[key.One,key.Two,key.Three,key.Four];
input.InputBegan.Connect((e,busy)=>{
	if (busy || controls.paused()) return;
	const k=e.KeyCode;
	if (k===key.L) hud.ru=!hud.ru;
	if (k===key.H || k===key.DPadDown) hud.help=!hud.help;
	if (k===key.V || k===key.DPadLeft) sound.cycle();
	if (current) return;
	if (k===key.U || k===key.DPadUp) {
		hud.menu=!hud.menu;
		aim=false;
		return;
	}
	if (hud.menu) {
		const idx=numbers.indexOf(k);
		if (idx>=0) events.FireServer("upgrade",BRANCHES[idx]);
		return;
	}
	if (k===key.Two || k===key.ButtonY) events.FireServer("launch",CFrame.Angles(0,yaw,0).LookVector);
	if (k===key.R || k===key.ButtonB) events.FireServer("reload");
	if (e.UserInputType===Enum.UserInputType.MouseButton1 || k===key.ButtonR2) fire();
	if (e.UserInputType===Enum.UserInputType.MouseButton2 || k===key.ButtonL2) aim=true;
});
input.InputEnded.Connect(e=>{
	if (e.UserInputType===Enum.UserInputType.MouseButton2 || e.KeyCode===key.ButtonL2) aim=false;
});
input.InputChanged.Connect(e=>{
	if (e.KeyCode===key.Thumbstick2) stick=new Vector2(e.Position.X,e.Position.Y);
});
input.WindowFocusReleased.Connect(()=>{aim=false;stick=Vector2.zero;});
input.GamepadDisconnected.Connect(()=>stick=Vector2.zero);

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
	const pos=root.Position.add(new Vector3(0,1.52,0));
	const look=course.mul(CFrame.Angles(pitch+recoil,0,0));
	const offset=look.VectorToWorldSpace(new Vector3(aim?1.76:2.55,aim?0.38:1.04,aim?3.6:8.3));
	const hit=world.Spherecast(pos,0.27,offset,camFilter);
	const eye=hit?pos.add(offset.Unit.mul(math.max(0,hit.Distance-0.09))):pos.add(offset);
	camera.CFrame=look.add(eye);
	camera.FieldOfView+=( (aim?47:72)-camera.FieldOfView )*(1-math.exp(-19*dt));
}

function pilotCamera(camera:Camera, v: View,dt:number,paused:boolean): Readout {
	if (time()-lastControl>=1/40) {
		const move=controls.sample(v.mode);
		events.FireServer("input",v.id,paused ? Vector3.zero : new Vector3(move.pitch,move.roll,move.yaw),paused?0:move.lift);
		lastControl=time();
	}
	const tilt=(v.mode==="Angle"?3:15)+trim;
	const pose=v.pose;
	let outside=false;
	if (chase) {
		const look=pose.LookVector;
		const flat=new Vector3(look.X,0,look.Z);
		const fw=flat.Magnitude>0.01 ? flat.Unit : Vector3.zAxis;
		const shift=fw.mul(-3.3).add(new Vector3(0,1.05,0));
		const ray=world.Spherecast(pose.Position,0.24,shift,camFilter);
		const distance=ray ? ray.Distance-0.06 : shift.Magnitude;
		if (distance>1) {
			camera.CFrame=CFrame.lookAt(pose.Position.add(shift.Unit.mul(distance)),pose.Position.add(fw.mul(4)));
			outside=true;
			v.model.show(pose,dt,v.motors);
		}
	}
	if (!outside) {
		v.model.hide();
		camera.CFrame=pose.mul(CFrame.Angles(math.rad(tilt),0,0));
	}
	camera.FieldOfView=outside ? 70 : 83;
	const speed=v.velocity.Magnitude*METRES;
	sound.update(v.motors,speed,outside,paused,dt);
	return {mode:v.mode,time:v.ttl,speed:speed*3.6,alt:pose.Position.Y*METRES,tilt,chase:outside};
}

run.BindToRenderStep("LostSignal",Enum.RenderPriority.Camera.Value+1,dt=>{
	const camera=world.CurrentCamera;
	if (!camera) return;
	const avatar=me.Character;
	const hum=avatar?.FindFirstChildOfClass("Humanoid");
	const root=avatar?.FindFirstChild("HumanoidRootPart") as BasePart|undefined;
	const alive=hum!==undefined && hum.Health>0;
	if (!alive) hud.menu=false;
	if (avatar && avatar!==character && root) {
		character=avatar;
		camFilter.FilterDescendantsInstances=[avatar];
		yaw=math.rad((me.GetAttribute("Heading") as number)??0);
		pitch=-0.065;
		aim=false;
	}
	const paused=controls.paused();
	const locked=!hud.menu && !paused && alive;
	input.MouseBehavior=locked?Enum.MouseBehavior.LockCenter:Enum.MouseBehavior.Default;
	input.MouseIconEnabled=!locked;
	camera.CameraType=Enum.CameraType.Scriptable;
	for (const [owner,v] of views) {
		const age=time()-v.seen;
		const goal=v.target.add(v.velocity.mul(math.min(0.055,age)));
		v.pose=v.pose.Lerp(goal,1-math.exp(-45*dt));
		if (owner!==me.UserId) v.model.show(v.pose,dt,v.motors);
	}
	let readings: Readout|undefined;
	if (current && alive) readings=pilotCamera(camera,current,dt,paused);
	else {
		if (root && alive) soldierCamera(camera,root,locked,dt);
		sound.update(idle,0,false,true,dt);
	}
	if (shake>0.001) camera.CFrame=camera.CFrame.mul(CFrame.Angles((math.random()-0.5)*shake,(math.random()-0.5)*shake,0));
	shake*=math.exp(-9*dt);
	recoil*=math.exp(-16*dt);
	camera.Focus=camera.CFrame.mul(new CFrame(0,0,-36));
	hud.draw(camera,hum,readings,sound.volume());
});
script.Destroying.Connect(()=>{sound.destroy();input.MouseBehavior=Enum.MouseBehavior.Default;input.MouseIconEnabled=true;});
print("[Lost Signal] Soldier ready");
