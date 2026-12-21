// The trial always uses the stock LS-05, regardless of the field selection.
export const REAPER=3;
export const TANK=4;
export const fleet=[
	{name:"LS-05", speed:1, endurance:1, range:1, color:"ff661e"},
	{name:"SWIFT", speed:1.32, endurance:.7, range:.85, color:"ffca32"},
	{name:"SCOUT", speed:.82, endurance:1.45, range:1.45, color:"62cbff"},
	{name:"MQ-9", speed:1, endurance:1, range:1, color:"bbc5c9"},
	{name:"TANK", speed:1, endurance:1, range:1, color:"788260"},
];
export function validCraft(id:unknown):id is number {
	return typeIs(id,"number") && id>=0 && id<=TANK && math.floor(id)===id;
}

export function orbit(t:number) {
	const a=t*.19;
	const position=new Vector3(80*math.sin(a),145,80*math.cos(a));
	const velocity=new Vector3(15.2*math.cos(a),0,-15.2*math.sin(a));
	return {pose:CFrame.lookAt(position,position.add(velocity)).mul(CFrame.Angles(0,0,-.12)),velocity};
}
