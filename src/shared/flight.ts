// Translation uses studs and seconds. Torques use SI, with body axes +X right, +Y up, -Z forward.
export const METRES = 0.28;
export const STEP = 1 / 120;
export const RADIUS = 0.64;
const G = 9.81 / METRES;
const UP = new Vector3(0, 1, 0);

// LS-05, assumed 5" X frame. Parameters are tuning estimates, not measured hardware data.
const MASS = 0.62;
const ARM = 0.29 * METRES; // projection of a motor arm on either horizontal body axis
const INERTIA = new Vector3(0.00265, 0.0043, 0.00245);
const MAX_THRUST = 3.8 * G;
const MAX_FORCE = MASS * MAX_THRUST * METRES;
const TORQUE = new Vector3(ARM, 0.013, ARM).mul(MAX_FORCE);
const HOVER = math.sqrt(G / MAX_THRUST);
const IDLE = 0.065;
const LAG_UP = 1 - math.exp(-STEP / 0.032);
const LAG_DOWN = 1 - math.exp(-STEP / 0.043);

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
	// Relative shaft speeds, in the same order as the airframe: FL, RL, FR, RR.
	public readonly motors = [HOVER, HOVER, HOVER, HOVER];
	private rates = Vector3.zero;
	private heading: number;

	public constructor(spawn: CFrame, public mode: Mode = "Angle", private boost = 1) {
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
		// Momentum and rotor speeds survive switching controller.
	}

	public throttle() {
		return this.thrust / MAX_THRUST;
	}

	private targetRates(input: Sticks) {
		const { pitch, roll, yaw } = input;
		if (this.mode === "Acro") {
			return new Vector3(-pitch * 370, -yaw * 215, -roll * 370).mul(math.pi / 180);
		}
		this.heading -= math.rad(110) * yaw * STEP;
		const course = CFrame.Angles(0, this.heading, 0);
		const localVelocity = course.VectorToObjectSpace(this.velocity);
		// Braking is a real counter-bank. Ease it out as the pilot takes control.
		const stick = math.sqrt(pitch * pitch + roll * roll);
		const limit = math.atan(math.tan(math.rad(34))*this.boost) / math.max(1, stick);
		const brake = math.max(0, 1 - stick * 4) * math.min(0.052, math.rad(26) / math.max(1, this.velocity.Magnitude));
		const goal = course.mul(CFrame.Angles(
			-pitch * limit - localVelocity.Z * brake, 0, -roll * limit + localVelocity.X * brake,
		));
		const [axis, angle] = this.attitude.ToObjectSpace(goal).ToAxisAngle();
		return axis.mul(math.min(5, angle * 9.5));
	}

	private motor(index: number, requested: number) {
		const speed = this.motors[index];
		const target = math.sqrt(math.clamp(requested, IDLE * IDLE, 1));
		const result = speed + (target - speed) * (target > speed ? LAG_UP : LAG_DOWN);
		this.motors[index] = result;
		return result * result;
	}

	private spin(input: Sticks, collective: number) {
		const desired = this.targetRates(input);
		const momentum = this.rates.mul(INERTIA);
		const coupling = this.rates.Cross(momentum);
		const resistance = momentum.mul(1.8);
		const demand = desired.sub(this.rates).mul(28).mul(INERTIA).add(coupling).add(resistance).div(TORQUE);
		// X mixer. Scale torque together at saturation and shift collective to preserve steering.
		const a = demand.X - demand.Y - demand.Z;
		const b = -demand.X + demand.Y - demand.Z;
		const c = demand.X + demand.Y + demand.Z;
		const d = -demand.X - demand.Y + demand.Z;
		const low = math.min(a, b, c, d), high = math.max(a, b, c, d);
		const mix = math.min(1, (1 - IDLE * IDLE) / math.max(1e-6, high - low));
		const minPower = IDLE * IDLE - low * mix;
		const power = math.clamp(collective, minPower, math.max(minPower, 1 - high * mix));
		const fl = this.motor(0, power + a * mix);
		const rl = this.motor(1, power + b * mix);
		const fr = this.motor(2, power + c * mix);
		const rr = this.motor(3, power + d * mix);
		this.thrust = (fl + rl + fr + rr) * MAX_THRUST / 4;

		const torque = new Vector3(fl - rl + fr - rr, -fl + rl + fr - rr, -fl - rl + fr + rr).mul(TORQUE).mul(0.25);
		const acceleration = torque.sub(coupling).sub(resistance).div(INERTIA);
		this.rates = this.rates.add(acceleration.mul(STEP));
		const angle = this.rates.Magnitude * STEP;
		if (angle > 1e-7) {
			this.attitude = this.attitude.mul(CFrame.fromAxisAngle(this.rates.Unit, angle)).Orthonormalize();
		}
	}

	public step(input: Sticks, sweep: Sweep, floorGap = math.huge) {
		if (this.failure !== undefined) return;
		const oldUp = this.attitude.UpVector;
		// Body-normal drag is higher than edge-on drag. Thrust rises slightly close to a flat surface.
		const normalSpeed = this.velocity.Dot(oldUp);
		const drag = this.velocity.mul(0.11 + 0.0045 * this.velocity.Magnitude / (this.boost*this.boost))
			.add(oldUp.mul(0.004 / this.boost * math.abs(normalSpeed) * normalSpeed));
		const cushion = 1 + 0.11 * math.max(0, oldUp.Y) * math.exp(-math.max(0, floorGap) / 0.68);
		const demand = this.mode === "Angle"
			? (G + drag.Y + (input.lift * 19 - this.velocity.Y) * 5.5) / math.max(0.35, oldUp.Y)
			: G + input.lift * (input.lift > 0 ? MAX_THRUST - G : G);
		this.spin(input, demand / MAX_THRUST);
		const acceleration = this.attitude.UpVector.mul(this.thrust * cushion).sub(UP.mul(G)).sub(drag);
		this.velocity = this.velocity.add(acceleration.mul(STEP));
		this.travel(sweep);
		if (this.position.Y < -16) this.failure = "water";
		if (this.position.Y > 265 || math.abs(this.position.X) > 430 || math.abs(this.position.Z) > 410) {
			this.failure = "range";
		}
		if (this.failure) {
			this.velocity = Vector3.zero;
			this.thrust = 0;
			for (let i = 0; i < 4; i++) this.motors[i] = 0;
		}
	}

	private travel(sweep: Sweep) {
		// Resolve a second contact in the remaining time, for example along a wall into a corner.
		let remaining = STEP;
		for (let pass = 0; pass < 2; pass++) {
			const delta = this.velocity.mul(remaining);
			const distance = delta.Magnitude;
			if (distance < 1e-7) return;
			const hit = sweep(this.position, delta);
			if (!hit) {
				this.position = this.position.add(delta);
				return;
			}
			const travel = math.clamp(hit.Distance - 0.012, 0, distance);
			this.position = this.position.add(delta.mul(travel / distance));
			const incoming = math.max(0, -this.velocity.Dot(hit.Normal));
			if (incoming * METRES >= 4.5) {
				this.failure = "impact";
				return;
			}
			const tangent = this.velocity.add(hit.Normal.mul(incoming));
			const friction = math.max(0, 1 - 0.34 * incoming / math.max(0.01, tangent.Magnitude));
			this.velocity = tangent.mul(friction).add(hit.Normal.mul(incoming > 1 ? 0.08 * incoming : 0));
			remaining *= 1 - math.clamp(hit.Distance / distance, 0, 1);
		}
	}
}
