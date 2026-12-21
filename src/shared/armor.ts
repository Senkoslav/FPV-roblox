export const TRACK_REPAIR_DURATION = 6.0;
export const trackRepairDuration=TRACK_REPAIR_DURATION;
export const armorConfig = {
	hp:200, fpvDamage:[120,105,100], shell:100, bullet:5, respawn:15, entryRadius:14,
	topSpeed:23, reverseSpeed:12, acceleration:13, braking:25, turnRate:1.35,
	steeringResponse:8, suspensionResponse:11, rideHeight:1.6, maxStep:1.15,
	turretRate:1.52, elevationRate:.65, minElevation:-.16, maxElevation:.39,
	reload:2.5, shotRange:450, crewShotDamage:110, hitPoints:5, killPoints:20,
	multipliers:{Hull:1,Front:.45,Turret:1, Ammo:2, Engine:2, Rear:2, Roof:2, LeftTrack:0, RightTrack:0},
};
export type Zone=keyof typeof armorConfig.multipliers;
export const zoneGroup:Record<Zone,string>={
	Front:"hull_front",Hull:"hull_side",Turret:"turret",LeftTrack:"track_left",RightTrack:"track_right",
	Ammo:"critical",Engine:"critical",Rear:"critical",Roof:"critical",
};

export class Armor {
	public hp=armorConfig.hp;
	public repairAt=0;
	public left=false;
	public right=false;
	public immobilized(now:number) { return now<this.repairAt; }
	public strike(zone:Zone,now:number,damage=armorConfig.fpvDamage[0]) {
		if(this.hp<=0) return;
		if(zone==="LeftTrack" || zone==="RightTrack") {
			if(!this.immobilized(now)) this.left=this.right=false;
			if(zone==="LeftTrack") this.left=true;
			else this.right=true;
			this.repairAt=now+TRACK_REPAIR_DURATION;
		} else {
			this.hp=math.max(0,this.hp-math.round(damage*armorConfig.multipliers[zone]));
		}
	}
}
