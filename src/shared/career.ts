// Independent from combat points. No impact on equipment or weapon damage.
export interface Career {
	BestMs:number;
	XP:number;
	Week:number;
	Taken:number;
	Intercepts:number;
	Improved:number;
	Emblem:boolean;
}
export function blankCareer():Career {
	return {BestMs:0,XP:0,Week:0,Taken:0,Intercepts:0,Improved:0,Emblem:false};
}
export function weekId(epoch:number) {return math.floor((epoch+3*86400)/604800);}
export function readCareer(raw:unknown) {
	const c=blankCareer();
	if(!typeIs(raw,"table")) return c;
	const source=raw as Partial<Career>;
	for(const key of ["BestMs","XP","Week","Taken","Intercepts","Improved"] as const) {
		const v=source[key];
		if(typeIs(v,"number") && v>=0 && v<=1e9) c[key]=math.floor(v);
	}
	c.Emblem=source.Emblem===true;
	return c;
}
export function challenges(c:Career) {
	return (c.Taken>=3?1:0)+(c.Intercepts>=2?1:0)+(c.Improved>0?1:0);
}
export function updateWeek(c:Career,week:number) {
	if (week>c.Week) {
		c.Week=week;
		c.Taken=c.Intercepts=c.Improved=0;
	}
	if(challenges(c)>=2) c.Emblem=true;
}
export function finishCourse(c:Career,ms:number) {
	if(ms<=0 || (c.BestMs>0 && ms>=c.BestMs)) return false;
	if (c.BestMs>0) c.Improved=1;
	c.BestMs=ms;
	return true;
}
export function mergeCareer(old:Career,now:Career) {
	const result=readCareer(now);
	if (old.BestMs>0 && (result.BestMs===0 || old.BestMs<result.BestMs)) result.BestMs=old.BestMs;
	result.XP=math.max(now.XP,old.XP);
	result.Emblem=now.Emblem || old.Emblem;
	updateWeek(result,old.Week);
	if (old.Week===result.Week) {
		result.Taken=math.max(result.Taken,old.Taken);
		result.Intercepts=math.max(result.Intercepts,old.Intercepts);
		result.Improved=math.max(result.Improved,old.Improved);
	}
	updateWeek(result,result.Week);
	return result;
}

export type Merit="Capture"|"Kill"|"Assist"|"Intercept"|"Finish"|"Scan"|"Deliver";
export const MASTERY_STEP=60;
export const awards={Capture:40,Kill:25,Assist:15,Intercept:15,Finish:20,Scan:20,Deliver:20};
export class Contribution {
	public earned=0;
	private flags=[0,0,0];
	private victims=new Map<number,number>();
	private paid=false;
	private scanned=false;
	private delivered=false;
	public grant(reason:Merit,key=0,now=0) {
		if(this.paid) return 0;
		if (reason==="Capture") {
			if(this.flags[key]>=2) return 0;
			this.flags[key]++;
		}
		if (reason==="Kill" || reason==="Assist") {
			const last=this.victims.get(key);
			if(last!==undefined && now-last<12) return 0;
			this.victims.set(key,now);
		}
		if(reason==="Finish") {
			this.paid=true;
			if(this.earned===0) return 0;
		}
		if(reason==="Scan") {
			if(this.scanned) return 0;
			this.scanned=true;
		}
		if(reason==="Deliver") {
			if(this.delivered) return 0;
			this.delivered=true;
		}
		this.earned+=awards[reason];
		return awards[reason];
	}
}
