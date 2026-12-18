// The server owns reserves, eliminations and spent points. Clients can request a branch, never a value.
export const MAX_DRONES = 2;
export const MAX_RANK = 3;
export const RESTOCK = 15;
export const BRANCHES = ["Pistol", "Drone", "Armor", "Boots"] as const;
export type Branch = typeof BRANCHES[number];
export type Progress = Record<Branch, number> & { Kills: number };
export function fresh(): Progress {
	return { Kills: 0, Pistol: 0, Drone: 0, Armor: 0, Boots: 0 };
}
export function magazine(rank: number) { return 12 + 3 * rank; }
export function battery(rank: number) { return 35 + 10 * rank; }
export function health(rank: number) { return 100 + 10 * rank; }
export function movement(rank: number) { return 16 + 1.5 * rank; }
export function points(p: Progress) {
	return math.max(0, p.Kills - p.Pistol - p.Drone - p.Armor - p.Boots);
}
export function upgrade(p: Progress, branch: unknown) {
	if (points(p) < 1) return false;
	for (const b of BRANCHES) {
		if (b === branch && p[b] < MAX_RANK) {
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
	public reloadEnds = 0;
	private nextShot = 0;
	private nextLaunch = 0;

	public reset(rank: number) {
		this.drones = MAX_DRONES;
		this.ammo = magazine(rank);
		this.reloadEnds = 0;
		this.nextLaunch = this.nextShot = 0;
	}
	public shoot(now: number) {
		if (this.ammo <= 0 || this.reloadEnds > 0 || now < this.nextShot) return false;
		this.nextShot = now + 0.19;
		this.ammo--;
		return true;
	}
	public reload(now: number, rank: number) {
		if (this.reloadEnds > 0 || this.ammo === magazine(rank)) return false;
		this.reloadEnds = now + 1.45 - rank * 0.12;
		return true;
	}
	public finishReload(now: number, rank: number) {
		if (this.reloadEnds === 0 || now < this.reloadEnds) return false;
		this.reloadEnds = 0;
		this.ammo = magazine(rank);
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
