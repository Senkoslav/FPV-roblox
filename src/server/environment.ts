const world = game.GetService("Workspace");

// Terrain and wind are created once on the server. Drainage and paint remain editable in Studio.
export function harbour() {
	const terrain = world.Terrain;
	world.GlobalWind = new Vector3(12, 0, -4);
	terrain.WaterColor = Color3.fromRGB(28, 73, 83);
	terrain.WaterReflectance = 0.63;
	terrain.WaterTransparency = 0.34;
	terrain.WaterWaveSize = 0.16;
	terrain.WaterWaveSpeed = 9;
	// Waterline at -4 studs. Keep the four-stud grid edges beneath the solid quay.
	for (const side of [-1, 1]) {
		terrain.FillBlock(new CFrame(0, -12, side * 652), new Vector3(2048, 16, 744), Enum.Material.Water);
		terrain.FillBlock(new CFrame(side * 662, -12, 0), new Vector3(724, 16, 560), Enum.Material.Water);
	}
	const clouds = new Instance("Clouds");
	clouds.Cover = 0.49;
	clouds.Density = 0.41;
	clouds.Color = Color3.fromRGB(239, 228, 216);
	clouds.Parent = terrain;

	for (const stack of world.WaitForChild("Dock17").GetChildren()) {
		if (stack.Name !== "Stack") continue;
		const outlet = stack.FindFirstChild("Outlet");
		if (!outlet || !outlet.IsA("BasePart")) continue;
		const steam = new Instance("ParticleEmitter");
		steam.Name = "Steam";
		steam.Texture = "rbxasset://textures/particles/smoke_main.dds";
		steam.EmissionDirection = Enum.NormalId.Top;
		steam.SpreadAngle = new Vector2(8, 8);
		steam.Rate = 4;
		steam.Lifetime = new NumberRange(8, 12);
		steam.Speed = new NumberRange(7, 10);
		steam.Rotation = new NumberRange(-180, 180);
		steam.RotSpeed = new NumberRange(-15, 15);
		steam.Drag = 0.37;
		steam.WindAffectsDrag = true;
		steam.Acceleration = new Vector3(0, 1.8, 0);
		steam.LightInfluence = 0.62;
		steam.Color = new ColorSequence(Color3.fromRGB(182, 183, 181), Color3.fromRGB(237, 232, 223));
		steam.Size = new NumberSequence(9, 44);
		steam.Transparency = new NumberSequence([
			new NumberSequenceKeypoint(0, 0.94),
			new NumberSequenceKeypoint(0.08, 0.72),
			new NumberSequenceKeypoint(0.46, 0.86),
			new NumberSequenceKeypoint(1, 1),
		]);
		steam.Parent = outlet;
	}
}
