import { handling, Motion } from "./handling";
import { WEAPONS } from "../shared/combat";

const rest=handling(0,false);
const steel="465054", edge="6c7475", black="272e30", khaki="707354", gloves="534f40";
function piece(model: Model,name:string,c:CFrame,size:Vector3,color:string,material:Enum.Material=Enum.Material.Metal) {
	const part=new Instance("Part");
	part.Name=name;
	part.CFrame=c;
	part.Size=size;
	part.Color=Color3.fromHex(color);
	part.Anchored=true;
	part.CanCollide=false;
	part.CanQuery=false;
	part.CanTouch=false;
	part.CastShadow=false;
	part.Material=material;
	part.Parent=model;
	return part;
}
function weaponModel(id:number,earned=false) {
	const model=new Instance("Model");
	model.Name="FirstPerson";
	const add=(name:string,x:number,y:number,z:number,w:number,h:number,l:number,color:string,material?:Enum.Material)=>
		piece(model,name,new CFrame(x,y,z),new Vector3(w,h,l),color,material);
	const len=WEAPONS[id].length;
	const long=id>0;
	model.PrimaryPart=add("Receiver",0,0,0,.26,.23,.6,long?khaki:black);
	add("Slide",0,.125,-len*.24,.263,.172,len*.63,earned?"516f67":steel);
	if(earned) {
		for(let i=0;i<5;i++) {
			const streak=add("Patina",0,.126,-len*(.08+i*.086),.266,.173,.069,i%2===0?"324d46":"839683");
			streak.CFrame=streak.CFrame.mul(CFrame.Angles(0,.18*(i%2===0?-1:1),0));
		}
	}
	add("Rear",0,.114,.31,.248,.17,.07,steel);
	add("Backplate",0,.11,.348,.175,.13,.017,black);
	for(let i=0;i<4;i++) add("Backplate",0,.158-.027*i,.36,.15,.008,.009,steel);
	for(const side of [-1,1]) {
		const bevel=add("Bevel",side*.12,.196,-len*.24,.033,.026,len*.625,edge);
		bevel.CFrame=bevel.CFrame.mul(CFrame.Angles(0,0,-side*.68));
		add("Guide",side*.13,.031,-.018,.012,.014,.61,edge);
	}
	add("Rail",0,.21,-len*.23,.17,.032,.64*len,edge);
	add("Sight",0,.245,-len*.51,.04,.074,.05,"ff8c35",Enum.Material.Neon);
	for(const s of [-1,1]) {
		add("Notch",s*.088,.244,.234,.063,.078,.115,black);
		add("Dot",s*.088,.25,.294,.023,.023,.01,"a3fdd8",Enum.Material.Neon);
		for(let i=0;i<7;i++) {
			const rib=add("Groove",s*.135,.109,.212-i*.034,.012,.124,.016,black);
			rib.CFrame=rib.CFrame.mul(CFrame.Angles(-.24,0,0));
		}
	}
	const barrel=add("Barrel",0,.084,-len*.61,len*.32,.132,.132,black);
	barrel.Shape=Enum.PartType.Cylinder;
	barrel.CFrame=barrel.CFrame.mul(CFrame.Angles(0,math.pi/2,0));
	if(long) {
		add("Stock",0,-.04,.64,.225,.294,.85,black);
		add("Forend",0,-.013,-len*.44,.29,.26,len*.37,id===1?black:khaki);
		for(let i=0;i<8;i++) add("Slots",0,.229,-i*.091,.236,.05,.049,black);
		add("Magazine",0,-.367,-.42,.24,.63,.36,steel);
		if(id>=2) {
			add("Optic base",0,.272,-.48,.384,.119,.45,black);
			for(const side of [-1,1]) add("Optic",side*.162,.41,-.49,.051,.28,.22,steel);
			add("Hood",0,.56,-.49,.361,.06,.22,steel);
			add("Reticle",0,.432,-.55,.021,.021,.012,"ff6c30",Enum.Material.Neon);
		}
	}
	if (!long) add("Magazine",0,-.351,.137,.184,.517,.246,steel);
	const feed=long?-.42:.137;
	const base=long?-.684:-.614;
	add("Base plate",0,base,feed,long?.277:.238,.058,long?.398:.314,black);
	for (let i=0;i<3;i++) add("Mag rib",-.106,base+.105+i*.124,feed,.039,.037,.239,edge);
	add("Bolt",-.15,.106,-.35,.098,.091,.133,edge);
	add("Ejection port",.136,.129,-.208,.015,.087,.257,black);
	add("Grip",0,-.26,.137,.216,.56,.27,black);
	const sleeve=add("Sleeve",.28,-.613,.66,.48,.48,1.3,khaki,Enum.Material.Fabric);
	sleeve.CFrame=sleeve.CFrame.mul(CFrame.Angles(.49,.39,0));
	add("Glove",.042,-.26,.193,.38,.38,.43,gloves,Enum.Material.Fabric);
	for(let i=0;i<3;i++) add("Fingers",-.02,-.16-i*.091,.033,.369,.084,.144,black,Enum.Material.Fabric);
	const support=long?-len*.39:-.06;
	const left=add("Off hand",-.187,-.23,support,.293,.375,.385,gloves,Enum.Material.Fabric);
	left.CFrame=left.CFrame.mul(CFrame.Angles(0,0,-.2));
	for(let i=0;i<3;i++) {
		const pad=add("Knuckle",-.294,-.153-i*.088,support-.095,.137,.086,.165,black,Enum.Material.Leather);
		pad.CFrame=pad.CFrame.mul(CFrame.Angles(0,.35,-.2));
	}
	const thumb=add("Thumb",-.206,-.074,support+.053,.126,.125,.32,gloves,Enum.Material.Leather);
	thumb.CFrame=thumb.CFrame.mul(CFrame.Angles(-.19,.24,.31));
	add("Cuff",-.345,-.385,support+.164,.38,.16,.38,black,Enum.Material.Fabric);
	for(let i=0;i<3;i++) add("Left finger",-.084,-.175-i*.076,support-.14,.289,.066,.148,black,Enum.Material.Fabric);
	const forearm=add("Left sleeve",-.634,-.647,support+.51,.45,.44,1.29,khaki,Enum.Material.Fabric);
	forearm.CFrame=forearm.CFrame.mul(CFrame.Angles(.63,-.83,0));
	const slides=new Map<Part,CFrame>(),mags=new Map<Part,CFrame>(),hand=new Map<Part,CFrame>();
	for(const item of model.GetChildren()) {
		if (!item.IsA("Part")) continue;
		const name=item.Name;
		if (name==="Magazine" || name==="Base plate" || name==="Mag rib") mags.set(item,item.CFrame);
		if (name==="Bolt" || (!long && ["Slide","Patina","Rear","Backplate","Bevel","Groove","Sight","Notch","Dot","Rail","Ejection port"].includes(name))) slides.set(item,item.CFrame);
		if (["Off hand","Cuff","Left finger","Knuckle","Thumb"].includes(name)) hand.set(item,left.CFrame.ToObjectSpace(item.CFrame));
	}
	const palm=left.CFrame;
	const muzzle=add("Flash",0,.084,-len*.77-.09,.135,.135,.3,"ffca5b",Enum.Material.Neon);
	muzzle.Transparency=1;
	const glow=new Instance("PointLight",muzzle);
	glow.Range=6;
	glow.Brightness=0;
	glow.Color=Color3.fromRGB(255,172,78);
	const drive=(camera:CFrame,pose:CFrame,state:Motion,kick:number,flash:boolean)=>{
		model.PivotTo(pose);
		const slide=math.max(kick,state.slide)*(long?.23:.176);
		const clipPose=pose.mul(new CFrame(state.drop)).mul(CFrame.Angles(.21*state.out,0,-.16*state.out));
		for(const [part,offset] of mags) part.CFrame=clipPose.mul(offset);
		for(const [part,offset] of slides) part.CFrame=pose.mul(new CFrame(0,0,slide)).mul(offset);
		const clasp=clipPose.mul(new CFrame(-.156,base+.11,feed+.06)).mul(CFrame.Angles(-.31,-.34,.04));
		const grab=pose.mul(new CFrame(-.198,.17,-.18+slide)).mul(CFrame.Angles(.16,-.6,-.54));
		const wrist=pose.mul(palm).Lerp(clasp,state.held).Lerp(grab,state.chamber);
		for(const [part,offset] of hand) part.CFrame=wrist.mul(offset);
		const arm=(part:Part,side:number,joint:Vector3)=>{
			const elbow=camera.PointToWorldSpace(new Vector3(side*.71,-1.03,-.31));
			part.Size=new Vector3(.405,.41,joint.sub(elbow).Magnitude+.05);
			part.CFrame=CFrame.lookAt(elbow.Lerp(joint,.5),joint);
		};
		arm(forearm,-1,wrist.PointToWorldSpace(new Vector3(-.08,-.09,.098)));
		arm(sleeve,1,pose.PointToWorldSpace(new Vector3(.135,-.38,.29)));
		muzzle.Transparency=flash?.13:1;
		glow.Brightness=flash?1.5:0;
	};
	return {model,drive};
}
function gogglesModel() {
	const model=new Instance("Model");
	model.Name="PutOn";
	model.PrimaryPart=piece(model,"Bridge",CFrame.identity,new Vector3(1.81,.86,.27),black);
	for(const s of [-1,1]) {
		const rim=piece(model,"Eye",new CFrame(.452*s,0,.18).mul(CFrame.Angles(0,math.pi/2,0)),new Vector3(.16,.76,.76),edge);
		rim.Shape=Enum.PartType.Cylinder;
		piece(model,"Lens",rim.CFrame.add(new Vector3(0,0,.05)),new Vector3(.096,.62,.62),"11181c",Enum.Material.Glass).Shape=Enum.PartType.Cylinder;
		piece(model,"Glove",new CFrame(s*.94,-.109,.011),new Vector3(.389,.57,.48),gloves,Enum.Material.Fabric);
		piece(model,"Arm",new CFrame(s*1.04,-.66,.35).mul(CFrame.Angles(.61,0,0)),new Vector3(.46,1.16,.45),khaki,Enum.Material.Fabric);
	}
	return model;
}
export class FirstPerson {
	private gun=weaponModel(0);
	private goggles=gogglesModel();
	private weapon=0;
	private earned=false;
	private zoom=0;
	private lowered=0;
	private walk=0;
	private vision=new Instance("ColorCorrectionEffect");
	private beam=new Instance("Part");
	private spot=new Instance("SpotLight");
	public constructor() {
		this.vision.Name="NightOptics";
		this.vision.Saturation=-.9;
		this.vision.Contrast=.22;
		this.vision.Brightness=.09;
		this.vision.TintColor=Color3.fromRGB(90,255,158);
		this.vision.Enabled=false;
		this.vision.Parent=game.GetService("Lighting");
		this.beam.Anchored=true;
		this.beam.CanCollide=false;
		this.beam.CanQuery=false;
		this.beam.Transparency=1;
		this.spot.Range=60;
		this.spot.Angle=115;
		this.spot.Brightness=3;
		this.spot.Shadows=true;
		this.spot.Parent=this.beam;
	}
	public night(camera:Camera,enabled:boolean) {
		this.vision.Enabled=enabled;
		this.beam.Parent=enabled?camera:undefined;
		if (enabled) this.beam.CFrame=camera.CFrame;
	}
	public hide() {
		this.gun.model.Parent=undefined;
		this.goggles.Parent=undefined;
	}
	public suitUp(camera:Camera,progress:number) {
		this.gun.model.Parent=undefined;
		this.goggles.Parent=camera;
		const ease=progress*progress*(3-2*progress);
		this.goggles.PivotTo(camera.CFrame.mul(new CFrame(0,-1.7*(1-ease),-1.6+ease*1.15)).mul(CFrame.Angles((ease-1)*.52,0,0)));
	}
	public show(camera:Camera,id:number,aim:boolean,reload:Motion|undefined,speed:number,kick:number,dt:number,earned=false) {
		if (id!==this.weapon || this.earned!==earned) {
			this.earned=earned;
			this.gun.model.Destroy();
			this.gun=weaponModel(id,earned);
			this.weapon=id;
			this.lowered=1;
		}
		this.goggles.Parent=undefined;
		this.gun.model.Parent=camera;
		const response=1-math.exp(-14*dt);
		this.zoom+=((aim && !reload?1:0)-this.zoom)*response;
		this.lowered*=1-response;
		const state=reload??rest;
		this.walk+=dt*math.min(19,speed)*.64;
		const bob=math.min(1,speed/12)*(1-this.zoom)*.033;
		const ads=id>=2?.428:.239;
		const x=(1-this.zoom)*.49+math.sin(this.walk)*bob;
		const y=-.409+(.409-ads)*this.zoom+math.cos(this.walk*2)*bob-.24*this.lowered;
		const z=(id>0?-1.49:-1.25)+.12*this.zoom+kick*4;
		const r=state.raise;
		const pose=camera.CFrame.mul(new CFrame(x-.11*r,y+.46*r+.043*state.seat,z-.43*r))
			.mul(CFrame.Angles(kick*3.1+.095*r,-.38*this.lowered+.077*(1-this.zoom)+(id>0?.78:.49)*r,-.92*this.lowered-.42*r));
		this.gun.drive(camera.CFrame,pose,state,math.clamp(kick*43,0,1),kick>.016);
	}
}
