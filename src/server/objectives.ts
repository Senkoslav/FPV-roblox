import { Match, RADIUS, SITES, Side } from "../shared/match";

const world=game.GetService("Workspace");
const teams=game.GetService("Teams");
function team(name:string,color:"Bright blue"|"Bright red") {
	const t=new Instance("Team");
	t.Name=name;
	t.TeamColor=new BrickColor(color);
	t.AutoAssignable=false;
	t.Parent=teams;
	return t;
}
const blue=team("Azure","Bright blue"),red=team("Ember","Bright red");
export function side(p:Player):Side {return p.Team===blue?1:-1;}
export function assign(p:Player) {
	p.Team=blue.GetPlayers().size()<=red.GetPlayers().size()?blue:red;
	resetScore(p);
}
export function resetScore(p:Player) {
	for(const key of ["Score","Captures","Assists","Frags","TankHits","TanksDestroyed"]) p.SetAttribute(key,0);
}
export function credit(p:Player,key:"Captures"|"Assists"|"Frags"|"TankHits"|"TanksDestroyed",amount:number) {
	p.SetAttribute(key,((p.GetAttribute(key) as number)??0)+1);
	p.SetAttribute("Score",((p.GetAttribute("Score") as number)??0)+amount);
}
// Consume the victim's damage ledger once, before notifying clients.
export function takeAssists(ledger:Map<Player,number>,attacker:Player,now:number) {
	const eligible=new Array<Player>();
	for(const [helper,at] of ledger) {
		if(helper!==attacker && helper.Team===attacker.Team && helper.Parent && now-at<=8) {
			credit(helper,"Assists",10);
			eligible.push(helper);
		}
	}
	ledger.clear();
	return eligible;
}
export const match=new Match();
const folder=new Instance("Folder",world);
folder.Name="Objectives";
const flags=SITES.map(({letter,x,z})=>{
	const flag=new Instance("Model",folder);
	flag.Name=letter;
	function part(size:Vector3,dx:number,y:number) {
		const p=new Instance("Part");
		p.Anchored=true;
		p.CanCollide=p.CanQuery=p.CanTouch=false;
		p.Size=size;
		p.Position=new Vector3(x+dx,y,z);
		p.Material=Enum.Material.Metal;
		p.Color=Color3.fromHex("40464b");
		p.Parent=flag;
		return p;
	}
	const pole=part(new Vector3(.26,18,.26),0,1);
	const cloth=part(new Vector3(4.5,2.4,.15),2.3,8.5);
	cloth.Material=Enum.Material.Fabric;
	cloth.Name="Banner";
	return {cloth,pole};
});
interface Unit { player:Player; root:BasePart; hum:Humanoid; pilot?:unknown }
let countdown=0;
export function advance(dt:number,roster:Player[],units:Unit[],capture:(p:Player,i:number)=>void) {
	let a=0,b=0;
	for(const p of roster) {
		if(side(p)===1) a++; else b++;
	}
	const before=match.phase;
	// If the last opponent leaves, split the remaining squad before resuming.
	if(match.phase!=="result" && roster.size()>1 && (!a || !b)) {
		match.reset(false);
		roster.forEach((p,i)=>p.Team=i%2===0?blue:red);
		a=b=1;
	}
	const both=a>0 && b>0;
	if(match.phase==="practice" && both) countdown+=dt;
	else countdown=0;
	const ready=match.phase!=="practice" || countdown>=2;
	world.SetAttribute("StartsIn",both && !ready ? math.ceil(2-countdown) : 0);
	match.step(dt,both && ready,roster.size()<4 && world.GetAttribute("ClassicOnly")!==true);
	world.SetAttribute("Duel",match.duel);
	world.SetAttribute("Goal",match.goal);
	world.SetAttribute("Phase",match.phase);
	world.SetAttribute("Seconds",math.ceil(match.remaining));
	world.SetAttribute("Azure",match.blue);
	world.SetAttribute("Ember",match.red);
	SITES.forEach(({letter,x,z},i)=>{
		const site=match.sites[i];
		const defenders=new Array<Player>();
		let azure=false,ember=false;
		for (const unit of units) {
			const p=unit.root.Position;
			if (unit.pilot || unit.hum.Health<=0 || p.Y>8 || p.Y< -11 ||
				(p.X-x)**2+(p.Z-z)**2>RADIUS**2) continue;
			defenders.push(unit.player);
			if (side(unit.player)===1) azure=true;else ember=true;
		}
		if (match.active(i) && match.phase!=="result" && before===match.phase) {
			const captured=site.advance(dt,azure,ember);
			if (captured!==0) for(const p of defenders) {
				credit(p,"Captures",50);
				if(match.phase==="live") capture(p,i);
			}
		}
		const flag=flags[i];
		const tint=site.contested?"ffcc60":site.owner===1?"52c7ff":site.owner===-1?"ff6545":"e1decf";
		flag.cloth.Color=Color3.fromHex(tint);
		flag.pole.Transparency=flag.cloth.Transparency=match.active(i)?0:1;
		world.SetAttribute(letter+"Owner",site.owner);
		world.SetAttribute(letter+"Meter",math.round(site.progress*100));
		world.SetAttribute(letter+"Conflict",site.contested);
	});
	return before!==match.phase;
}

const south=[[-94,123],[144,152],[-225,120],[84,170]];
const north=[[173,-127],[-115,-139],[77,-175],[-198,-174]];
export function spawnPoint(p:Player) {
	const spots=match.duel?(side(p)===1?[[34,55],[13,53],[51,54]]:[[34,-48],[54,-49],[12,-48]]):side(p)===1?south:north;
	let best=-1;
	let choice=Vector3.zero;
	for(const [x,z] of spots) {
		const pos=new Vector3(x,3.2,z);
		let safety=200;
		for (const other of game.GetService("Players").GetPlayers()) {
			const root=other.Character?.PrimaryPart;
			if (p===other || !root) continue;
			const d=root.Position.sub(pos).Magnitude;
			safety=math.min(safety,p.Team===other.Team?d*5:d);
		}
		if(safety>best) {best=safety;choice=pos;}
	}
	return choice;
}
