import { APERTURE, GATES } from "../shared/course";

const world=game.GetService("Workspace");
const me=game.GetService("Players").LocalPlayer;
const mint=Color3.fromHex("64ffcb"),pale=Color3.fromHex("dff8ef");
const orange=Color3.fromHex("ff8d31"),black=Color3.fromHex("18252b");

function gate(at:Vector3,index:number) {
	const frame=new Instance("Model");
	frame.Name="Signal "+(index+1);
	const lights=new Array<Part>();
	function rail(x:number,y:number,width:number,height:number,light=false) {
		const part=new Instance("Part");
		part.Size=new Vector3(width,height,light?.19:.39);
		part.Position=at.add(new Vector3(x,y,light?.22:0));
		part.Anchored=true;
		part.CanCollide=part.CanTouch=part.CanQuery=part.CastShadow=false;
		part.Material=light?Enum.Material.Neon:Enum.Material.Metal;
		part.Color=light?mint:black;
		if(light) lights.push(part);
		part.Parent=frame;
	}
	const r=APERTURE+.25;
	for(const sign of [-1,1]) {
		rail(sign*r,0,.49,2*r);
		rail(0,sign*r,2*r+.49,.49);
		rail(sign*r,0,.25,2*r,true);
		rail(0,sign*r,2*r,.25,true);
		for(const y of [-r,r]) rail(sign*r,y,.86,.86);
	}
	for(let i=0;i<=index;i++) rail((i-index*.5)*.8,r+.72,.48,.45,true);
	return {frame,lights};
}

export function training() {
	const markers=GATES.map(gate);
	function show() {
		const active=(me.GetAttribute("Gate") as number)??0;
		const solo=world.GetAttribute("Phase")==="practice" && (active>0 || !me.GetAttribute("Piloting"));
		markers.forEach(({frame,lights},i)=>{
			const focus=i+1===math.max(active,1);
			const visible=solo && (focus || (active>0 && i===active));
			frame.Parent=visible?world:undefined;
			for(const part of lights) {
				part.Color=focus?(i===GATES.size()-1?orange:mint):pale;
				part.Transparency=focus?.1:.62;
			}
		});
	}
	world.GetAttributeChangedSignal("Phase").Connect(show);
	me.GetAttributeChangedSignal("Gate").Connect(show);
	me.GetAttributeChangedSignal("Piloting").Connect(show);
	show();
}

export function shortcuts(onPress:(command:string)=>void) {
	const context=new Instance("InputContext");
	context.Name="SignalActions";
	context.Enabled=true;
	function bind(name:string,...keys:Enum.KeyCode[]) {
		const action=new Instance("InputAction");
		action.Name=name;
		action.Type=Enum.InputActionType.Bool;
		for(const key of keys) {
			const binding=new Instance("InputBinding");
			binding.KeyCode=key;
			binding.Parent=action;
		}
		action.Pressed.Connect(()=>onPress(name));
		action.Parent=context;
	}
	const k=Enum.KeyCode;
	bind("trial",k.T,k.DPadRight);
	bind("invite",k.I);
	bind("guard",k.F);
	bind("help",k.G);
	bind("cache",k.B);
	context.Parent=game.GetService("ReplicatedStorage");
}
