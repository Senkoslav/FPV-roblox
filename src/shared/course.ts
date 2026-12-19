// Fixed start and stock tune keep personal times comparable across upgrades.
export const START=new Vector3(-94,10,123);
export const GATES=[
	new Vector3(-94,10,98),new Vector3(-90,11,65),
	new Vector3(-98,11,31),new Vector3(-94,10,-10),
];
export const APERTURE=7;
export const LIMIT=60;
export function clockText(ms:number) {
	return ms>0 ? string.format("%.2f",ms/1000) : "—";
}

// Intersect the actual path segment, not just the end position. A missed gate
// can be retried by flying back through it, but later gates never count early.
export class Course {
	public index=0;
	public elapsed=0;
	public move(from:Vector3,to:Vector3,dt:number) {
		const gate=GATES[this.index];
		if (!gate) return false;
		this.elapsed+=dt;
		const dz=to.Z-from.Z;
		if (math.abs(dz)<1e-6) return false;
		const t=(gate.Z-from.Z)/dz;
		if (t<=0 || t>1) return false;
		const point=from.Lerp(to,t);
		if (math.abs(point.X-gate.X)>APERTURE || math.abs(point.Y-gate.Y)>APERTURE) return false;
		this.index++;
		return true;
	}
	public finished() { return this.index===GATES.size(); }
	public record() {return math.max(1,math.round(this.elapsed*1000));}
}
