const world=game.GetService("Workspace");
const lighting=game.GetService("Lighting");
const land=world.Terrain;
const climate = new Map<BasePart,{color:Color3; material:Enum.Material}>();
const haze=lighting.FindFirstChildOfClass("Atmosphere")!;
const clouds=new Instance("Clouds");
const trenches=[
	[-192,52,68,0],[-52,192,-88,0],[-121,-67,-60,1],[105,152,132,0],
];

// Two worn wheel lines fade to packed snow in winter. Paint before excavation
// so roads never bridge the open trenches or affect the height of the ground.
const lanes=[
	[-104,169,-106,92],[-106,92,-158,96],[-158,96,-193,112],
	[-106,92,-20,87],[-20,87,34,52],[34,52,34,-47],
	[34,-47,76,-62],[76,-62,138,-54],[138,-54,157,-116],
	[157,-116,157,-168],[-169,-115,-124,-105],[-124,-105,-106,-62],
];
function paths(winter:boolean) {
	for(const [ax,az,bx,bz] of lanes) {
		const start=new Vector3(ax,-6,az), finish=new Vector3(bx,-6,bz);
		const pose=CFrame.lookAt(start.Lerp(finish,.5),finish);
		const length=finish.sub(start).Magnitude;
		if(!winter) land.FillBlock(pose,new Vector3(13,8,length+3),Enum.Material.Ground);
		for(const side of [-1,1]) {
			land.FillBlock(pose.mul(new CFrame(3.9*side,0,0)),new Vector3(3.9,8,length+2),winter?Enum.Material.Glacier:Enum.Material.Mud);
		}
	}
}

export function illuminate(dark:boolean) {
	const winter=world.GetAttribute("Winter")===true;
	const grade=lighting.FindFirstChild("Grade") as ColorCorrectionEffect;
	world.SetAttribute("Night",dark);
	lighting.ClockTime=dark?1.5:winter?14.75:14.1;
	lighting.ExposureCompensation=dark?.38:winter?0:.22;
	lighting.Brightness=dark?.86:winter?2.16:2.85;
	lighting.Ambient=dark?Color3.fromRGB(50,59,78):Color3.fromRGB(54,61,73);
	lighting.OutdoorAmbient=dark?Color3.fromRGB(85,101,132):winter?Color3.fromRGB(130,152,178):Color3.fromRGB(143,149,154);
	lighting.ColorShift_Top=dark?Color3.fromRGB(14,22,38):winter?Color3.fromRGB(32,45,57):Color3.fromRGB(113,64,28);
	haze.Color=dark?Color3.fromRGB(80,98,132):winter?Color3.fromRGB(206,221,236):Color3.fromRGB(243,223,191);
	haze.Decay=winter || dark?Color3.fromRGB(143,161,182):Color3.fromRGB(245,191,140);
	haze.Glare=dark?0:winter?.07:.32;
	grade.TintColor=dark?Color3.fromRGB(218,230,251):winter?Color3.fromRGB(239,244,251):Color3.fromRGB(255,244,227);
	grade.Contrast=dark?-.025:.08;
	grade.Saturation=winter?-.29:-.14;
}

export function season(winter: boolean) {
	world.SetAttribute("Winter",winter);
	const surface=winter?Enum.Material.Snow:Enum.Material.Grass;
	land.FillBlock(new CFrame(0,-16,0),new Vector3(1280,28,1280),surface);
	// Expose soil on cut faces, with a snow/grass cap.
	land.FillBlock(new CFrame(0,-12,0),new Vector3(760,16,760),Enum.Material.Ground);
	paths(winter);
	// Keep grass and snow out of the four covered floors, including the entrances.
	for (const [x,z,width,depth] of [[34,5,54,84],[-193,138,40,55],[157,-189,37,49],[-169,-138,48,50]]) {
		land.FillBlock(new CFrame(x,-6,z),new Vector3(width,8,depth),Enum.Material.Ground);
	}
	for (const [lo,hi,n,turn] of trenches) {
		const mid=(lo+hi)/2;
		const pose=turn ? new CFrame(n,-4,mid) : new CFrame(mid,-4,n);
		const size=turn ? new Vector3(12,12,hi-lo) : new Vector3(hi-lo,12,12);
		land.FillBlock(pose,size,Enum.Material.Air);
	}
	for (const [x,z,r] of [[-94,17,14],[-33,131,12],[79,-121,13],[-129,-41,18],[62,84,10],[-45,-140,17],[137,11,14]]) {
		land.FillBall(new Vector3(x,-r+1,z),r,Enum.Material.Ground);
		land.FillBall(new Vector3(x,r*0.49,z),r*0.83,Enum.Material.Air);
	}
	for (const [part,base] of climate) {
		if(part.Name==="Roof snow") {
			part.Transparency=winter?0:1;
			continue;
		}
		if(part.Name==="CrownLeaves") {
			part.Transparency=winter?1:0;
			continue;
		}
		const tree=part.Name==="Fir" || part.Name==="Skirt" || part.Name==="Brush";
		part.Color=winter ? (tree?base.color.Lerp(Color3.fromRGB(196,212,214),.63):Color3.fromRGB(201,211,220)) : base.color;
		part.Material=winter?Enum.Material.Snow:base.material;
	}
	clouds.Cover=winter?.76:.43;
	haze.Density=winter?.367:.29;
	illuminate(world.GetAttribute("Night")===true);
}
export function landscape(yard:Instance) {
	world.GlobalWind=new Vector3(11,0,4);
	land.SetMaterialColor(Enum.Material.Grass,Color3.fromRGB(100,114,64));
	land.SetMaterialColor(Enum.Material.Ground,Color3.fromRGB(107,83,60));
	land.SetMaterialColor(Enum.Material.Mud,Color3.fromRGB(73,59,46));
	land.SetMaterialColor(Enum.Material.Glacier,Color3.fromRGB(154,165,175));
	clouds.Color=Color3.fromRGB(238,237,228);
	clouds.Density=0.5;
	clouds.Parent=land;
	for (const item of yard.GetDescendants()) {
		if (item.Name==="Embers" && item.IsA("BasePart")) {
			const smoke=new Instance("Smoke");
			smoke.Opacity=.32;
			smoke.RiseVelocity=9;
			smoke.Size=10;
			smoke.Color=Color3.fromRGB(71,68,64);
			smoke.Parent=item;
			const fire=new Instance("Fire");
			fire.Size=3;
			fire.Heat=4;
			fire.Parent=item;
		}
		if (item.IsA("BasePart") && (item.Name==="CrownLeaves" || item.Name==="Fir" || item.Name==="Skirt" || item.Name==="Brush" || item.Name==="Ridge" || item.Name==="Roof snow" || item.Name==="Sandbag"))
			climate.set(item,{color:item.Color,material:item.Material});
	}
	season(false);
}
