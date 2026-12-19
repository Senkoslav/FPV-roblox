// Server and viewers apply the same offsets after the animator, including on upgraded R15 rigs.
export function bindStance(player:Player,body:Model) {
	const bones=new Map<string,AnimationConstraint|Motor6D>();
	for(const item of body.GetDescendants()) {
		if(item.IsA("AnimationConstraint") || item.IsA("Motor6D")) bones.set(item.Name,item);
	}
	let low=0,flat=0;
	const pose=game.GetService("RunService").PreSimulation.Connect(dt=>{
		if (player.Character!==body || !body.Parent) {pose.Disconnect();return;}
		const stance=player.GetAttribute("Stance");
		if (stance!=="Crouch" && stance!=="Prone" && low===0 && flat===0) return;
		const alpha=1-math.exp(-dt*17);
		low+=((stance==="Crouch"?1:0)-low)*alpha;
		flat+=((stance==="Prone"?1:0)-flat)*alpha;
		if (low<.002) low=0;
		if (flat<.002) flat=0;
		const bend=(name:string,angle:number)=>{
			const bone=bones.get(name);
			if (bone) bone.Transform=CFrame.Angles(angle,0,0);
		};
		bend("Root",-1.48*flat-.18*low);
		bend("Waist",.12*flat-.16*low);
		bend("Neck",1.24*flat+.34*low);
		const moving=math.clamp(body.PrimaryPart?.AssemblyLinearVelocity.Magnitude??0,0,5)/5;
		for(const s of [-1,1]) {
			const leg=s===1?"Left":"Right";
			const stride=moving*s*math.sin(time()*9);
			bend(leg+"Hip",low*(1.37+.27*stride)+flat*(.09+.13*stride));
			bend(leg+"Knee",low*(-2.01-.18*stride)-flat*(.26+.2*stride));
			bend(leg+"Ankle",.88*low-.56*flat);
			if(flat>0 && !player.GetAttribute("Piloting")) bend(leg+"Shoulder",2.69*flat);
		}
	});
	body.Destroying.Once(()=>pose.Disconnect());
}


// Keep the near plane and the server's ray origin on the same side of cover as the body.
export function eyes(root:BasePart,head:BasePart,body:Model) {
	const offset=head.Position.sub(root.Position);
	if (math.abs(offset.X)+math.abs(offset.Z)<.25) return head.Position;
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=[body];
	filter.RespectCanCollide=true;
	const obstruction=game.GetService("Workspace").Spherecast(root.Position,.28,offset,filter);
	return obstruction ? root.Position.add(offset.Unit.mul(math.max(0,obstruction.Distance-.03))) : head.Position;
}
