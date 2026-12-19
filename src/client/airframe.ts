import { recording } from "./motors";
// Visible to other players. The server owns the collision proxy.
const carbon = Color3.fromRGB(28, 33, 39);
const orange = Color3.fromRGB(255, 91, 24);
const alloy = Color3.fromRGB(105, 117, 124);
const mint = Color3.fromRGB(82, 255, 214);
const world = game.GetService("Workspace");

export class Airframe {
	private model = new Instance("Model");
	private buzz?:AudioPlayer;
	private rotors = new Array<Part>();
	private spin = [0, 0, 0, 0];
	private discs = new Array<Part>();

	public constructor() {
		this.model.Name = "LS-05";
		const piece = (name: string, size: Vector3, pose: CFrame, color: Color3, round = false) => {
			const part = new Instance("Part");
			part.Name = name;
			part.Size = size;
			part.CFrame = pose;
			part.Color = color;
			part.Material = color === mint ? Enum.Material.Neon : Enum.Material.Metal;
			if (round) part.Shape = Enum.PartType.Cylinder;
			part.Anchored = true;
			part.CanCollide = false;
			part.CanTouch = false;
			part.CanQuery = false;
			part.Parent = this.model;
			return part;
		};
		this.model.PrimaryPart = piece("Deck", new Vector3(0.19, 0.046, 0.48), CFrame.identity, carbon);
		piece("Cell", new Vector3(0.16, 0.105, 0.29), new CFrame(0, 0.08, 0.04), alloy);
		piece("Strap", new Vector3(0.174, 0.119, 0.073), new CFrame(0, 0.08, 0.06), orange);
		piece("Camera", new Vector3(0.12, 0.12, 0.1), new CFrame(0, 0.05, -0.22), orange);
		piece("Lens", new Vector3(0.05, 0.081, 0.081), new CFrame(0, 0.06, -0.28).mul(CFrame.Angles(0, math.pi / 2, 0)), carbon, true);
		piece("Tail", new Vector3(0.14, 0.032, 0.022), new CFrame(0, 0.005, 0.245), mint);
		piece("Antenna", new Vector3(0.02, 0.22, 0.02), new CFrame(0, 0.09, 0.27).mul(CFrame.Angles(0.48, 0, 0)), carbon);
		piece("Cap", new Vector3(0.06, 0.049, 0.06), new CFrame(0, 0.2, 0.324), orange);
		piece("Skid", new Vector3(0.15, 0.032, 0.36), new CFrame(0, -0.056, 0.01), alloy);
		piece("Battery plug", new Vector3(0.061, 0.043, 0.057), new CFrame(0.044, 0.073, 0.208), orange);
		for (const i of [-1, 1]) {
			piece("Arm", new Vector3(0.82, 0.034, 0.058), CFrame.Angles(0, i * math.pi / 4, 0), carbon);
			for (const j of [-1, 1]) {
				const x = i * 0.29, z = j * 0.29;
				const motor = new CFrame(x, 0.025, z).mul(CFrame.Angles(0, 0, math.pi / 2));
				piece("Motor", new Vector3(0.079, 0.105, 0.105), motor, orange, true);
				piece("Bell", new Vector3(0.028, 0.11, 0.11), motor.add(new Vector3(0, 0.036, 0)), carbon, true);
				piece("Nut", new Vector3(0.033, 0.042, 0.042), motor.add(new Vector3(0, 0.075, 0)), alloy, true);
				piece("Isolator", new Vector3(0.049, 0.08, 0.08), motor.add(new Vector3(0, -0.057, 0)), carbon, true);
				const disc = piece("Blur", new Vector3(0.012, 0.45, 0.45), motor.add(new Vector3(0, 0.06, 0)), alloy, true);
				disc.Transparency = 0.74;
				this.discs.push(disc);
				this.rotors.push(piece("Prop", new Vector3(0.45, 0.012, 0.046), new CFrame(x, 0.088, z), carbon));
			}
		}
	}

	public show(pose: CFrame, dt: number, motors: number[]) {
		this.model.Parent = world;
		this.model.PivotTo(pose);
		if (!this.buzz) {
			const emitter=new Instance("AudioEmitter",this.model.PrimaryPart);
			emitter.Name="Rotors";
			emitter.AudioInteractionGroup="LostSignalWeapons";
			emitter.DistanceAttenuationMode=Enum.DistanceAttenuationMode.Custom;
			emitter.SetDistanceAttenuation({5:1,35:.59,85:.26,165:0});
			this.buzz=new Instance("AudioPlayer",emitter);
			this.buzz.Asset=recording;
			this.buzz.Looping=true;
			this.buzz.LoopRegion=new NumberRange(.75,4.55);
			this.buzz.TimePosition=.75;
			const wire=new Instance("Wire",emitter);
			wire.SourceInstance=this.buzz;
			wire.TargetInstance=emitter;
			this.buzz.Play();
		}
		const rpm=(motors[0]+motors[1]+motors[2]+motors[3])/4;
		this.buzz.Volume=.21+.38*rpm;
		this.buzz.PlaybackSpeed=.47+rpm*1.21;
		this.rotors.forEach((rotor, index) => {
			const x = index < 2 ? -0.29 : 0.29;
			const z = index % 2 === 0 ? -0.29 : 0.29;
			const direction = x * z > 0 ? 1 : -1;
			this.spin[index] = (this.spin[index] + dt * 70 * motors[index]) % (math.pi * 2);
			this.discs[index].Transparency = 1 - 0.35 * math.sqrt(motors[index]);
			rotor.Transparency = 0.68 * math.sqrt(motors[index]);
			rotor.CFrame = pose.mul(new CFrame(x, 0.088, z)).mul(CFrame.Angles(0, this.spin[index] * direction, 0));
		});
	}

	public destroy() { this.model.Destroy(); }

	public hide() {
		this.model.Parent = undefined;
	}
}
