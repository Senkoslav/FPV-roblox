// Cosmetic hardware in local assembly coordinates, independent of collision and damage.
type Builder=(model:Model,name:string,color:string,x:number,y:number,z:number,w:number,h:number,d:number,rot?:CFrame,round?:boolean)=>Part;
const iron="434342", worn="aaa79d", dark="282928", leather="65523b";
const along=CFrame.Angles(0,math.pi/2,0), up=CFrame.Angles(0,0,math.pi/2);
export function fittings(hull:Model,tower:Model,mount:Model,tube:Model,paint:string,shade:string,part:Builder) {
	function rod(model:Model,name:string,color:string,a:Vector3,b:Vector3,d:number) {
		const mid=a.Lerp(b,.5);
		const axis=b.sub(a);
		const p=part(model,name,color,mid.X,mid.Y,mid.Z,axis.Magnitude+.012,d,d,CFrame.identity,true);
		p.CFrame=CFrame.lookAt(mid,b,math.abs(axis.Unit.Y)>.95?Vector3.xAxis:Vector3.yAxis).mul(along);
	}
	function path(model:Model,name:string,color:string,d:number,points:Vector3[]) {
		for(let i=1;i<points.size();i++) rod(model,name,color,points[i-1],points[i],d);
	}
	function handle(parent:Model,x:number,y:number,z:number,w:number) {
		path(parent,"Grab handle",iron,.065,[new Vector3(x-w,y,z),new Vector3(x-w,y+.14,z),new Vector3(x+w,y+.14,z),new Vector3(x+w,y,z)]);
	}
	for(const i of [-1,1]) {
		const x=3.54*i;
		// Front mudguard hinge and its rolled edges.
		for(const j of [-1,1]) {
			part(hull,"Hinge",edgeColor(i,j),x+.43*j,.86,-5.14,.48,.12,.12,CFrame.identity,true);
			part(hull,"Folded edge",shade,x+j*.83,.63,-5.66,.047,.09,1.42,CFrame.Angles(-.31,0,0));
			part(hull,"Hinge pin",iron,x+.43*j,.84,-5.33,.08,.08,.09,up,true);
		}
		part(hull,"Front weld",worn,2.93*i,.69,-5.46,.052,.92,.05);
		part(hull,"Edge fastening",shade,i*3.28,1.43,-5.06,.43,.09,.07);
		part(hull,"Lamp bracket",iron,i*3.28,1.28,-4.75,.31,.16,.28);
		handle(hull,i*1.6,1.34,-3.85,.29);
		part(hull,"Hatch hinge",shade,i*1.6,1.34,-3.21,.55,.13,.13,CFrame.identity,true);
		for(const j of [-1,1]) {
			const z=-3.85+.48*j;
			part(hull,"Latch",iron,i*1.6+.44,1.33,z,.1,.07,.1,up,true);
		}
		// Cable eyes, stowage straps and the long side runs.
		const run=[new Vector3(i*3.5,1.31,-4.6),new Vector3(i*3.04,1.32,-4.98),
			new Vector3(i*2.7,1.32,-4.94),new Vector3(i*2.58,1.32,-4.65),
			new Vector3(i*2.76,1.31,-4.38),new Vector3(i*3.47,1.31,-4.11)];
		path(hull,"Tow eye",iron,.09,run);
		path(hull,"Cable",iron,.086,[new Vector3(i*3.5,1.31,3.8),new Vector3(i*3.29,1.32,4.49),
			new Vector3(i*3.03,1.34,4.55),new Vector3(i*2.91,1.34,4.38),new Vector3(i*3.18,1.33,3.46),new Vector3(i*3.18,1.31,-3.53)]);
		for(const z of [-3.65,-1.3,1.5,3.44]) {
			part(hull,"Cable clip",shade,i*3.37,1.41,z,.66,.07,.15);
			for(const j of [-1,1]) part(hull,"Nut",worn,i*3.37+j*.28,1.46,z,.05,.077,.077,up,true);
		}
		// Vent bank and fan covers above the engine.
		part(hull,"Radiator inset",dark,i*1.84,1.218,4.31,2.43,.04,1.87);
		for(const j of [-1,1]) {
			part(hull,"Grille rim",shade,i*1.84+1.18*j,1.31,4.31,.075,.15,1.93);
			part(hull,"Grille rim",shade,i*1.84,1.31,4.31+.93*j,2.45,.15,.06);
			part(hull,"Grille tie",edgeColor(j,i),i*1.84+.56*j,1.315,4.31,.062,.047,1.82);
		}
		for(const y of [-.36,.71]) {
			part(hull,"Exhaust clamp",iron,i*1.54,y,5.68,.105,.926,.926,up,true);
			part(hull,"Clamp bolt",worn,i*1.54,y,6.15,.12,.12,.12,along,true);
		}
		for(const j of [-1,1]) part(hull,"Stack spacer",iron,i*1.54+.22*j,1.69,5.63,.069,.29,.069);
		part(hull,"Rear flange",shade,i*2.53,.1,5.33,.59,1.17,.23);
		for(const y of [-.34,.53]) part(hull,"Rear nut",iron,i*2.53,y,5.48,.11,.14,.14,along,true);

		// Cast cheek transitions, lifting lugs and smoke pot clamps.
		part(tower,"Cheek",paint,i*2.085,0,-1.3,.51,1.87,1.56,CFrame.Angles(0,-i*.25,0));
		part(tower,"Socket",shade,i*2.49,.02,-1.04,.23,.55,.55,CFrame.identity,true);
		part(tower,"Cap",iron,i*2.63,.02,-1.04,.09,.31,.31,CFrame.identity,true);
		part(tower,"Flare rack",iron,i*2.5,.51,-.89,.19,.16,1.21,CFrame.Angles(.14,0,0));
		for(const j of [-1,1]) part(tower,"Rack nut",worn,i*2.62,.49,-.89+.44*j,.065,.09,.09,CFrame.identity,true);
		part(tower,"Storage latch",iron,i*1.38,.67,3.253,.19,.63,.1);
		part(tower,"Buckle",worn,i*1.38,.51,3.32,.27,.12,.09);
		part(tower,"Bin corner",edgeColor(i,1),i*1.98,.2,3.235,.09,1.41,.07);
		part(mount,"Cast rim",shade,i*2.01,0,-.872,.13,1.39,.14);
		for(const j of [-1,1]) part(mount,"Eyelet",worn,i*1.28,.97,j*.33,.23,.095,.16);
	}
	// Circular mantlet joint and a stepped tube collar.
	for(const [z,d,c] of [[-.94,1.45,shade],[-1.017,1.23,edgeColor(1,1)],[-1.06,1.07,iron]] as const)
		part(mount,"Mantlet flange",c,0,0,z,.12,d,d,along,true);
	for(let k=0;k<10;k++) {
		const a=k*math.pi/5;
		part(mount,"Flange stud",worn,.657*math.sin(a),.657*math.cos(a),-1.024,.09,.097,.097,along,true);
	}
	for(const x of [-1.17,1.03,1.28]) {
		part(mount,"Sight rim",shade,x,.08,-.925,.084,.205,.205,along,true);
		part(mount,"Sight glass",dark,x,.08,-.977,.038,.134,.134,along,true);
	}
	for(const [z,d] of [[-1.76,.84],[-2.91,.652],[-3.57,.66],[-4.01,.5],[-6.12,.51],[-7.16,.63]]) {
		part(tube,"Tube band",worn,0,0,z,.074,d,d,along,true);
	}
	// Periscope guards and hatch hardware.
	for(let k=0;k<8;k++) {
		const a=k*math.pi/4;
		part(tower,"Cupola stud",worn,-1.05+.77*math.sin(a),1.766,.71+.77*math.cos(a),.065,.095,.095,up,true);
		part(tower,"Vision hood",shade,-1.05+.93*math.sin(a),1.6,.71+.93*math.cos(a),.49,.078,.18,CFrame.Angles(0,a,0));
	}
	handle(tower,-1.05,1.745,.7,.25);
	handle(tower,1.05,1.18,-.34,.24);
	part(tower,"Hatch hinge",shade,1.05,1.23,.29,.68,.142,.142,CFrame.identity,true);
	part(tower,"Vent cap",shade,.82,1.14,1.57,.18,.79,.79,up,true);
	part(tower,"Vent flange",paint,.82,1.25,1.57,.09,.85,.85,up,true);
	part(hull,"Toolbox",leather,-.19,1.39,-4.15,1.55,.37,.79);
	for(const i of [-1,1]) part(hull,"Tool strap",iron,-.19+i*.55,1.4,-4.15,.104,.41,.81);
	part(hull,"Shovel haft",leather,2.77,1.342,.15,4.66,.095,.095,along,true);
	part(hull,"Shovel blade",shade,2.77,1.34,-2.36,.52,.094,.72,CFrame.Angles(.075,0,0));
	part(hull,"Jack",shade,0,.01,5.57,1.1,1.04,.46);
	part(hull,"Jack socket",iron,0,.01,5.84,.5,.58,.21);
}
function edgeColor(a:number,b:number) {return a*b>0?"8a8982":"76756e";}
