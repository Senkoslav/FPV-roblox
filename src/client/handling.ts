// One normalized reload timeline for the camera, observed character and sound cues.
export const REMOVE=.165, INSERT=.61, PULL=.74, RELEASE=.84;

function ease(t:number, start:number, stop:number) {
	const v=math.clamp((t-start)/(stop-start),0,1);
	return v*v*(3-2*v);
}

export function handling(t:number, empty:boolean) {
	const raise=ease(t,0,.19)-ease(t,empty?.845:.72,1);
	const held=ease(t,.01,REMOVE)-ease(t,INSERT,empty?.735:.86);
	const out=ease(t,REMOVE,.36)-ease(t,.41,INSERT);
	const chamber=empty ? ease(t,INSERT,PULL)-ease(t,RELEASE,.965) : 0;
	const slide=empty ? ease(t,PULL,.806)-ease(t,.819,RELEASE) : 0;
	const seat=ease(t,INSERT-.035,INSERT)-ease(t,INSERT,INSERT+.058);
	const drop=new Vector3(-.25*out,-1.47*out,.26*out);
	return {raise,held,out,chamber,slide,seat,drop};
}
export type Motion=ReturnType<typeof handling>;

export function reloadState(p:Player,now:number) {
	if (!p.GetAttribute("Reloading")) return undefined;
	const start=p.GetAttribute("ReloadAt") as number | undefined;
	const duration=p.GetAttribute("ReloadDuration") as number | undefined;
	if (start===undefined || duration===undefined || duration<=0) return undefined;
	const t=math.clamp((now-start)/duration,0,1);
	const empty=p.GetAttribute("Ammo")===0;
	return {t,start,duration,empty,motion:handling(t,empty)};
}

export type Reload=NonNullable<ReturnType<typeof reloadState>>;

// These offsets only affect the other clients' view. The Tool never changes ownership.
export class ObserverPose {
	private hand?:IKControl;
	private palm?:Attachment;
	private mag?:Weld;
	private slide?:Weld;
	private rest:CFrame;
	public constructor(public gun:Tool,body:Model) {
		this.rest=gun.Grip;
		this.mag=gun.FindFirstChild("Clip")?.FindFirstChild("Motion") as Weld|undefined;
		this.slide=gun.FindFirstChild("Slide")?.FindFirstChild("Motion") as Weld|undefined;
		const arm=body.FindFirstChild("LeftUpperArm"), hand=body.FindFirstChild("LeftHand");
		const handle=gun.FindFirstChild("Handle");
		if (!arm || !hand || !handle) return;
		this.palm=new Instance("Attachment",handle);
		this.palm.Name="SupportHand";
		const ik=new Instance("IKControl");
		ik.Type=Enum.IKControlType.Position;
		ik.ChainRoot=arm;
		ik.EndEffector=hand;
		ik.Target=this.palm;
		ik.Priority=4;
		ik.SmoothTime=.055;
		ik.Parent=body.FindFirstChildOfClass("Humanoid");
		this.hand=ik;
	}
	public update(id:number,pose:Motion,kick:number) {
		const tilt=pose.raise;
		this.gun.Grip=this.rest.mul(CFrame.Angles(-tilt*.46-kick*.19,.22*tilt,.61*tilt));
		if (this.mag) this.mag.C1=new CFrame(pose.drop.mul(-.69));
		if (this.slide) this.slide.C1=new CFrame(0,0,-.21*math.max(kick,pose.slide));
		if (this.palm) {
			const grip=new Vector3(-.24,.14,id===0?-.06:-1.22);
			const mag=new Vector3(-.13,-.36,id===0?0:-.78).add(pose.drop.mul(.69));
			const slide=new Vector3(-.21,.56,-.39+pose.slide*.26);
			this.palm.Position=grip.Lerp(mag,pose.held).Lerp(slide,pose.chamber);
		}
	}
	public destroy() {
		if(this.gun.Parent) this.gun.Grip=this.rest;
		if (this.mag) this.mag.C1=CFrame.identity;
		if (this.slide) this.slide.C1=CFrame.identity;
		this.palm?.Destroy();
		this.hand?.Destroy();
	}
}
