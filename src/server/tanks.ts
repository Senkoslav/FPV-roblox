import { Sticks } from "../shared/flight";
import { Armor, armorConfig, Zone, zoneGroup } from "../shared/armor";

const world=game.GetService("Workspace");
const hullSize=new Vector3(8.9,2.1,11.5);
const dark="252d31", metal="515b56";

export class Tank {
	public model=new Instance("Model");
	private tower=new Instance("Model");
	private gun=new Instance("Model");
	private ground=new RaycastParams();
	private obstacles=new OverlapParams();
	private heading=0;
	private turn=0;
	private elevation=-.035;
	private steering=0;
	private pitch=0;
	private roll=0;
	private speed=0;
	private lastShot=-5;
	public armor=new Armor();
	private seat=new Instance("Seat");
	private zones=new Map<Instance,Zone>();
	public pose=CFrame.identity;
	public sight=CFrame.identity;
	public driver?:Player;
	public constructor(public team:number,duel:boolean,practice=false) {
		const paint=team===1?"596849":"806650",stripe=team===1?"4fbffa":"ff815b";
		this.model.Name=team===1?"Azure Tank":"Ember Tank";
		this.model.SetAttribute("TankTeam",team);
		this.tower.Name="turret";
		this.tower.Parent=this.model;
		this.gun.Name="gun_mantlet";
		this.gun.Parent=this.tower;
		const zones=this.zones,body=this.model;
		function part(parent:Model,name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string,pitch=0) {
			const p=new Instance("Part");
			p.Name=name;
			p.Size=new Vector3(w,h,d);
			p.CFrame=new CFrame(x,y,z).mul(CFrame.Angles(pitch,0,0));
			p.Anchored=true;
			p.CanTouch=false;
			p.CanCollide=name==="Hull";
			p.Color=Color3.fromHex(color);
			const zone:Zone=name==="track_left" || name==="track_right" || name==="Wheel" || name==="Hub" ? (x<0?"LeftTrack":"RightTrack"):
				name==="Vent"?"Engine":name==="Hatch" || name==="Periscope"?"Roof":
				name==="Rear" || name==="Roof" || name==="Ammo" || name==="Engine"?name:
				name==="Nose" || name==="hull_front"?"Front":parent===body?"Hull":"Turret";
			zones.set(p,zone);
			p.SetAttribute("HitZone",zone);
			p.SetAttribute("ZoneGroup",zoneGroup[zone]);
			if(name==="Aerial") p.CanQuery=false;
			p.Material=Enum.Material.Metal;
			p.Parent=parent;
			return p;
		}
		this.model.PrimaryPart=part(this.model,"Hull",0,0,0,6.1,1.96,10.6,paint);
		part(this.model,"hull_side",0,.7,0,8.15,1.02,10.82,paint);
		part(this.model,"hull_front",0,.12,-5.43,6.1,2.24,.24,paint);
		part(this.model,"Rear",0,0,5.42,6.1,2.43,.34,metal);
		part(this.model,"Engine",0,1.22,4.1,4.8,.18,2.4,dark);
		part(this.tower,"Ammo",0,.14,2.88,4,1.54,.55,metal);
		part(this.tower,"Roof",0,1.02,0,5.1,.14,5.52,paint);
		this.seat.Name="Driver";
		this.seat.Anchored=true;
		this.seat.Disabled=true;
		this.seat.CanCollide=this.seat.CanQuery=this.seat.CanTouch=false;
		this.seat.Size=new Vector3(2,.2,2);
		this.seat.CFrame=new CFrame(0,-1.15,0);
		this.seat.Transparency=1;
		this.seat.Parent=this.model;
		part(this.model,"Nose",0,.03,-5.27,6.04,.62,1.09,paint,.53);
		for(const i of [-1,1]) {
			part(this.model,i<0?"track_left":"track_right",i*3.72,-.62,0,1.55,1.92,9.72,dark);
			for(const j of [-1,1]) part(this.model,"Wheel",i*3.72,-.46,j*4.86,1.55,1.94,1.94,metal).Shape=Enum.PartType.Cylinder;
			part(this.model,"Skirt",i*4.22,.58,0,.35,.63,10.85,stripe);
		}
		for(let j=0;j<6;j++) part(this.model,"Vent",0,1.26,3+j*.37,4,.13,.22,dark);
		this.tower.PrimaryPart=part(this.tower,"Ring",0,0,0,4.14,1.89,3.26,paint);
		const drum=part(this.tower,"Drum",0,0,.18,1.93,5.32,5.32,paint);
		drum.Shape=Enum.PartType.Cylinder;
		drum.CFrame=drum.CFrame.mul(CFrame.Angles(0,0,math.pi/2));
		part(this.tower,"Hatch",-1,1.14,.76,2,.29,2,metal);
		part(this.tower,"Periscope",1.3,1.18,-.86,1,.43,.58,dark);
		part(this.tower,"Aerial",-1.96,2,2,.09,3.8,.09,dark);
		this.gun.PrimaryPart=part(this.gun,"Mantlet",0,0,0,4.78,1.92,1.42,metal);
		part(this.gun,"barrel",0,0,-3.9,.61,.61,6.5,metal);
		part(this.gun,"Muzzle",0,0,-6.8,.82,.82,.96,dark);
		this.ground.FilterType=Enum.RaycastFilterType.Include;
		this.ground.FilterDescendantsInstances=[world.Terrain];
		this.obstacles.RespectCanCollide=true;
		this.obstacles.FilterDescendantsInstances=[this.model];
		this.heading=team===1?0:math.pi;
		this.turn=this.heading;
		const base=practice && team===-1?new Vector3(-80,1.6,90):duel?(team===1?new Vector3(58,1.6,61):new Vector3(46,1.6,-60)):
			(team===1?new Vector3(-82,1.6,123):new Vector3(185,1.6,-127));
		this.pose=CFrame.Angles(0,this.heading,0).add(base);
		this.model.SetAttribute("HP",this.armor.hp);
		this.render();
		this.model.Parent=world;
	}
	public enter(player:Player,body:Model,hum:Humanoid) {
		this.driver=player;
		this.obstacles.FilterDescendantsInstances=[this.model,body];
		this.seat.Disabled=false;
		this.seat.Sit(hum);
		// The armor is the collision surface while the character is seated.
		for(const p of body.GetDescendants()) {
			if(!p.IsA("BasePart")) continue;
			this.crew.set(p,[p.CanCollide,p.CanQuery]);
			p.CanCollide=false;
			p.CanQuery=false;
		}
		this.model.SetAttribute("Occupied",true);
		player.SetAttribute("TankTeam",this.team);
		player.SetAttribute("ReloadTank",this.model.GetAttribute("ReloadTank"));
		this.syncArmor();
	}
	private crew=new Map<BasePart,[boolean,boolean]>();
	public occupiedBy(hum:Humanoid) {return this.seat.Occupant===hum;}
	public exit(body:Model,hum:Humanoid) {
		this.driver=undefined;
		const p=game.GetService("Players").GetPlayerFromCharacter(body);
		p?.SetAttribute("TankTeam",undefined);
		this.steering=0;
		this.speed=0;
		this.model.SetAttribute("Occupied",false);
		this.seat.Disabled=true;
		this.seat.FindFirstChild("SeatWeld")?.Destroy();
		hum.Sit=false;
		if(hum.Health>0 && body.Parent) {
			let out=this.pose.add(new Vector3(0,7,0));
			for(const x of [7,-7]) {
				const at=this.pose.mul(new CFrame(x,1.6,0));
				if(world.GetPartBoundsInBox(at,new Vector3(3,5,3),this.obstacles).isEmpty()
					&& world.Raycast(at.Position,new Vector3(0,-5,0),this.ground)) {out=at;break;}
			}
			body.PivotTo(out);
		}
		this.obstacles.FilterDescendantsInstances=[this.model];
		for(const [p,flags] of this.crew) if(p.Parent) {
			p.CanQuery=flags[1];
			p.CanCollide=flags[0];
		}
		this.crew.clear();
	}
	public hit(part:Instance,amount?:number,craft?:number) {
		const zone=amount===undefined?(this.zones.get(part)??"Hull"):"Hull";
		const now=world.GetServerTimeNow();
		this.armor.strike(zone,now,amount??armorConfig.fpvDamage[craft??0]);
		if(this.armor.immobilized(now)) {
			this.speed=this.steering=0;
			const deadline=this.armor.repairAt;
			const finish=()=>{
				if(!this.model.Parent || this.armor.repairAt!==deadline) return;
				const left=deadline-world.GetServerTimeNow();
				if(left>0) {task.delay(left,finish);return;}
				this.armor.left=this.armor.right=false;
				this.syncArmor();
			};
			if(zone==="LeftTrack" || zone==="RightTrack") task.delay(deadline-now,finish);
		}
		this.syncArmor();
		return zone;
	}
	private syncArmor() {
		for(const obj of [this.model,this.driver]) {
			if(!obj) continue;
			obj.SetAttribute(obj===this.model?"HP":"TankHP",this.armor.hp);
			obj.SetAttribute("RepairAt",this.armor.repairAt);
			obj.SetAttribute("LeftDown",this.armor.left);
			obj.SetAttribute("RightDown",this.armor.right);
		}
	}
	private render() {
		this.model.PivotTo(this.pose);
		const turret=this.pose.mul(new CFrame(0,2.12,0)).mul(CFrame.Angles(0,this.turn-this.heading,0));
		this.tower.PivotTo(turret);
		const gun=turret.mul(new CFrame(0,0,-2.14)).mul(CFrame.Angles(this.elevation,0,0));
		this.gun.PivotTo(gun);
		this.sight=gun.mul(new CFrame(0,0,-7.32));
	}
	public aim(yaw:number,elevation:number,dt:number) {
		const gap=(yaw-this.turn+math.pi)%(2*math.pi)-math.pi;
		const yawStep=armorConfig.turretRate*dt, pitchStep=armorConfig.elevationRate*dt;
		this.turn+=math.clamp(gap,-yawStep,yawStep);
		this.elevation+=math.clamp(math.clamp(elevation,armorConfig.minElevation,armorConfig.maxElevation)-this.elevation,-pitchStep,pitchStep);
	}
	public move(input:Sticks,dt:number) {
		const disabled=this.armor.immobilized(world.GetServerTimeNow());
		this.steering+=(input.roll-this.steering)*math.min(1,dt*armorConfig.steeringResponse);
		if(disabled) this.speed=this.steering=0;
		const h=this.heading-this.steering*dt*armorConfig.turnRate;
		const target=input.pitch*(input.pitch>0?armorConfig.topSpeed:armorConfig.reverseSpeed);
		const step=(this.speed*target<=0?armorConfig.braking:armorConfig.acceleration)*dt;
		if(!disabled) this.speed+=math.clamp(target-this.speed,-step,step);
		const rotation=CFrame.Angles(0,h,0);
		const p=this.pose.Position.add(rotation.LookVector.mul(this.speed*dt));
		if(!disabled && (this.speed!==0 || h!==this.heading)) {
			const candidate=rotation.add(p);
			const feet=new Array<number>();
			for(const x of [-3,3]) for(const z of [-5,5]) {
				const floor=world.Raycast(candidate.PointToWorldSpace(new Vector3(x,2,z)),new Vector3(0,-5,0),this.ground);
				if(floor && math.abs(floor.Position.Y+armorConfig.rideHeight-p.Y)<=armorConfig.maxStep) feet.push(floor.Position.Y);
			}
			if(feet.size()===4 && math.abs(p.X)<270 && math.abs(p.Z)<195) {
				const [lf,lr,rf,rr]=feet;
				const spring=1-math.exp(-dt*armorConfig.suspensionResponse);
				const y=p.Y+((lf+lr+rf+rr)*.25+armorConfig.rideHeight-p.Y)*spring;
				const pitch=this.pitch+(math.atan((lf+rf-lr-rr)/20)-this.pitch)*spring;
				const roll=this.roll+(math.atan((rf+rr-lf-lr)/12)-this.roll)*spring;
				const riding=rotation.mul(CFrame.Angles(pitch,0,roll)).add(new Vector3(p.X,y,p.Z));
				if(world.GetPartBoundsInBox(riding,hullSize,this.obstacles).isEmpty()) {
					this.pose=riding;this.heading=h;this.pitch=pitch;this.roll=roll;
				} else this.speed=0;
			} else this.speed=0;
		}
		this.render();
		return this.pose.LookVector.mul(this.speed);
	}
	public fire() {
		if(time()-this.lastShot<armorConfig.reload) return false;
		this.lastShot=time();
		const deadline=world.GetServerTimeNow()+armorConfig.reload;
		this.model.SetAttribute("ReloadTank",deadline);
		this.driver?.SetAttribute("ReloadTank",deadline);
		return true;
	}
}
