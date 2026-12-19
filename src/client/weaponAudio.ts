import { INSERT, PULL, RELEASE, REMOVE, Reload } from "./handling";

const world=game.GetService("Workspace");
const mixer=game.GetService("SoundService");
const group="LostSignalWeapons";

// Creator Store references only. Cue windows exclude leading silence and unrelated transients.
// Columns are asset, start, end, gain, pitch and maximum concurrent voices.
type Sample=[number,number,number,number,number,number];
const clips:Sample[]=[
	[9117402631,0,1.52,.68,1,7],    // P-9
	[9118173988,0,.76,.44,1.18,9],  // V-24
	[9113198012,0,1.03,.39,1,9],    // AR-7
	[9118174539,0,1.98,.66,.86,5],  // M-12
	[9113104337,0,.31,.52,1,3],     // release
	[9113104208,0,.42,.55,.98,3],   // seat
	[18806264380,.03,.245,.79,1,2], // pull
	[18806295412,.08,.36,.83,1,2],  // return
	[9113630798,.29,.88,.29,1,4],   // spent casing
	[9113104517,.215,.49,.21,.92,2],  // grip
	[9125531715,.17,.55,.42,1.35,1], // recorder locator
];
export const SHOT_COUNT=4;
const remove=4,insert=5,pull=6,release=7,brass=8,grip=9;

function connect(source: Instance,target: Instance) {
	const wire=new Instance("Wire",source);
	wire.SourceInstance=source;
	wire.TargetInstance=target;
	return wire;
}

function voice(parent:Folder,sample:Sample,bus:AudioFader,index:number) {
	const [asset,start,finish]=sample;
	const player=new Instance("AudioPlayer",parent);
	player.Name="Cue"+index;
	player.Asset="rbxassetid://"+asset;
	player.PlaybackRegion=new NumberRange(start,finish);
	const wire=connect(player,bus);
	return { player,wire,anchor:undefined as Attachment|undefined,emitter:undefined as AudioEmitter|undefined };
}

export class WeaponAudio {
	public bus=new Instance("AudioFader");
	private library=new Instance("Folder");
	private listener=new Instance("AudioListener");
	private pool=new Array<Array<ReturnType<typeof voice>>>();
	private cursor=new Array<number>();
	private timelines=new Map<Player,{start:number;t:number}>();
	private live=true;
	public constructor(output=true) {
		this.library.Name="WeaponAudio";
		this.library.Parent=mixer;
		this.bus.Parent=this.library;
		if (output) connect(this.bus,new Instance("AudioDeviceOutput",this.library));
		this.listener.AudioInteractionGroup=group;
		this.listener.Parent=world.CurrentCamera;
		connect(this.listener,this.bus);
		clips.forEach((clip,i)=>{
			// Preload one instance of each recording. Allocate overlapping shots on demand.
			this.pool.push([voice(this.library,clip,this.bus,i)]);
			this.cursor.push(0);
		});
	}

	public volume(level:number) {
		this.bus.Volume=level;
		if (this.listener.Parent!==world.CurrentCamera) this.listener.Parent=world.CurrentCamera;
	}

	private nextBeacon=0;
	public beacon() {
		if(time()<this.nextBeacon) return;
		this.nextBeacon=time()+1.35;
		const box=world.FindFirstChild("Recorder");
		if(box && box.IsA("Model") && world.GetAttribute("Carrier")===undefined)
			this.play(10,box.GetPivot().Position);
	}

	public play(index:number,pos?:Vector3,rate=1) {
		if (!this.live || this.bus.Volume===0) return;
		const camera=world.CurrentCamera;
		if (pos && camera && pos.sub(camera.CFrame.Position).Magnitude>(index<SHOT_COUNT?405:64)) return;
		const clip=clips[index];
		const slot=this.cursor[index];
		this.cursor[index]=(slot+1)%clip[5];
		const list=this.pool[index];
		if (slot>=list.size()) list.push(voice(this.library,clip,this.bus,index));
		const v=list[slot];
		const player=v.player;
		player.Stop();
		if (pos) {
			if (!v.anchor || !v.emitter) {
				v.anchor=new Instance("Attachment",world.Terrain);
				v.anchor.Name="WeaponSource";
				v.emitter=new Instance("AudioEmitter",v.anchor);
				v.emitter.AudioInteractionGroup=group;
				v.emitter.DistanceAttenuationMode=Enum.DistanceAttenuationMode.Custom;
				v.emitter.SetDistanceAttenuation(index<SHOT_COUNT ?
					{8:.91,42:.59,110:.29,230:.12,405:0} : {4:.83,16:.51,35:.17,64:0});
			}
			v.anchor.WorldPosition=pos;
			v.wire.TargetInstance=v.emitter;
		} else v.wire.TargetInstance=this.bus;
		player.PlaybackSpeed=clip[4]*rate*(1+(math.random()-.5)*.045);
		player.Volume=clip[3];
		player.TimePosition=clip[1];
		player.Play();
	}

	public fire(id:number,position?:Vector3) {
		this.play(id,position);
		// Let the casing fall clear of the weapon before its first bounce.
		if (!position) task.delay(.32+math.random()*.09,()=>this.play(brass));
	}
	public equip(id:number) { this.play(grip,undefined,id===0?1.18:.91); }

	public reload(p:Player,id:number,state?:Reload,position?:Vector3) {
		if (!state) {this.timelines.delete(p);return;}
		const frame=this.timelines.get(p);
		const last=frame?.start===state.start ? frame.t : math.max(-1,state.t-.1);
		const weight=id===0?1.12:id===3?.83:.97;
		const cue=(at:number,index:number)=>{
			if (last<at && state.t>=at) this.play(index,position,weight);
		};
		cue(.045,grip);
		cue(REMOVE,remove);
		cue(INSERT,insert);
		if (state.empty) {
			cue(PULL-.028,pull);
			cue(RELEASE-.033,release);
		}
		this.timelines.set(p,{start:state.start,t:state.t});
	}

	public destroy() {
		this.live=false;
		for (const set of this.pool) for (const v of set) v.anchor?.Destroy();
		this.listener.Destroy();
		this.library.Destroy();
	}
}
