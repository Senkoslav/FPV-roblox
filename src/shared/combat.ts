// The server owns reserves, eliminations and spent points. Clients can request a branch, never a value.
export const MAX_DRONES = 2;
export const MAX_RANK = 3;
export const RESTOCK = 15;
export const BRANCHES = ["Pistol", "Drone", "Speed", "Range", "Camera", "Armor", "Boots"] as const;
export type Branch = typeof BRANCHES[number];
export type Progress = Record<Branch, number> & { Kills: number };
export function fresh(): Progress {
	return { Kills: 0, Pistol: 0, Drone: 0, Speed: 0, Range: 0, Camera: 0, Armor: 0, Boots: 0 };
}
export const WEAPONS = [
	{ name:"P-9", level:1, rounds:12, reload:1.45, interval:0.19, damage:34, auto:false, reach:320, length:1.37 },
	{ name:"V-24", level:3, rounds:24, reload:1.66, interval:0.084, damage:17, auto:true, reach:240, length:2.08 },
	{ name:"AR-7", level:6, rounds:30, reload:1.93, interval:0.125, damage:24, auto:true, reach:460, length:3.26 },
	{ name:"M-12", level:10, rounds:8, reload:2.1, interval:0.5, damage:62, auto:false, reach:640, length:3.86 },
];
export function unlocked(id: number, kills: number) {
	return id>=0 && id<WEAPONS.size() && id===math.floor(id) && kills+1>=WEAPONS[id].level;
}
export function magazine(rank: number, id=0) { return WEAPONS[id].rounds + 3 * rank; }
export function signal(rank: number) { return 68 + 30*rank; } // metres
export function boost(rank: number) { return 1+0.12*rank; }
export function cap(key: Branch) {return key==="Camera" ? 1 : MAX_RANK;}
export function battery(rank: number) { return 35 + 10 * rank; }
export function health(rank: number) { return 100 + 10 * rank; }
export function movement(rank: number) { return 16 + 1.5 * rank; }
export function points(p: Progress) {
	let free=p.Kills;
	for (const b of BRANCHES) free-=p[b];
	return math.max(0,free);
}
export function upgrade(p: Progress, branch: unknown) {
	if (points(p) < 1) return false;
	for (const b of BRANCHES) {
		if (b === branch && p[b] < cap(b)) {
			p[b]++;
			return true;
		}
	}
	return false;
}
export function validAxis(v: unknown): v is number {
	return typeIs(v, "number") && v >= -1 && v <= 1;
}
export function damageAt(distance: number, rank: number, direct: boolean) {
	if (direct) return 150;
	return math.max(0, math.floor(135 * (1 - distance / (15 + rank))));
}

export class Loadout {
	public drones = MAX_DRONES;
	public ammo = 12;
	public weapon = 0;
	private clips = new Array<number>();
	public switchTo(id: number, kills: number) {
		if (!unlocked(id,kills) || id===this.weapon) return false;
		this.clips[this.weapon]=this.ammo;
		this.weapon=id;
		this.ammo=this.clips[id];
		this.reloadEnds=0;
		return true;
	}
	public reloadEnds = 0;
	public reloadDuration = 0;
	private nextShot = 0;
	private nextLaunch = 0;

	public reset(rank: number, reserve=MAX_DRONES) {
		this.drones = math.clamp(reserve,1,MAX_DRONES);
		this.weapon=0;
		this.clips=WEAPONS.map((_,i)=>magazine(rank,i));
		this.ammo = magazine(rank,this.weapon);
		this.reloadEnds = 0;
		this.nextLaunch = this.nextShot = 0;
	}
	public shoot(now: number) {
		if (this.ammo <= 0 || this.reloadEnds > 0 || now < this.nextShot) return false;
		this.nextShot = now + WEAPONS[this.weapon].interval;
		this.ammo--;
		return true;
	}
	public reload(now: number, rank: number) {
		if (this.reloadEnds > 0 || this.ammo === magazine(rank,this.weapon)) return false;
		this.reloadDuration = WEAPONS[this.weapon].reload - rank * 0.12 + (this.ammo===0 ? 0.34 : 0);
		this.reloadEnds = now + this.reloadDuration;
		return true;
	}
	public finishReload(now: number, rank: number) {
		if (this.reloadEnds === 0 || now < this.reloadEnds) return false;
		this.reloadEnds = 0;
		this.ammo = magazine(rank,this.weapon);
		return true;
	}
	public launch(now: number) {
		if (this.drones < 1 || now < this.nextLaunch) return false;
		this.nextLaunch = now + 0.75;
		this.reloadEnds = 0;
		this.drones--;
		return true;
	}
	public replenish(distance: number, ready: boolean) {
		if (!ready || this.drones !== 0 || !(distance <= 10)) return false;
		this.drones = MAX_DRONES;
		return true;
	}
}
