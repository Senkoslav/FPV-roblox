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
function bang(at: Vector3, blast: boolean, volume: number) {
	const camera=world.CurrentCamera;
	const distance=camera ? at.sub(camera.CFrame.Position).Magnitude : 999;
	if (distance>300 || volume===0) return;
	const sample=new Instance("AudioPlayer");
	sample.Asset="rbxasset://sounds/impact_explosion_03.mp3";
	sample.PlaybackSpeed=blast ? 0.94 : 2.6;
	sample.Volume=(blast ? 0.75 : 0.32)*volume/(1+distance/44);
	if (!blast) sample.PlaybackRegion=new NumberRange(0,0.28);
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
export function shot(from: Vector3,to: Vector3, volume: number) {
	const tip=from.Lerp(to,math.min(1,80/math.max(0.01,to.sub(from).Magnitude)));
	const ray=visual(from.Lerp(tip,0.5),new Vector3(0.036,0.036,tip.sub(from).Magnitude),Color3.fromRGB(255,217,126));
	ray.CFrame=CFrame.lookAt(ray.Position,tip);
	tween.Create(ray,new TweenInfo(0.09),{Transparency:1}).Play();
	const muzzle=visual(from,Vector3.one.mul(0.38),ember);
	flash(muzzle,9);
	muzzle.Shape=Enum.PartType.Ball;
	tween.Create(muzzle,new TweenInfo(0.08),{Transparency:1}).Play();
	bang(from,false,volume);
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
	bang(at,true,volume);
}
