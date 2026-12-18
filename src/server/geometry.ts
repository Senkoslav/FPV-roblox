// The map is finite. Approach from above to find the outermost roof, including stacked floors.
export function launchAt(yard: Instance, root: CFrame, heading: Vector3) {
	const flat = new Vector3(heading.X,0,heading.Z);
	const forward = flat.Magnitude>0.01 ? flat.Unit : new Vector3(0,0,-1);
	const filter = new RaycastParams();
	filter.FilterType=Enum.RaycastFilterType.Include;
	filter.FilterDescendantsInstances=[yard];
	filter.RespectCanCollide=true;
	const p=root.Position;
	const fromSky=new Vector3(p.X,300,p.Z);
	const roof=game.GetService("Workspace").Spherecast(fromSky,0.87,new Vector3(0,p.Y-300,0),filter);
	const height=roof ? math.max(p.Y+2.8,300-roof.Distance+2.7) : p.Y+2.8;
	const start=new Vector3(p.X,height,p.Z);
	return CFrame.lookAt(start,start.add(forward));
}

export function clearPath(from: Vector3, to: Vector3, ignore: Instance[]) {
	const filter=new RaycastParams();
	filter.FilterDescendantsInstances=ignore;
	filter.RespectCanCollide=true;
	return !game.GetService("Workspace").Raycast(from,to.sub(from),filter);
}
