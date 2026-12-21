const world=game.GetService("Workspace");
const debris=game.GetService("Debris");
const tween=game.GetService("TweenService");
const ember=Color3.fromRGB(255,154,53);
function visual(pos: Vector3,size: Vector3,color:Color3) {
	const part=new Instance("Part");
	part.Name="FX";
	part.Size=size;
	part.Position=pos;
	part.Color=color;
	part.Material=Enum.Material.Neon;
	part.Anchored=true;
	part.CanCollide=false;
	part.CanQuery=false;
	part.CanTouch=false;
	part.CastShadow=false;
	part.Parent=world;
	debris.AddItem(part,3);
	return part;
}
function flash(part: Part,range: number) {
	const light=new Instance("PointLight");
	light.Color=ember;
	light.Brightness=7;
	light.Range=range;
	light.Parent=part;
	tween.Create(light,new TweenInfo(0.18),{Brightness:0}).Play();
}
function bang(at: Vector3, volume: number) {
	const camera=world.CurrentCamera;
	const distance=camera ? at.sub(camera.CFrame.Position).Magnitude : 999;
	if (distance>300 || volume===0) return;
	const sample=new Instance("AudioPlayer");
	sample.Asset="rbxasset://sounds/impact_explosion_03.mp3";
	sample.PlaybackSpeed=0.94;
	sample.Volume=0.75*volume/(1+distance/44);
	const output=new Instance("AudioDeviceOutput");
	output.Parent=sample;
	const wire=new Instance("Wire");
	wire.SourceInstance=sample;
	wire.TargetInstance=output;
	wire.Parent=sample;
	sample.Parent=game.GetService("SoundService");
	sample.Play();
	debris.AddItem(sample,3);
}
export function shot(from: Vector3,to: Vector3) {
	const tip=from.Lerp(to,math.min(1,80/math.max(0.01,to.sub(from).Magnitude)));
	const ray=visual(from.Lerp(tip,0.5),new Vector3(0.036,0.036,tip.sub(from).Magnitude),Color3.fromRGB(255,217,126));
	ray.CFrame=CFrame.lookAt(ray.Position,tip);
	tween.Create(ray,new TweenInfo(0.09),{Transparency:1}).Play();
	const muzzle=visual(from,Vector3.one.mul(0.38),ember);
	flash(muzzle,9);
	muzzle.Shape=Enum.PartType.Ball;
	tween.Create(muzzle,new TweenInfo(0.08),{Transparency:1}).Play();
}
export function burst(at: Vector3,volume: number) {
	// All visible effects are local. Only the server can apply damage.
	const ball=visual(at,Vector3.one,Color3.fromRGB(255,219,145));
	ball.Shape=Enum.PartType.Ball;
	flash(ball,35);
	tween.Create(ball,new TweenInfo(0.35),{Transparency:1,Size:Vector3.one.mul(15),Color:Color3.fromRGB(225,74,20)}).Play();
	const plume=new Instance("ParticleEmitter");
	plume.Enabled=false;
	plume.Texture="rbxasset://textures/particles/smoke_main.dds";
	plume.Color=new ColorSequence(ember,Color3.fromRGB(42,43,47));
	plume.Size=new NumberSequence(2.2,9);
	plume.Transparency=new NumberSequence(0.15,1);
	plume.Lifetime=new NumberRange(0.65,1.8);
	plume.Speed=new NumberRange(7,22);
	plume.Drag=3;
	plume.SpreadAngle=new Vector2(180,180);
	plume.Acceleration=new Vector3(0,5,0);
	plume.Parent=ball;
	plume.Emit(25);
	for (let i=0;i<13;i++) {
		const p=visual(at,new Vector3(0.12,0.12,0.9),ember);
		const tip=at.add(new Vector3(math.random(-10,10),math.random(1,12),math.random(-10,10)));
		p.CFrame=CFrame.lookAt(at,tip);
		tween.Create(p,new TweenInfo(0.3),{Position:tip,Transparency:1}).Play();
	}
	bang(at,volume);
}

