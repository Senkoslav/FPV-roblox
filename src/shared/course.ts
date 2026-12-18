export interface Opening {
	CFrame: CFrame;
	Size: Vector3;
}

// Intersect the actual segment with the oriented gate plane. The front is local +Z.
export function crossing(gate: Opening, from: Vector3, to: Vector3, margin: number) {
	const a = gate.CFrame.PointToObjectSpace(from);
	const b = gate.CFrame.PointToObjectSpace(to);
	if (a.Z <= 0 || b.Z > 0) return undefined;
	const t = a.Z / (a.Z - b.Z);
	const at = a.Lerp(b, t);
	if (math.abs(at.X) > gate.Size.X / 2 - margin || math.abs(at.Y) > gate.Size.Y / 2 - margin) {
		return undefined;
	}
	return t;
}

export class TimeTrial {
	public next = 0;
	public best?: number;
	public last?: number;
	public started?: number;
	public finished?: number;

	public constructor(public readonly gates: Opening[], private readonly radius: number) {
		assert(gates.size() >= 2, "Route needs a start gate and a checkpoint");
	}

	public reset() {
		this.next = 0;
		this.started = undefined;
		this.finished = undefined;
		this.last = undefined;
	}

	public advance(from: Vector3, to: Vector3, time: number, dt: number) {
		const t = crossing(this.gates[this.next], from, to, this.radius);
		if (t === undefined) return;
		const now = time + t * dt;
		if (this.next === 0) {
			if (this.started !== undefined) {
				this.last = now - this.started;
				this.best = math.min(this.best ?? math.huge, this.last);
				this.finished = now;
			}
			// The same crossing starts the next lap, with no reset or dead time.
			this.started = now;
		}
		this.next = (this.next + 1) % this.gates.size();
	}
}
