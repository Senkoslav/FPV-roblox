// Occupation is signed. A challenger must first neutralize the previous owner.
export type Side=1|-1;
export const ROUND=300, BREAK=10, GOAL=200, CAPTURE=5, RADIUS=19;
export const DUEL_TIME=150, DUEL_GOAL=75;
export const SITES=[
	{letter:"A",x:-110,z:68,ru:"Окопы",en:"Trenches"},
	{letter:"B",x:25,z:25,ru:"Ферма",en:"Farm"},
	{letter:"C",x:127,z:-88,ru:"Посадка",en:"Grove"},
];

export class Site {
	public owner=0;
	public progress=0;
	public contested=false;

	public advance(dt:number,blue:boolean,red:boolean) {
		this.contested=blue && red;
		if (this.contested) return 0;
		const direction=blue?1:red?-1:0;
		const target=direction || this.owner;
		const gap=target-this.progress;
		const step=dt/CAPTURE;
		this.progress+=math.clamp(gap,-step,step);
		if (math.abs(this.progress-target)<1e-6) this.progress=target;
		if (this.owner*this.progress<=0) this.owner=0;
		if (direction!==0 && this.progress===direction && this.owner!==direction) {
			this.owner=direction;
			return direction;
		}
		return 0;
	}
}

export class Match {
	public phase:"practice"|"live"|"result"="practice";
	public blue=0;
	public red=0;
	public remaining=0;
	public sites=[new Site(),new Site(),new Site()];
	public duel=false;
	public goal=GOAL;
	public round=0;
	private tick=0;
	public active(i:number) {return !this.duel || i===1;}

	public reset(live:boolean,small=false) {
		this.phase=live?"live":"practice";
		this.duel=live && small;
		if(live) this.round++;
		this.goal=this.duel?DUEL_GOAL:GOAL;
		this.remaining=live?(this.duel?DUEL_TIME:ROUND):0;
		this.tick=this.blue=this.red=0;
		this.sites=[new Site(),new Site(),new Site()];
	}

	public step(dt:number,both:boolean,small=false) {
		if (this.phase==="result") {
			this.remaining-=dt;
			if (this.remaining<=0) this.reset(both,small);
			return;
		}
		if (this.phase==="practice") {
			if (both) this.reset(true,small);
			return;
		}
		if (!both) { this.reset(false);return; }
		this.tick+=math.min(dt,this.remaining);
		this.remaining-=dt;
		while(this.tick>=1) {
			this.tick-=1;
			for (let i=0;i<this.sites.size();i++) {
				if(!this.active(i)) continue;
				const site=this.sites[i];
				if (site.contested) continue;
				if (site.owner===1) this.blue++;
				if (site.owner===-1) this.red++;
			}
			if (this.blue>=this.goal || this.red>=this.goal) break;
		}
		if (this.remaining<=0 || this.blue>=this.goal || this.red>=this.goal) {
			this.phase="result";
			this.remaining=BREAK;
		}
	}
	public winner() {return math.sign(this.blue-this.red);}
}
