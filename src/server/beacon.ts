import { ROUND, SITES } from "../shared/match";
import { match, side } from "./objectives";
import { clearPath } from "./geometry";
import { Profile } from "./profiles";

const world=game.GetService("Workspace");
const sites=[new Vector3(-85,1.3,45),new Vector3(-5,1.3,4),new Vector3(108,1.3,-53)];
const floor=new RaycastParams();
floor.FilterType=Enum.RaycastFilterType.Include;
floor.FilterDescendantsInstances=[world.Terrain,world.WaitForChild("Front")];
floor.RespectCanCollide=true;
interface Runner {
	player:Player;
	profile:Profile;
	body:Model;
	root:BasePart;
	hum:Humanoid;
	pilot?:{core:Part;tank?:unknown};
}

// One optional side objective, on the same server as the main round.
export class Beacon {
	private crate=new Instance("Model");
	private round=0;
	private carrier?:Player;
	private left=0;
	private locks=new Map<Player,number>();
	private spotted=new Set<number>();
	private home=sites[0];
	private place=this.home;
	public constructor() {
		this.crate.Name="Recorder";
		function piece(name:string,w:number,h:number,d:number,x:number,y:number,color:string,neon=false) {
			const p=new Instance("Part");
			p.Name=name;
			p.Size=new Vector3(w,h,d);
			p.Position=new Vector3(x,y,0);
			p.Anchored=true;
			p.CanCollide=p.CanQuery=p.CanTouch=false;
			p.Material=neon?Enum.Material.Neon:Enum.Material.Metal;
			p.Color=Color3.fromHex(color);
			return p;
		}
		const shell=piece("Shell",2.4,1.5,1.48,0,0,"e66624");
		shell.Parent=this.crate;
		this.crate.PrimaryPart=shell;
		for(const s of [-1,1]) piece("Strap",.3,1.6,1.55,s*.8,0,"182127").Parent=this.crate;
		piece("Strobe",.95,.27,.68,0,.91,"ffdf89",true).Parent=this.crate;
	}
	public carrying(p:Player) {return this.carrier===p;}
	private stop() {
		this.left=0;
		this.crate.Parent=undefined;
		this.carrier=undefined;
		this.locks.clear();
		this.spotted.clear();
		world.SetAttribute("BeaconTime",0);
		world.SetAttribute("Carrier",undefined);
	}
	private destination(p:Player,at:Vector3) {
		let goal=side(p)>0?new Vector3(-94,2,123):new Vector3(173,2,-127);
		let closest=math.huge;
		SITES.forEach((s,i)=>{
			const v=new Vector3(s.x,2,s.z);
			const d=at.sub(v).Magnitude;
			if(match.sites[i].owner===side(p) && d<closest) {goal=v;closest=d;}
		});
		return goal;
	}
	public step(dt:number,units:Runner[]) {
		if(match.phase!=="live" || match.duel) {
			if(this.left>0) this.stop();
			return;
		}
		if(this.round!==match.round && match.remaining<=ROUND/2) {
			this.round=match.round;
			const blue=units.filter(u=>side(u.player)===1).size();
			if(blue<2 || units.size()-blue<2 || world.GetAttribute("DisableRecorder")) return;
			let best=-1;
			SITES.forEach((_,i)=>{
				const site=match.sites[i];
				const score=(site.contested?3:site.owner===0?1:0)+math.random();
				if(score>best) {best=score;this.home=sites[i];}
			});
			this.left=45;
			this.place=this.home;
			this.crate.PivotTo(new CFrame(this.place));
			this.crate.Parent=world;
			world.SetAttribute("BeaconArea",this.home.add(new Vector3(11,2,9)));
		}
		if(this.left<=0) return;
		this.left-=dt;
		if(this.left<=0) {this.stop();return;}
		world.SetAttribute("BeaconTime",math.ceil(this.left));
		const carrier=units.find(u=>u.player===this.carrier && u.hum.Health>0);
		if(carrier) {
			const pose=carrier.root.CFrame.mul(new CFrame(0,.35,1.25));
			this.crate.PivotTo(pose);
			this.place=carrier.root.Position;
			const target=this.destination(carrier.player,this.place);
			carrier.player.SetAttribute("BeaconTarget",target);
			if(this.place.sub(target).Magnitude<13) {
				if(side(carrier.player)>0) match.blue+=10; else match.red+=10;
				carrier.profile.award(match.round,"Deliver");
				this.stop();
				return side(carrier.player);
			}
			return;
		}
		if(this.carrier) {
			this.carrier=undefined;
			world.SetAttribute("Carrier",undefined);
			const ground=world.Raycast(this.place,new Vector3(0,-16,0),floor);
			this.place=ground?ground.Position.add(new Vector3(0,1.05,0)):this.home;
			this.crate.PivotTo(new CFrame(this.place));
			this.locks.clear();
		}
		for(const u of units) {
			if(u.hum.Health<=0) continue;
			const p=u.player;
			if(!u.pilot) {
				this.locks.delete(p);
				if(u.root.Position.sub(this.place).Magnitude<5 && clearPath(u.root.Position,this.place,[u.body])) {
					this.carrier=p;
					this.place=u.root.Position;
					p.SetAttribute("BeaconTarget",this.destination(p,this.place));
					world.SetAttribute("Carrier",p.UserId);
					this.locks.clear();
					return;
				}
			} else if(!u.pilot.tank && !this.spotted.has(side(p))) {
				const pose=u.pilot.core.CFrame;
				const path=this.place.sub(pose.Position);
				const focused=path.Magnitude<105 && pose.LookVector.Dot(path.Unit)>.91 && clearPath(pose.Position,this.place,[u.body]);
				const progress=focused?(this.locks.get(p)??0)+dt:0;
				this.locks.set(p,progress);
				if(progress>=2) {
					this.spotted.add(side(p));
					u.profile.award(match.round,"Scan");
				}
			}
			p.SetAttribute("Scan",math.min(100,math.floor((this.locks.get(p)??0)*50)));
			p.SetAttribute("BeaconTarget",this.spotted.has(side(p))?this.place:undefined);
		}
	}
}
