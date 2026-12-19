const world=game.GetService("Workspace");

// One emitter follows the viewer, including the FPV camera. Particles drift
// independently after emission. No per-flake physics or network traffic.
export function snowfall() {
	const sky=new Instance("Part");
	sky.Name="LocalSnow";
	sky.Size=new Vector3(42,.1,42);
	sky.Anchored=true;
	sky.Transparency=1;
	sky.CanCollide=sky.CanQuery=sky.CanTouch=sky.CastShadow=false;
	const flakes=new Instance("ParticleEmitter");
	flakes.Texture="rbxasset://textures/particles/smoke_main.dds";
	flakes.Size=new NumberSequence(.14,.23);
	flakes.Transparency=new NumberSequence([
		new NumberSequenceKeypoint(0,1),new NumberSequenceKeypoint(.15,.16),
		new NumberSequenceKeypoint(.8,.19),new NumberSequenceKeypoint(1,1),
	]);
	flakes.LightInfluence=.76;
	flakes.Rate=85;
	flakes.Lifetime=new NumberRange(2.4,3);
	flakes.Speed=new NumberRange(6,9);
	flakes.SpreadAngle=new Vector2(18,18);
	flakes.EmissionDirection=Enum.NormalId.Bottom;
	flakes.Acceleration=new Vector3(2,-.8,1);
	flakes.Enabled=false;
	flakes.Parent=sky;
	sky.Parent=world;
	const roofs=new RaycastParams();
	roofs.FilterType=Enum.RaycastFilterType.Include;
	roofs.FilterDescendantsInstances=world.WaitForChild("Front").GetChildren().filter(g=>g.Name==="Shelter");
	let clock=0;
	game.GetService("RunService").Heartbeat.Connect(dt=>{
		clock+=dt;
		if(clock<.15) return;
		clock=0;
		const camera=world.CurrentCamera;
		const active=camera!==undefined && world.GetAttribute("Winter")===true;
		if(active) {
			const eye=camera.CFrame.Position;
			if (!world.Raycast(eye,new Vector3(0,40,0),roofs)) {
				const lead=camera.CFrame.LookVector.mul(new Vector3(9,0,9));
				sky.Position=eye.add(lead).add(new Vector3(-3,13,-1));
				flakes.Enabled=true;
				return;
			}
		}
		if (flakes.Enabled) {
			flakes.Enabled=false;
			flakes.Clear();
		}
	});
}

// Boot marks are cosmetic and local. Recycle the oldest imprint instead of
// allocating parts for every step or keeping a history of other players.
export function bootprints() {
	const player=game.GetService("Players").LocalPlayer;
	const ground=new RaycastParams();
	ground.FilterType=Enum.RaycastFilterType.Include;
	ground.FilterDescendantsInstances=[world.Terrain];
	const pool=new Array<{sole:Part; heel:Part; born:number}>();
	const marks=new Instance("Folder",world);
	marks.Name="Tracks";
	function imprint(length:number,width:number) {
		const part=new Instance("Part");
		part.Name="Print";
		part.Size=new Vector3(.018,width,length);
		part.Shape=Enum.PartType.Cylinder;
		part.Material=Enum.Material.SmoothPlastic;
		part.Anchored=true;
		part.CanCollide=part.CanTouch=part.CanQuery=part.CastShadow=false;
		part.Parent=marks;
		return part;
	}
	let cursor=0,side=1,clock=0,previous:Vector3|undefined;
	world.GetAttributeChangedSignal("Winter").Connect(()=>{
		for(const mark of pool) mark.born=-100;
	});
	game.GetService("RunService").Heartbeat.Connect(dt=>{
		clock+=dt;
		if (clock<.09) return;
		clock=0;
		const now=time();
		for (const {sole,heel,born} of pool) {
			if (sole.Transparency>=1) continue;
			const fade=math.clamp((now-born-9)/4,0,1);
			sole.Transparency=heel.Transparency=.43+.57*fade;
		}
		const body=player.Character;
		const root=body?.PrimaryPart;
		const hum=body?.FindFirstChildOfClass("Humanoid");
		if(!root || !hum || hum.Health<=0 || player.GetAttribute("Piloting") || player.GetAttribute("Stance")==="Prone") {
			previous=undefined;
			return;
		}
		const p=root.Position;
		if(!previous || p.sub(previous).Magnitude>10) { previous=p;return; }
		if(p.sub(previous).mul(new Vector3(1,0,1)).Magnitude<2.48) return;
		previous=p;
		if(hum.FloorMaterial!==Enum.Material.Snow && hum.FloorMaterial!==Enum.Material.Mud) return;
		const hit=world.Raycast(p.add(root.CFrame.RightVector.mul(.37*side)),new Vector3(0,-4,0),ground);
		if(!hit || hit.Normal.Y<.96 || (hit.Material!==Enum.Material.Snow && hit.Material!==Enum.Material.Mud)) return;
		const color=hit.Material===Enum.Material.Snow?Color3.fromRGB(105,125,144):Color3.fromRGB(44,34,26);
		const pose=CFrame.fromMatrix(hit.Position.add(hit.Normal.mul(.015)),hit.Normal,root.CFrame.LookVector.Cross(hit.Normal).Unit);
		if (cursor===pool.size()) pool.push({sole:imprint(.69,.46),heel:imprint(.39,.39),born:now});
		const mark=pool[cursor];
		mark.sole.CFrame=pose.mul(new CFrame(0,0,.225));
		mark.heel.CFrame=pose.mul(new CFrame(0,0,-.35));
		mark.sole.Color=mark.heel.Color=color;
		mark.sole.Transparency=mark.heel.Transparency=.43;
		mark.born=now;
		cursor=(cursor+1)%24;
		side=-side;
	});
}
