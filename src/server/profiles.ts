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

export class Profile {
	public stats = fresh();
	public ready=false;
	private saving=false;
	private lastSaved=0;
	private revision=0;
	private key: string;
	public constructor(private player: Player) {
		this.key="Player_"+player.UserId;
	}
	public load() {
		if (storage) {
			const [success,data]=pcall(()=>storage.GetAsync(this.key));
			if (!success) {
				warn("Lost Signal: skipping persistence after failed load",data);
				this.player.SetAttribute("SessionOnly",true);
			} else this.stats=decode(data);
		} else this.player.SetAttribute("SessionOnly",true);
		this.ready=true;
		this.sync();
	}
	public sync() {
		const p=this.player;
		this.revision++;
		p.SetAttribute("Kills",this.stats.Kills);
		p.SetAttribute("Points",points(this.stats));
		for (const b of BRANCHES) p.SetAttribute(b,this.stats[b]);
	}
	public save(final = false) {
		if (!storage || !this.ready || this.player.GetAttribute("SessionOnly")) return;
		if (final) while (this.saving) task.wait(0.1);
		if (this.saving || this.lastSaved===this.revision) return;
		this.saving=true;
		const rev=this.revision;
		const snapshot={...this.stats};
		for (let retry=0;retry<3;retry++) {
			const [ok]=pcall(()=>storage.UpdateAsync(this.key,(raw)=>{
				const old=decode(raw);
				// Don't let a late save undo already earned progression.
				const merged=table.clone(snapshot);
				merged.Kills=math.max(old.Kills,snapshot.Kills);
				for (const b of BRANCHES) merged[b]=math.max(old[b],snapshot[b]);
				let spent=0;
				for(const b of BRANCHES) spent+=merged[b];
				if (spent>merged.Kills) return $tuple(old);
				return $tuple(merged,[this.player.UserId]);
			}));
			if (ok) {this.lastSaved=rev;break;}
			task.wait(1+retry);
		}
		if (this.lastSaved!==rev) warn("Lost Signal: progress save failed",this.key);
		this.saving=false;
	}
}
