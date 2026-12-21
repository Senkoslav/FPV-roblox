import { Session } from "./analytics";
import { blankCareer, Contribution, finishCourse, MASTERY_STEP, mergeCareer, Merit, readCareer, updateWeek, weekId } from "../shared/career";
import { BRANCHES, cap, fresh, points, Progress } from "../shared/combat";

const offline = game.GetService("RunService").IsStudio() || game.GameId === 0;
const storage = offline ? undefined : game.GetService("DataStoreService").GetDataStore("Dock17_Progress_1");

function decode(raw: unknown) {
	const out=fresh();
	if (!typeIs(raw,"table")) return out;
	const record=raw as Partial<Progress>;
	function value(v: unknown, limit: number) {
		return typeIs(v,"number") && v>=0 && v<=limit ? math.floor(v) : 0;
	}
	out.Kills=value(record.Kills,1e9);
	for(const b of BRANCHES) out[b]=math.min(points(out),value(record[b],cap(b)));
	return out;
}

// Each receipt is the last local snapshot, not the combined total. If a
// successful write loses its response, the next UpdateAsync adds only new gains.
interface Receipt {
	id:string;
	Kills:number;
	XP:number;
	Week:number;
	Taken:number;
	Intercepts:number;
}
function recent(raw:unknown) {
	const list=new Array<Receipt>();
	if(!typeIs(raw,"table")) return list;
	const records=(raw as {Receipts?:Receipt[]}).Receipts;
	if(!typeIs(records,"table")) return list;
	for(const item of records) {
		if(!typeIs(item,"table") || !typeIs(item.id,"string")) continue;
		const c=readCareer(item);
		list.push({id:item.id,Kills:decode(item).Kills,XP:c.XP,Week:c.Week,Taken:c.Taken,Intercepts:c.Intercepts});
		if(list.size()===8) break;
	}
	return list;
}

// Retain per-round limits across deaths and fast reconnects on the same server.
let ledgerRound=0;
const ledger=new Map<number,Contribution>();
export class Profile {
	public stats = fresh();
	public session:Session;
	public career=blankCareer();
	private contribution=new Contribution();
	private firstAction?:Merit;
	private sessionId=game.GetService("HttpService").GenerateGUID(false);
	private baseline?:Receipt;
	private receipt():Receipt {
		const {XP,Week,Taken,Intercepts}=this.career;
		return {id:this.sessionId,Kills:this.stats.Kills,XP,Week,Taken,Intercepts};
	}
	private round=-1;
	public ready=false;
	private saving=false;
	private lastSaved=0;
	private revision=0;
	private key: string;
	public constructor(private player: Player, private store=storage) {
		this.key="Player_"+player.UserId;
		this.session=new Session(player);
	}
	public load() {
		const store=this.store;
		if (store) {
			const [success,data]=pcall(()=>store.GetAsync(this.key));
			if (!success) {
				warn("Lost Signal: skipping persistence after failed load",data);
				this.player.SetAttribute("SessionOnly",true);
				this.session.log("ProfileError","load");
			} else {
				this.session.cohort=data===undefined?"new":"returning";
				this.stats=decode(data);
				this.career=readCareer(data);
			}
		} else this.player.SetAttribute("SessionOnly",true);
		this.baseline=this.receipt();
		this.ready=true;
		this.sync();
	}
	public begin(round:number) {
		if(round===this.round) return;
		this.round=round;
		if(ledgerRound!==round) {
			ledger.clear();
			ledgerRound=round;
		}
		this.contribution=ledger.get(this.player.UserId)??new Contribution();
		ledger.set(this.player.UserId,this.contribution);
		this.player.SetAttribute("RoundXP",this.contribution.earned);
		this.session.once("Live");
	}
	public award(round:number,reason:Merit,key=0) {
		this.begin(round);
		const grant=this.contribution.grant(reason,key,time());
		if(grant===0) return;
		if(reason!=="Finish") {
			if(this.firstAction===undefined) this.firstAction=reason;
			this.session.action(round);
			this.session.once("Contribution",reason);
		}
		this.rollWeek();
		if(reason==="Capture") this.career.Taken++;
		if(reason==="Intercept") this.career.Intercepts++;
		const before=this.career.XP;
		this.career.XP+=grant;
		if(before<MASTERY_STEP && this.career.XP>=MASTERY_STEP)
			this.session.once("FirstCamo",this.firstAction??"rejoin");
		this.player.SetAttribute("RoundXP",this.contribution.earned);
		this.sync();
	}
	public record(ms:number) {
		this.rollWeek();
		const best=finishCourse(this.career,ms);
		if(best) this.sync();
		return best;
	}
	public rollWeek() {updateWeek(this.career,weekId(os.time()));}
	public sync() {
		const p=this.player;
		this.revision++;
		this.rollWeek();
		for(const key of ["XP","BestMs","Taken","Intercepts","Improved","Emblem"] as const)
			p.SetAttribute(key,this.career[key]);
		p.SetAttribute("Kills",this.stats.Kills);
		p.SetAttribute("Points",points(this.stats));
		for (const b of BRANCHES) p.SetAttribute(b,this.stats[b]);
	}
	public save(final = false) {
		const store=this.store;
		if (!store || !this.ready || this.player.GetAttribute("SessionOnly")) return;
		if (final) while (this.saving) task.wait(0.1);
		if (this.saving || this.lastSaved===this.revision) return;
		this.saving=true;
		const rev=this.revision;
		const snapshot={...this.stats};
		const career={...this.career};
		const stamp=this.receipt();
		const baseline=this.baseline!;
		for (let retry=0;retry<3;retry++) {
			const [ok]=pcall(()=>store.UpdateAsync(this.key,(raw)=>{
				const old=decode(raw);
				const past=readCareer(raw);
				const history=recent(raw);
				const prior=history.find(r=>r.id===stamp.id)??baseline;
				const receipts=[stamp];
				for(const r of history) if(r.id!==stamp.id && receipts.size()<8) receipts.push(r);
				// Don't let a late save undo already earned progression.
				const merged=table.clone(snapshot);
				merged.Kills=math.max(snapshot.Kills,old.Kills+math.max(0,stamp.Kills-prior.Kills));
				for (const b of BRANCHES) merged[b]=math.max(old[b],snapshot[b]);
				let spent=0;
				for(const b of BRANCHES) spent+=merged[b];
				// Conflicting purchases: keep committed upgrades and refund the
				// disputed purchase, preserving earned eliminations.
				const safe=spent>merged.Kills?{...old,Kills:merged.Kills}:merged;
				const combined=mergeCareer(past,career);
				combined.XP=math.max(career.XP,past.XP+math.max(0,stamp.XP-prior.XP));
				if(past.Week===stamp.Week) {
					for(const key of ["Taken","Intercepts"] as const) {
						const delta=stamp[key]-(prior.Week===stamp.Week?prior[key]:0);
						combined[key]=math.max(combined[key],past[key]+math.max(0,delta));
					}
					updateWeek(combined,stamp.Week);
				}
				return $tuple({...safe,...combined,Version:2,Receipts:receipts},[this.player.UserId]);
			}));
			if (ok) {this.baseline=stamp;this.lastSaved=rev;break;}
			task.wait(1+retry);
		}
		if (this.lastSaved!==rev) {
			warn("Lost Signal: progress save failed",this.key);
			this.session.log("ProfileError","save");
		}
		this.saving=false;
	}
}
