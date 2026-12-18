// The solver runs in studs and seconds. Positive inputs mean forward, right, right turn, climb.
export const METRES = 0.28;
export const STEP = 1 / 120;
export const RADIUS = 0.62;
const G = 9.81 / METRES;
const MAX_THRUST = 3.8 * G;
const UP = new Vector3(0, 1, 0);

export type Mode = "Angle" | "Acro";
export interface Sticks {
	pitch: number;
	roll: number;
	yaw: number;
	lift: number;
}
export interface Contact {
	Distance: number;
	Normal: Vector3;
}
export type Sweep = (from: Vector3, displacement: Vector3) => Contact | undefined;
export type Failure = "impact" | "range" | "water";

export function expo(raw: number) {
	const magnitude = math.clamp((math.abs(raw) - 0.09) / 0.91, 0, 1);
	return math.sign(raw) * magnitude * (0.62 + 0.38 * magnitude * magnitude);
}

export class Aircraft {
	public position: Vector3;
	public velocity = Vector3.zero;
	public attitude: CFrame;
	public thrust = G;
	public failure?: Failure;
	private rates = Vector3.zero;
	private heading: number;

	public constructor(spawn: CFrame, public mode: Mode = "Angle") {
		this.position = spawn.Position;
		this.attitude = spawn.Rotation;
		this.heading = this.bearing();
	}

	private bearing() {
		const look = this.attitude.LookVector;
		return math.atan2(-look.X, -look.Z);
	}

	public toggle() {
		this.mode = this.mode === "Angle" ? "Acro" : "Angle";
		this.heading = this.bearing();
		this.rates = Vector3.zero;
	}

	public throttle() {
		return this.thrust / MAX_THRUST;
	}

	private updateAttitude(input: Sticks) {
		const { pitch, roll, yaw } = input;
		if (this.mode === "Angle") {
			this.heading -= math.rad(110) * yaw * STEP;
			const limit = math.rad(32) / math.max(1, math.sqrt(pitch * pitch + roll * roll));
			const target = CFrame.Angles(0, this.heading, 0).mul(CFrame.Angles(-pitch * limit, 0, -roll * limit));
			this.attitude = this.attitude.Lerp(target, 1 - math.exp(-10 * STEP));
		} else {
			const target = new Vector3(-pitch * 340, -yaw * 210, -roll * 340).mul(math.pi / 180);
			this.rates = this.rates.Lerp(target, 1 - math.exp(-19 * STEP));
			const rotation = this.rates.mul(STEP);
			if (rotation.Magnitude > 1e-7) {
				this.attitude = this.attitude.mul(CFrame.fromAxisAngle(rotation.Unit, rotation.Magnitude)).Orthonormalize();
			}
		}
	}

	public step(input: Sticks, sweep: Sweep) {
		if (this.failure !== undefined) return;
		this.updateAttitude(input);
		const up = this.attitude.UpVector;
		const assist = this.mode === "Angle";
		// In Angle, stick height commands vertical speed. In Acro the centre is level hover thrust.
		const demand = assist
			? (G + (input.lift * 19 - this.velocity.Y) * 5.5) / math.max(0.35, up.Y)
			: G + input.lift * (input.lift > 0 ? MAX_THRUST - G : G);
		this.thrust += (math.clamp(demand, 0, MAX_THRUST) - this.thrust) * (1 - math.exp(-26 * STEP));

		const drag = 0.11 + 0.0048 * this.velocity.Magnitude;
		let acceleration = up.mul(this.thrust).sub(UP.mul(G)).sub(this.velocity.mul(drag));
		if (assist && math.abs(input.pitch) + math.abs(input.roll) < 0.05) {
			const horizontal = new Vector3(this.velocity.X, 0, this.velocity.Z);
			acceleration = acceleration.sub(horizontal.mul(1.6));
		}
		this.velocity = this.velocity.add(acceleration.mul(STEP));
		const delta = this.velocity.mul(STEP);
		const distance = delta.Magnitude;
		if (distance < 1e-7) return;
		const hit = sweep(this.position, delta);
		if (hit) {
			// Distance is centre travel, not the surface contact point.
			const travel = math.clamp(hit.Distance - 0.012, 0, distance);
			this.position = this.position.add(delta.mul(travel / distance));
			const incoming = math.max(0, -this.velocity.Dot(hit.Normal));
			if (incoming * METRES >= 4.5) this.failure = "impact";
			this.velocity = this.velocity.add(hit.Normal.mul(1.08 * incoming)).mul(0.93);
		} else {
			this.position = this.position.add(delta);
		}
		if (this.position.Y < -4) this.failure = "water";
		if (this.position.Y > 265 || math.abs(this.position.X) > 430 || math.abs(this.position.Z) > 410) {
			this.failure = "range";
		}
		if (this.failure) this.velocity = Vector3.zero;
	}
}
