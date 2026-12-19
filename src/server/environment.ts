const world=game.GetService("Workspace");
const lighting=game.GetService("Lighting");
const land=world.Terrain;
const climate = new Map<BasePart,{color:Color3; material:Enum.Material}>();
const haze=lighting.FindFirstChildOfClass("Atmosphere")!;
const clouds=new Instance("Clouds");
const trenches=[
	[-192,52,68,0],[-52,192,-88,0],[-121,-67,-60,1],[105,152,132,0],
];

export function season(winter: boolean) {
	world.SetAttribute("Winter",winter);
	const surface=winter?Enum.Material.Snow:Enum.Material.Grass;
	land.FillBlock(new CFrame(0,-16,0),new Vector3(1280,28,1280),surface);
	// Expose soil on cut faces, with a snow/grass cap.
	land.FillBlock(new CFrame(0,-12,0),new Vector3(760,16,760),Enum.Material.Ground);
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
		if(part.Name==="CrownLeaves") {
			part.Transparency=winter?1:0;
			continue;
		}
		const tree=part.Name==="Leaves" || part.Name==="Brush";
		part.Color=winter ? (tree?base.color.Lerp(Color3.fromRGB(196,212,214),.63):Color3.fromRGB(201,211,220)) : base.color;
		part.Material=winter?Enum.Material.Snow:base.material;
	}
	clouds.Cover=winter?0.76:0.43;
	haze.Density=winter?0.367:0.29;
	haze.Color=winter?Color3.fromRGB(206,221,236):Color3.fromRGB(243,223,191);
	if (!world.GetAttribute("Night")) lighting.OutdoorAmbient=winter?Color3.fromRGB(130,152,178):Color3.fromRGB(125,132,145);
	lighting.ColorShift_Top=winter?Color3.fromRGB(32,45,57):Color3.fromRGB(95,58,27);
}
export function landscape(yard:Instance) {
	world.GlobalWind=new Vector3(11,0,4);
	land.SetMaterialColor(Enum.Material.Grass,Color3.fromRGB(100,114,64));
	land.SetMaterialColor(Enum.Material.Ground,Color3.fromRGB(107,83,60));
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
		if (item.IsA("BasePart") && (item.Name==="CrownLeaves" || item.Name==="Leaves" || item.Name==="Brush" || item.Name==="Ridge" || item.Name==="Roof" || item.Name==="Sandbag"))
			climate.set(item,{color:item.Color,material:item.Material});
	}
	season(false);
}