function smoke(at:Vector3,count:number,scale:number) {
	const root=visual(at,Vector3.one,ember);
	root.Transparency=1;
	const cloud=new Instance("ParticleEmitter");
	cloud.Enabled=false;
	cloud.Texture="rbxasset://textures/particles/smoke_main.dds";
	cloud.Lifetime=new NumberRange(1.3,2.85);
	cloud.Speed=new NumberRange(3*scale,9*scale);
	cloud.Acceleration=new Vector3(0,6,0);
	cloud.Drag=1.6;
	cloud.SpreadAngle=new Vector2(70,70);
	cloud.Color=new ColorSequence(Color3.fromRGB(91,78,61),Color3.fromRGB(36,38,42));
	cloud.Transparency=new NumberSequence(.24,1);
	cloud.Size=new NumberSequence(2*scale,7*scale);
	cloud.RotSpeed=new NumberRange(-55,55);
	cloud.Parent=root;
	cloud.Emit(count);
}
export function cannonFlash(pose:CFrame,point:Vector3,volume:number) {
	shot(pose.Position,point);
	bang(pose.Position,volume);
	smoke(pose.Position,12,.64);
	const fire=visual(pose.Position,Vector3.one,ember);
	fire.Shape=Enum.PartType.Ball;
	flash(fire,20);
	tween.Create(fire,new TweenInfo(.14),{Size:new Vector3(3,3,3),Transparency:1,Position:pose.Position.add(pose.LookVector.mul(3))}).Play();
}
export function sparks(at:Vector3,volume:number) {
	burst(at,volume);
	smoke(at,7,.55);
}
export function wreck(pose:CFrame,volume:number) {
	const at=pose.Position;
	burst(at,volume);
	smoke(at,52,1.9);
	for(let i=0;i<6;i++) {
		const p=visual(at.add(new Vector3(math.random(-3,3),1,math.random(-4,4))),Vector3.one.mul(2),ember);
		p.Shape=Enum.PartType.Ball;
		tween.Create(p,new TweenInfo(.55),{Position:p.Position.add(new Vector3(0,math.random(3,10),0)),
			Size:Vector3.one.mul(9),Transparency:1,Color:Color3.fromRGB(119,42,19)}).Play();
	}
	for(let i=0;i<16;i++) {
		const shard=visual(at,new Vector3(math.random(3,15)/10,.16,math.random(4,19)/10),Color3.fromRGB(51,48,42));
		shard.Material=Enum.Material.CorrodedMetal;
		shard.Anchored=false;
		shard.AssemblyLinearVelocity=new Vector3(math.random(-32,32),math.random(24,62),math.random(-32,32));
		shard.AssemblyAngularVelocity=new Vector3(13,math.random(-19,19),7);
		debris.AddItem(shard,1.3);
	}
}

// A small, short-lived visual. No input to hit detection or camera raycasts.
export function eject(camera:Camera,id:number) {
	const brass=visual(camera.CFrame.PointToWorldSpace(new Vector3(.21,-.115,-1.24)),new Vector3(id>1?.175:.113,.054,.054),Color3.fromRGB(213,156,62));
	brass.Material=Enum.Material.Metal;
	brass.Shape=Enum.PartType.Cylinder;
	const start=brass.Position;
	const velocity=camera.CFrame.VectorToWorldSpace(new Vector3(3.35+math.random(),3.5+math.random(),-.3));
	let elapsed=0;
	const link=game.GetService("RunService").RenderStepped.Connect(dt=>{
		elapsed+=dt;
		if (elapsed>.48 || !brass.Parent) {
			link.Disconnect();
			brass.Destroy();
			return;
		}
		const pos=start.add(velocity.mul(elapsed)).sub(new Vector3(0,28*elapsed*elapsed,0));
		brass.CFrame=new CFrame(pos).mul(CFrame.Angles(17*elapsed,33*elapsed,21*elapsed));
	});
}
