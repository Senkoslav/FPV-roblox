const service=game.GetService("AnalyticsService");
const offline=game.GetService("RunService").IsStudio() || game.PlaceId===0;
const fields=Enum.AnalyticsCustomFieldKeys;
type Event="Spawn"|"ControlReady"|"FirstLaunch"|"Gate"|"Live"|"Contribution"|"FirstCamo"|"Result"|"NextAction"|"Leave"|"ProfileError"|"Resupply"|"Practice"|"Roster"|"Launch60"|"Match120";

// Optional actions (e.g. tutorial vs direct PvP) must not imply previous funnel steps.
export class Session {
	private seen=new Set<Event>();
	private born=time();
	private start?:number;
	private completed?:number;
	private outcome="none";
	private entry="loading";
	public cohort="unknown";
	public constructor(private player:Player) {}
	public log(name:Event,detail:string,value=1) {
		const tags={
			[fields.CustomField01.Name]:"0.7/"+this.cohort,
			[fields.CustomField02.Name]:this.entry,
			[fields.CustomField03.Name]:detail,
		};
		if(offline) {
			print("[LS07]",name,detail,value);
			return;
		}
		task.spawn(()=>{
			const [success]=pcall(()=>service.LogCustomEvent(this.player,"LS_"+name,value,tags));
			if(!success) warn("Lost Signal analytics unavailable",name);
		});
	}
	public once(name:Event,detail="first") {
		if(this.seen.has(name)) return;
		this.seen.add(name);
		if(name==="Spawn") this.entry=detail;
		if(name==="ControlReady") this.start=time();
		const seconds=math.round(time()-(this.start??this.born));
		this.log(name,detail,seconds);
		if(name==="Spawn") this.log("Roster",detail,game.GetService("Players").GetPlayers().size());
		if(name==="FirstLaunch" && this.start!==undefined && time()-this.start<=60) this.log("Launch60",detail);
		if(name==="Live" && time()-this.born<=120) this.log("Match120",detail);
	}
	public action(round:number) {
		if(this.completed!==undefined && round===this.completed+1) this.once("NextAction",this.outcome);
	}
	public result(round:number,outcome:string) {
		if(this.completed!==undefined) return;
		this.completed=round;
		this.outcome=outcome;
		this.once("Result",outcome);
	}
	public leave() {
		const stage=!this.start?"loading":this.seen.has("NextAction")?"continued":this.completed!==undefined?
			this.outcome:this.seen.has("Live")?"in_match":"waiting";
		this.once("Leave",stage);
	}
}
