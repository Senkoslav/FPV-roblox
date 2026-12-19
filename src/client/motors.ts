// Creator Store: Drone Flying Sound Effect by chaovnhil. Referenced in place, never redistributed.
export const recording = "rbxassetid://114037851906101";
const windAsset = "rbxasset://sounds/action_falling.ogg";
const trim = [0.988, 1.014, 0.997, 1.006];
const soundService = game.GetService("SoundService");

function connect(source: Instance, target: Instance) {
	const wire = new Instance("Wire");
	wire.SourceInstance = source;
	wire.TargetInstance = target;
	wire.Parent = source;
}

export class MotorAudio {
	public readonly bus = new Instance("AudioFader");
	private group = new Instance("Folder");
	private voices = new Array<AudioPlayer>();
	private wind: AudioPlayer;
	private backup: AudioPlayer;
	private envelope = 0;
	private level = 1;
	private alarm=new Instance("AudioPlayer");
	private nextAlert=0;

	public constructor(playToSpeakers = true) {
		this.group.Name = "LS05";
		this.group.Parent = soundService;
		this.bus.Name = "AirframeMix";
		this.bus.Volume = 0;
		this.bus.Parent = this.group;
		this.alarm.Name="BatteryAlert";
		this.alarm.Asset="rbxassetid://9125531715";
		this.alarm.PlaybackRegion=new NumberRange(.17,.55);
		this.alarm.Volume=.32;
		this.alarm.Parent=this.group;
		connect(this.alarm,this.bus);
		if (playToSpeakers) {
			const output = new Instance("AudioDeviceOutput");
			output.Parent = this.group;
			connect(this.bus, output);
		}
		const filter = new Instance("AudioEqualizer");
		filter.LowGain = -3;
		filter.HighGain = -5;
		filter.Parent = this.group;
		connect(filter, this.bus);
		for (let i = 0; i < 4; i++) {
			// Stagger the loop boundaries to keep the four motors from beating in sync.
			const player = this.loop("Motor" + tostring(i + 1), recording, 0.45 + i * 0.31, 4.65 - i * 0.15, filter);
			this.voices.push(player);
		}
		this.wind = this.loop("Slipstream", windAsset, 0.3, 9.6, this.bus);
		// If CDN audio isn't ready, a periodic slice of bundled broadband noise supplies the rotor tone.
		this.backup = this.loop("RotorFallback", windAsset, 2.123, 2.129, filter);
	}

	private loop(name: string, asset: string, start: number, finish: number, target: Instance) {
		const player = new Instance("AudioPlayer");
		player.Name = name;
		player.Volume = 0;
		player.Asset = asset;
		player.Looping = true;
		player.PlaybackRegion = new NumberRange(start, finish);
		player.LoopRegion = player.PlaybackRegion;
		player.Parent = this.group;
		connect(player, target);
		player.Play();
		return player;
	}

	public warnBattery(seconds:number) {
		if (seconds>8 || time()<this.nextAlert || this.level===0) return;
		this.nextAlert=time()+(seconds<=3?.65:2);
		this.alarm.TimePosition=.17;
		this.alarm.Play();
	}

	public volume() {
		return this.level;
	}

	public cycle() {
		this.level = this.level === 1 ? 0.35 : this.level === 0.35 ? 0 : 1;
	}

	public update(motors: number[], speedMps: number, outside: boolean, paused: boolean, dt: number) {
		const response = 1 - math.exp(-28 * dt);
		let average = 0;
		let loaded = 0;
		for (let i = 0; i < this.voices.size(); i++) {
			const voice = this.voices[i];
			const rpm = motors[i];
			average += rpm * 0.25;
			const pitch = (0.44 + 1.28 * rpm) * trim[i];
			voice.PlaybackSpeed += (pitch - voice.PlaybackSpeed) * response;
			if (voice.IsReady) loaded++;
			const gain = voice.IsReady ? 0.035 + 0.18 * rpm : 0;
			voice.Volume += (gain - voice.Volume) * response;
		}
		const power = average > 0 && !paused ? this.level * (outside ? 0.74 : 1) : 0;
		this.envelope += (power - this.envelope) * (1 - math.exp(-dt * (power > 0 ? 11 : 21)));
		this.bus.Volume = paused || this.level === 0 || this.envelope < 0.001 ? 0 : this.envelope;
		this.backup.Volume += ((1 - loaded / 4) * 1.3 - this.backup.Volume) * response;
		this.backup.PlaybackSpeed = 0.46 + 2.17 * average;
		const air = math.clamp(speedMps / 27, 0, 1);
		this.wind.PlaybackSpeed = 0.72 + 0.55 * air;
		this.wind.Volume += (air * air * 0.56 - this.wind.Volume) * response;
	}

	public destroy() {
		this.group.Destroy();
	}
}
