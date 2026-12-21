import { GATES, clockText } from "../shared/course";
import { fleet, REAPER, TANK } from "../shared/fleet";
import { armorConfig, TRACK_REPAIR_DURATION } from "../shared/armor";
import { awards, MASTERY_STEP } from "../shared/career";
import { SITES, RADIUS, GOAL } from "../shared/match";
import { BRANCHES, magazine, battery, health, movement, Branch, cap, boost, signal, WEAPONS } from "../shared/combat";

const me=game.GetService("Players").LocalPlayer;
const world=game.GetService("Workspace");
const ink=Color3.fromHex("10191f"), pale=Color3.fromHex("eef1ec"), mint=Color3.fromHex("73f6cc");
const orange=Color3.fromHex("ffa14a"), dim=Color3.fromHex("a8b8bf"), red=Color3.fromHex("ff684e");
const azure=Color3.fromHex("62cbff"),ember=Color3.fromHex("ff825d");
const muted=Color3.fromHex("2b3a43");
export function stat(key: string) {return (me.GetAttribute(key) as number | undefined) ?? 0;}

function rect(parent: Instance,x:number,y:number,w:number,h:number,bg=ink,alpha=0,ax=0,ay=0) {
	const f=new Instance("Frame");
	f.Size=UDim2.fromOffset(w,h);
	f.AnchorPoint=new Vector2(ax,ay);
	f.Position=new UDim2(ax,x,ay,y);
	f.BackgroundColor3=bg;
	f.BorderSizePixel=0;
	f.BackgroundTransparency=alpha;
	f.Parent=parent;
	return f;
}
function label(parent: Instance,x:number,y:number,w:number,h:number,size:number,color=pale,center=false) {
	const t=new Instance("TextLabel");
	t.Position=UDim2.fromOffset(x,y);
	t.Size=UDim2.fromOffset(w,h);
	t.BackgroundTransparency=1;
	t.TextColor3=color;
	t.Text="";
	t.Font=Enum.Font.GothamBold;
	t.TextSize=size;
	t.TextXAlignment=center ? Enum.TextXAlignment.Center : Enum.TextXAlignment.Left;
	t.Parent=parent;
	return t;
}
function tap(parent: Instance, fn:()=>void) {
	const b=new Instance("TextButton");
	b.Text="";
	b.BackgroundTransparency=1;
	b.Size=UDim2.fromScale(1,1);
	b.Parent=parent;
	b.Activated.Connect(fn);
	return b;
}
function slot(parent: Instance, x: number, title: string) {
	const panel=rect(parent,x,0,139,62,ink,0.12);
	const bar=rect(panel,0,0,139,3,orange);
	const name=label(panel,12,8,90,20,13,dim);
	name.Text=title;
	const value=label(panel,12,26,118,29,21);
	let longGun:Frame|undefined;
	if(x===0) {
		longGun=rect(panel,0,0,139,62,ink,1);
		rect(longGun,73,18,24,3,pale);
		rect(longGun,85,16,9,7,pale);
		rect(longGun,97,21,6,13,pale).Rotation=12;
		rect(longGun,104,11,9,6,pale);
		rect(longGun,120,18,7,10,pale);
		rect(panel,89,16,36,7,pale);
		rect(panel,91,21,9,16,pale).Rotation=12;
		rect(panel,100,23,9,4,pale);
	} else {
		for (const r of [-36,36]) rect(panel,89,24,36,3,pale).Rotation=r;
		for (const dx of [87,117]) for(const dy of [13,34]) rect(panel,dx,dy,11,3,pale);
		rect(panel,102,18,10,15,pale);
	}
	return {panel,bar,value,name,longGun};
}

export interface Readout {
	aimAt?:Vector3;
	craft:number;
	mode:string;
	time:number;
	speed:number;
	alt:number;
	tilt:number;
	nv:boolean;
	range:number;
}
export class Hud {
	public selected=0;
	public clearNotice() {this.until=0;}
	public ru=true;
	public help=true;
	public menu=false;
	private screen=new Instance("ScreenGui");
	private heading=rect(this.screen,18,57,191,53,ink,0.13);
	private sector=label(this.heading,15,6,171,21,16);
	private level=label(this.heading,15,28,173,18,12,dim);
	private bank=rect(this.screen,-18,57,178,42,ink,0.1,1);
	private bankText=label(this.bank,0,0,178,42,14,orange,true);
	private vital=rect(this.screen,18,-20,194,61,ink,0.12,0,1);
	private hp=label(this.vital,38,7,152,28,19);
	private hpLine=rect(this.vital,13,42,168,7,mint);
	private inventory=rect(this.screen,-18,-20,283,62,ink,1,1,1);
	private pistol=slot(this.inventory,0,"1    P-9");
	private fpv=slot(this.inventory,144,"2    FPV");
	private hints=rect(this.screen,0,-94,580,31,ink,0.23,0.5,1);
	private keys=label(this.hints,0,0,580,31,13,pale,true);
	private console=rect(this.screen,0,-20,400,58,ink,0.15,0.5,1);
	private data=label(this.console,0,2,400,28,18,mint,true);
	private data2=label(this.console,0,30,400,22,13,pale,true);
	private armorLine=rect(this.console,0,0,400,3,mint);
	private repairLine=rect(this.console,0,55,195,3,orange);
	private reloadLine=rect(this.console,205,55,195,3,mint);
	private reticle=rect(this.screen,0,0,25,25,ink,1);
	private ring=new Instance("UIStroke");
	private board=label(this.screen,0,-141,252,31,15,mint,true);
	private staticLayer=rect(this.screen,0,0,0,0,ink,.84);
	private lostUntil=0;
	private center=rect(this.screen,0,0,40,40,ink,1,0.5,0.5);
	private message=rect(this.screen,0,116,384,36,ink,0.17,0.5,0);
	private note=label(this.message,0,0,384,36,15,orange,true);
	private marker=rect(this.screen,0,0,142,28,ink,0.13,0.5,0.5);
	private cache=label(this.marker,0,0,142,28,13,mint,true);
	private menuLayer=rect(this.screen,0,0,0,0,ink,0.38);
	private sheet=rect(this.menuLayer,0,0,460,535,ink,0.02,0.5,0.5);
	private arsenal=rect(this.menuLayer,337,0,196,535,ink,0.01,0.5,0.5);
	private guns=new Array<TextLabel>();
	private details=new Array<TextLabel>();
	private arTitle=label(this.arsenal,16,14,174,36,19,mint);
	private shortcut=label(this.arsenal,16,362,173,152,13,dim);
	private title=label(this.sheet,23,14,390,36,21);
	private balance=label(this.sheet,23,54,420,21,14,orange);
	private foot=label(this.sheet,22,497,420,23,12,dim);
	private rows=new Array<{bar:Frame;text:TextLabel;detail:TextLabel;price:TextLabel}>();
	private scales=new Array<UIScale>();
	private score=rect(this.screen,0,57,330,53,ink,.12,.5);
	private left=label(this.score,0,1,118,30,18,azure,true);
	private right=label(this.score,212,1,118,30,18,ember,true);
	private clock=label(this.score,102,1,126,30,16,pale,true);
	private siteBars=SITES.map(({letter},i)=>{
		const x=6+107*i;
		const name=label(this.score,x,28,104,19,12,dim,true);
		name.Text=letter;
		rect(this.score,x,48,104,3,muted);
		const bar=rect(this.score,x,48,104,3,pale);
		const pin=rect(this.screen,0,0,63,23,ink,.23,.5,.5);
		const distance=label(pin,0,0,63,23,13,pale,true);
		return {name,bar,pin,distance};
	});
	private pose=label(this.vital,98,8,83,27,11,dim,true);
	private results=rect(this.screen,0,0,432,231,ink,.035,.5,.5);
	private outcome=label(this.results,0,14,432,39,26,pale,true);
	private totals=label(this.results,0,54,432,36,23,mint,true);
	private summary=label(this.results,0,99,432,32,14,pale,true);
	private next=label(this.results,0,189,432,25,14,dim,true);
	private reward=label(this.results,0,137,432,28,16,orange,true);
	private rewardHint=label(this.results,0,165,432,20,13,mint,true);
	private signal=rect(this.screen,0,57,330,56,ink,.1,.5);
	private mission=label(this.signal,0,3,330,25,16,mint,true);
	private subtitle=label(this.signal,0,27,330,24,13,pale,true);
	private progress=GATES.map((_,i)=>rect(this.signal,4+81*i,53,79,3,muted));
	private tasks=rect(this.screen,18,119,191,82,ink,.18);
	private tier=label(this.tasks,12,5,170,21,13,mint);
	private objectivesText=label(this.tasks,12,27,170,49,12,pale);
	private event=rect(this.screen,0,161,320,28,ink,.12,.5);
	private eventText=label(this.event,0,0,320,28,13,orange,true);
	private cue=rect(this.screen,0,0,136,25,ink,.2,.5,.5);
	private cueText=label(this.cue,0,0,136,25,13,mint,true);
	private pingUntil=0;
	private pingKind="";
	private pingAt=Vector3.zero;
	public ping(kind:string,pos:Vector3) {
		this.pingKind=kind;
		this.pingAt=pos;
		this.pingUntil=time()+4;
	}
	private until=0;
	private flash=0;
	private latest="";
	private refresh=0;

	public constructor(upgrade:(b:Branch)=>void) {
		this.screen.Name="LostSignal";
		this.screen.ZIndexBehavior=Enum.ZIndexBehavior.Sibling;
		this.screen.IgnoreGuiInset=true;
		this.screen.ResetOnSpawn=false;
		this.screen.AutoLocalize=false;
		this.board.Position=new UDim2(.5,-126,1,-184);
		this.board.BackgroundColor3=ink;
		this.board.BackgroundTransparency=.11;
		this.board.Visible=this.staticLayer.Visible=this.reticle.Visible=false;
		this.staticLayer.Size=UDim2.fromScale(1,1);
		for(let j=0;j<20;j++) {
			const line=rect(this.staticLayer,0,0,0,0,j%3===0?mint:pale,.79);
			line.Position=UDim2.fromScale(0,(j+math.random())/20);
			line.Size=new UDim2(1,0,0,math.random(1,4));
		}
		const lost=label(this.staticLayer,0,0,220,32,15,pale,true);
		lost.Text="×    SIGNAL LOST    ×";
		lost.Position=new UDim2(.5,-110,.5,-16);
		lost.BackgroundTransparency=.16;
		lost.BackgroundColor3=ink;
		new Instance("UICorner",this.reticle).CornerRadius=new UDim(1,0);
		this.ring.Thickness=2;
		this.ring.Parent=this.reticle;
		this.menuLayer.Size=UDim2.fromScale(1,1);
		this.menuLayer.Visible=false;
		this.score.Name="Match";
		this.signal.Name="Signal";
		this.tasks.Name="Week";
		this.cue.Visible=this.signal.Visible=false;
		this.objectivesText.TextYAlignment=Enum.TextYAlignment.Top;
		this.results.Name="Results";
		this.results.Visible=false;
		this.results.ZIndex=4;
		this.menuLayer.ZIndex=5;
		this.hp.Size=UDim2.fromOffset(90,29);
		this.hp.TextSize=16;
		for(const {pin} of this.siteBars) pin.Visible=false;
		rect(this.arsenal,0,0,196,4,mint);
		WEAPONS.forEach((g,i)=>{
			const gun=label(this.arsenal,16,76+69*i,168,24,17);
			gun.Text="["+(i===0?1:i+2)+"]    "+g.name;
			this.guns.push(gun);
			this.details.push(label(this.arsenal,16,101+69*i,168,21,13,dim));
			rect(this.arsenal,16,133+69*i,160,1,muted);
		});
		this.sheet.Name="Upgrades";
		this.marker.Name="CacheMarker";
		this.note.Name="Notice";
		this.cache.Name="Resupply";
		this.bankText.Name="Progress";
		this.hp.Name="HP";
		this.fpv.value.Name="Stock";
		this.pistol.value.Name="Ammo";
		this.data.Name="Telemetry";
		this.note.TextColor3=orange;
		this.marker.Visible=false;
		rect(this.heading,0,0,4,53,orange);
		rect(this.vital,12,18,16,5,mint);
		rect(this.vital,18,12,5,17,mint);
		rect(this.vital,13,42,168,7,muted);
		this.hpLine.ZIndex=2;
		tap(this.bank,()=>{if(!me.GetAttribute("Piloting")) this.menu=!this.menu;});
		for (const sign of [-1,1]) {
			for (const horiz of [true,false]) {
				const x=20+(horiz?sign*11:0), y=20+(horiz?0:sign*11);
				const w=horiz?8:2,h=horiz?2:8;
				rect(this.center,x-w/2-1,y-h/2-1,w+2,h+2,ink,0.42);
				rect(this.center,x-w/2,y-h/2,w,h,pale);
			}
		}
		rect(this.center,18,18,4,4,orange);
		rect(this.sheet,0,0,460,4,orange);
		const close=label(this.sheet,405,12,42,38,22,dim,true);
		close.Text="×";
		tap(close,()=>this.menu=false);
		BRANCHES.forEach((b,i)=>{
			const row=rect(this.sheet,20,86+i*59,420,53,muted);
			row.Name=b;
			const bar=rect(row,0,0,4,53,orange);
			const text=label(row,17,5,255,23,16);
			const detail=label(row,17,27,310,19,12,dim);
			const price=label(row,321,0,96,53,16,orange,true);
			this.rows.push({bar,text,price,detail});
			tap(row,()=>upgrade(b));
		});
		for (const panel of [this.event,this.signal,this.tasks,this.score,this.results,this.heading,this.bank,this.vital,this.inventory,this.hints,this.console,this.sheet,this.arsenal,this.message]) {
			const scale=new Instance("UIScale",panel);
			this.scales.push(scale);
		}
		this.screen.Parent=me.WaitForChild("PlayerGui");
	}
	public say(ru: string,en: string,t=1.8) {
		this.latest=this.ru?ru:en;
		this.until=time()+t;
	}
	public interference() {
		this.lostUntil=time()+.32;
		this.flash=time()+.45;
	}
	public nearTank() {
		const root=me.Character?.PrimaryPart;
		if(!root || this.menu || me.GetAttribute("Piloting") || world.GetAttribute("Phase")==="result") return false;
		const solo=world.GetAttribute("Phase")==="practice";
		for(const name of ["Azure","Ember"]) {
			if(!solo && name!==me.Team?.Name) continue;
			const vehicle=world.FindFirstChild(name+" Tank") as Model|undefined;
			if(vehicle?.PrimaryPart && !vehicle.GetAttribute("Occupied")
				&& vehicle.PrimaryPart.Position.sub(root.Position).Magnitude<=armorConfig.entryRadius) return true;
		}
		return false;
	}
	public hit(amount: number,killed: boolean) {
		this.flash=time()+0.16;
		this.say(killed?"ЦЕЛЬ УСТРАНЕНА    +1 ОЧКО":"ПОПАДАНИЕ   −"+amount,killed?"ELIMINATION    +1 POINT":"HIT   −"+amount,killed?2:0.6);
	}
	private shop() {
		const free=stat("Points");
		this.title.Text=this.ru?"УЛУЧШЕНИЯ":"UPGRADES";
		this.balance.Text=(this.ru?"Доступно очков   ":"Points available   ")+free;
		this.foot.Text=me.GetAttribute("SessionOnly") ? (this.ru?"Тренировка   /   Прогресс до выхода":"Practice   /   Session progress only") :
			(this.ru?"Одно устранение даёт одно очко":"Earn one point per elimination");
		this.arTitle.Text=this.ru?"АРСЕНАЛ":"ARSENAL";
		this.shortcut.TextSize=12;
		this.shortcut.Text=this.ru?`2   Запуск FPV
N   Ночное зрение
V   Громкость
L   English

Shift   Бег    C / Z   Стойка
K / J   Сезон / время`:`2   Launch FPV
N   Night vision
V   Volume
L   Русский

Shift   Run    C / Z   Pose
K / J   Season / time`;
		WEAPONS.forEach((gun,i)=>{
			const ready=stat("Kills")+1>=gun.level;
			this.guns[i].TextColor3=ready?mint:dim;
			this.details[i].Text=ready?(gun.auto?(this.ru?"Автомат":"Automatic"):(this.ru?"Одиночный":"Semi-auto"))+"    /    "+gun.damage:
				(this.ru?"С уровня ":"Unlock at Lv. ")+gun.level;
		});
		const titles=this.ru?["Оружие","Аккумулятор","Скорость FPV","Дальность FPV","Камера FPV","Броня","Бег"]:["Weapons","Battery","FPV speed","FPV range","FPV camera","Armor","Running"];
		const captions=this.ru?["Магазин","Полёт, с","Мощность, %","Сигнал, м","","Здоровье","Скорость"]:["Magazine","Flight time (s)","Power (%)","Link (m)","","Health","Speed"];
		const values=[(r:number)=>magazine(r,stat("Weapon")),battery,(r:number)=>math.round(boost(r)*100),signal,capNumber,health,movement];
		function capNumber(r:number) { return r; }
		BRANCHES.forEach((b,i)=>{
			const row=this.rows[i], rank=stat(b),max=rank===cap(b);
			row.text.Text=(i+1)+"    "+titles[i]+"     "+rank+" / "+cap(b);
			row.detail.Text=b==="Camera"?(this.ru?"Ночное зрение   [N]":"Night vision   [N]"):captions[i]+"    "+values[i](rank)+(max?"":"   →   "+values[i](rank+1));
			row.price.Text=max?"MAX":this.ru?"+ 1 ур.":"+ 1 LV";
			row.bar.BackgroundColor3=row.price.TextColor3=max?mint:free>0?orange:dim;
		});
	}
	private objectives(camera:Camera,ratio:number) {
		const phase=world.GetAttribute("Phase");
		const result=phase==="result", practice=phase==="practice";
		const points=(key:string)=>(world.GetAttribute(key) as number)??0;
		const left=points("Azure"),right=points("Ember"),seconds=points("Seconds");
		const blue=me.Team?.Name==="Azure";
		const you=this.ru?"ВЫ":"YOU";
		this.left.Text=(blue?you+"  ":"")+left;
		this.right.Text=right+(blue?"":"  "+you);
		this.clock.Text=practice?(this.ru?"ТРЕНИРОВКА":"PRACTICE"):string.format("%d:%02d  ·  %d",math.floor(seconds/60),seconds%60,points("Goal")||GOAL);
		this.results.Visible=result;
		const duel=world.GetAttribute("Duel")===true;
		const gate=stat("Gate"), best=stat("BestMs");
		const starts=points("StartsIn");
		const trial=gate>0;
		this.score.Visible=!result && !practice;
		this.signal.Visible=practice && !this.menu && (trial || starts>0 || !me.GetAttribute("Piloting"));
		this.tasks.Visible=this.help && !result && !me.GetAttribute("Piloting");
		const xp=stat("XP");
		const badge=me.GetAttribute("Emblem")===true;
		const title=xp<MASTERY_STEP?(this.ru?"«МОХ»":"MOSS"):(this.ru?"МАСТЕР ":"MASTERY ")+(math.floor(xp/MASTERY_STEP)+1);
		this.tier.Text=(badge?"★  ":"")+title+"    "+xp%MASTERY_STEP+" / "+MASTERY_STEP+" XP";
		const taken=math.min(3,stat("Taken"))+"/3", intercept=math.min(2,stat("Intercepts"))+"/2";
		this.objectivesText.Text=(this.ru?"Неделя   •   2 из 3 за ★":"Weekly   •   2 of 3 for ★")+"\n"+(this.ru?"Флаги ":"Flags ")+taken+"   FPV "+intercept+"\n"+(this.ru?"Улучшить время  ":"Beat best  ")+math.min(1,stat("Improved"))+"/1";
		if(practice) {
			const elapsed=math.max(0,world.GetServerTimeNow()-stat("TrialStart"));
			const pad=game.GetService("UserInputService").PreferredInput===Enum.PreferredInput.Gamepad;
			const key=pad?"[D→]":"[T]";
			this.mission.Text=starts>0?(this.ru?"СОПЕРНИК НАЙДЕН  •  ":"MATCH STARTS IN  •  ")+starts:
				trial?(this.ru?"ВОРОТА   ":"GATE   ")+gate+" / "+GATES.size()+"      "+string.format("%.2f s",elapsed):
				key+(this.ru?"   ВЕРНИ СИГНАЛ":"   RECOVER SIGNAL");
			this.subtitle.Text=starts>0?(this.ru?"Полный боезапас на старте":"Full loadout on spawn"):
				trial?(this.ru?"W вперёд   •   Рекорд  ":"W forward   •   Best  ")+clockText(best):
				(this.ru?"Рекорд  ":"Best  ")+clockText(best)+(this.ru?"      [I] Позвать друга":"      [I] Invite friend");
			this.progress.forEach((bar,i)=>bar.BackgroundColor3=i<gate-1?mint:i===gate-1?orange:muted);
		}
		const beaconTime=points("BeaconTime");
		const carrier=world.GetAttribute("Carrier");
		const mine=carrier===me.UserId;
		const beacon=beaconTime>0 && phase==="live";
		const tracked=me.GetAttribute("BeaconTarget") as Vector3|undefined;
		this.event.Visible=beacon;
		if(beacon) {
			const scan=stat("Scan");
			const line=mine?(this.ru?"ДОСТАВЬ САМОПИСЕЦ":"DELIVER THE RECORDER"):
				carrier!==undefined?(this.ru?"САМОПИСЕЦ ПОДОБРАН":"RECORDER TAKEN"):
				tracked?(this.ru?"ЗАБЕРИ САМОПИСЕЦ":"RECOVER THE BOX"):
				me.GetAttribute("Piloting")?(this.ru?"СКАНИРОВАНИЕ  ":"SCANNING  ")+scan+"%":
				(this.ru?"НАЙДИ ЧЁРНЫЙ ЯЩИК":"LOCATE BLACK BOX");
			this.eventText.Text=line+"   /   "+beaconTime+" s";
		}
		const object=beacon && (mine || carrier===undefined);
		const target=trial?GATES[gate-1]:object?(tracked??world.GetAttribute("BeaconArea") as Vector3):
			this.pingUntil>time() && phase==="live"?this.pingAt:undefined;
		this.cue.Visible=false;
		if(target && !this.menu) {
			const [p,visible]=camera.WorldToViewportPoint(target);
			const v=camera.ViewportSize;
			const x=p.Z>0?p.X:camera.CFrame.PointToObjectSpace(target).X<0?0:v.X;
			const dist=math.round(camera.CFrame.Position.sub(target).Magnitude*.28);
			this.cue.Visible=!trial || dist>2;
			this.cue.Position=UDim2.fromOffset(math.clamp(x,73,math.max(73,v.X-73)),math.clamp(visible?p.Y-(trial?64:25):v.Y/2,190,math.max(190,v.Y-135)));
			const what=object?(mine?(this.ru?"БАЗА":"BASE"):tracked?(this.ru?"ЯЩИК":"BOX"):(this.ru?"ПОИСК":"SEARCH")):trial?(this.ru?"ЦЕЛЬ":"GATE"):this.pingKind==="guard"?(this.ru?"ЗАЩИЩАЮ":"DEFENDING"):
				this.pingKind==="cache"?(this.ru?"ЯЩИК":"CACHE"):(this.ru?"ПОМОЩЬ":"HELP");
			this.cueText.Text=(x<73?"◀ ":"")+what+"  "+dist+(this.ru?" м":" m")+(x>v.X-73?" ▶":"");
		}
		if (result) {
			this.outcome.Text=left===right?(this.ru?"НИЧЬЯ":"DRAW"):blue===(left>right)?(this.ru?"ПОБЕДА":"VICTORY"):(this.ru?"ПОРАЖЕНИЕ":"DEFEAT");
			this.totals.Text=left+"     /     "+right;
			this.summary.Text=(this.ru?"Захваты  ":"Captures  ")+stat("Captures")+(this.ru?"     Помощь  ":"     Assists  ")+stat("Assists")+(this.ru?"     Очки  ":"     Score  ")+stat("Score");
			const remaining=MASTERY_STEP-xp;
			const skin=remaining<=0?(this.ru?"КАМУФЛЯЖ «МОХ»":"MOSS CAMO"):(this.ru?"До «Мха» ":"Moss in ")+remaining+" XP";
			this.rewardHint.Text=remaining<=0?"":remaining<=awards.Intercept+awards.Finish?
				(this.ru?"Сбей FPV и доиграй раунд":"Shoot down an FPV and finish the round"):
				(this.ru?"Захвати точку и доиграй раунд":"Capture a point and finish the round");
			this.reward.Text="+"+stat("RoundXP")+" XP   •   "+skin;
			this.summary.Text+="    [I] "+(this.ru?"Друг":"Invite");
			this.next.Text=(this.ru?"Следующий раунд через ":"Next round in ")+seconds+(this.ru?" с":" s");
		}
		const stance=me.GetAttribute("Stance");
		this.pose.Text=stance==="Crouch"?(this.ru?"ПРИСЕД":"CROUCH"):stance==="Prone"?(this.ru?"ЛЁЖА":"PRONE"):stance==="Sprint"?(this.ru?"БЕГ":"SPRINT"):"";
		SITES.forEach(({x,z,letter,ru,en},i)=>{
			const {bar,name,pin,distance}=this.siteBars[i];
			name.Visible=bar.Visible=!duel || i===1;
			if(duel && i!==1) {pin.Visible=false;return;}
			const meter=points(letter+"Meter");
			const owner=points(letter+"Owner");
			const contest=world.GetAttribute(letter+"Conflict")===true;
			const tint=contest?orange:owner===1?azure:owner===-1?ember:pale;
			const delta=camera.CFrame.Position.sub(new Vector3(x,0,z));
			const close=delta.X**2+delta.Z**2<=RADIUS**2 && math.abs(delta.Y)<10;
			name.Text=letter+"  "+(contest?(this.ru?"СПОР":"CONTEST"):close && math.abs(meter)<100?math.abs(meter)+"%":this.ru?ru:en);
			bar.Size=UDim2.fromOffset(1.04*math.abs(meter),3);
			bar.BackgroundColor3=meter>0?azure:ember;
			name.TextColor3=distance.TextColor3=tint;
			const [pos,visible]=camera.WorldToViewportPoint(new Vector3(x,12,z));
			const v=camera.ViewportSize;
			pin.Visible=visible && !trial && !result && !this.menu && !close && pos.X>34 && pos.X<v.X-34 && pos.Y>120*ratio && pos.Y<v.Y-125*ratio;
			pin.Position=UDim2.fromOffset(pos.X,pos.Y);
			distance.Text=letter+"  "+math.round(delta.Magnitude*.28)+(this.ru?"м":"m");
		});
	}
	private nearest(camera: Camera,stock:number,flying:boolean,alive:boolean) {
		this.marker.Visible=false;
		const folder=world.FindFirstChild("Arena")?.FindFirstChild("Supplies");
		const root=me.Character?.PrimaryPart;
		if (!root || !folder) return;
		let best=math.huge;
		let target:BasePart|undefined;
		for (const model of folder.GetChildren()) {
			const box=model.FindFirstChild("Cache") as BasePart | undefined;
			if (!box) continue;
			const prompt=box.FindFirstChildOfClass("ProximityPrompt");
			const avail=box.GetAttribute("ReadyAt")===undefined;
			if (prompt) {
				prompt.Enabled=avail && !flying && !this.menu && stock===0 && alive;
				prompt.ActionText=this.ru?"Взять 2 FPV":"Take 2 FPV";
				prompt.ObjectText=this.ru?"Снабжение":"Supplies";
			}
			const d=root.Position.sub(box.Position).Magnitude;
			if (d<best && avail) {best=d;target=box;}
		}
		if (flying || !alive || !target || this.menu || (stock>0 && best>32)) return;
		const v=camera.ViewportSize;
		const [pos,onScreen]=camera.WorldToViewportPoint(target.Position.add(new Vector3(0,4.4,0)));
		if (stock===0 && best<=9 && onScreen) return;
		let x=pos.X,y=pos.Y;
		if (pos.Z<=0) {
			x=camera.CFrame.PointToObjectSpace(target.Position).X<0?0:v.X;
			y=v.Y*0.5;
		}
		if (stock>0 && (x<10 || x>v.X-10)) return;
		this.marker.Visible=true;
		this.marker.Position=UDim2.fromOffset(math.clamp(x,76,math.max(76,v.X-76)),math.clamp(y,116,math.max(116,v.Y-135)));
		this.cache.Text=(x<76?"◀  ":"")+(this.ru?"ЯЩИК":"CACHE")+(stock===0?"  +2    ":"    ")+math.ceil(best*0.28)+(this.ru?" м":" m")+(x>v.X-76?"  ▶":"");
	}
	public draw(camera: Camera,hum: Humanoid|undefined,drone: Readout|undefined,volume:number,reload?:number) {
		const now=time();
		this.staticLayer.Visible=now<this.lostUntil;
		this.reticle.Visible=false;
		if(drone?.aimAt) {
			const [point,visible]=camera.WorldToViewportPoint(drone.aimAt);
			this.reticle.Visible=true;
			const v=camera.ViewportSize;
			const x=point.Z>0?point.X:camera.CFrame.PointToObjectSpace(drone.aimAt).X>0?v.X:0;
			this.reticle.Position=UDim2.fromOffset(math.clamp(x,16,v.X-16)-12,math.clamp(point.Y,16,v.Y-16)-12);
			this.ring.Color=visible && stat("ReloadTank")<=world.GetServerTimeNow()?mint:orange;
		}
		this.center.Rotation=this.flash>now?45:0;
		this.menuLayer.Visible=this.menu;
		if (this.refresh>now) return;
		this.refresh=now+0.05;
		const alive=hum!==undefined && hum.Health>0;
		this.board.Visible=alive && !drone && this.nearTank();
		this.board.Text=this.ru?"[E]    СЕСТЬ В ТАНК":"[E]    ENTER TANK";
		const hp=hum?math.ceil(hum.Health):0,maxHp=hum?hum.MaxHealth:100;
		const ratio=math.clamp(math.min(camera.ViewportSize.X/936,camera.ViewportSize.Y/590),0.56,1.15);
		for(const s of this.scales) s.Scale=ratio;
		this.objectives(camera,ratio);
		this.sheet.Position=new UDim2(.5,-104*ratio,.5,10);
		this.arsenal.Position=new UDim2(.5,134*ratio+98*ratio,.5,10);
		const gun=stat("Weapon");
		this.pistol.name.Text=(gun===0?1:gun+2)+"    "+WEAPONS[gun].name;
		const ammo=stat("Ammo"),stock=stat("Stock"),kills=stat("Kills");
		const winter=world.GetAttribute("Winter");
		this.sector.Text=this.ru?(winter?"ПОСАДКА   /   ЗИМА":"ПОСАДКА   /   ЛЕТО"):(winter?"GROVE   /   WINTER":"GROVE   /   SUMMER");
		this.level.Text=(this.ru?"УР. ":"LV. ")+(kills+1)+(this.ru?"     УСТРАНЕНО  ":"     KILLS  ")+kills;
		this.bankText.Text=this.ru?"U    УЛУЧШЕНИЯ   "+stat("Points"):"U    UPGRADES   "+stat("Points");
		this.bank.Visible=!drone;
		this.hp.Text=hp+" / "+maxHp;
		this.hpLine.BackgroundColor3=hp<35?red:mint;
		this.hpLine.Size=UDim2.fromOffset(168*math.clamp(hp/maxHp,0,1),7);
		this.pistol.bar.BackgroundColor3=drone?muted:orange;
		this.pistol.longGun!.Visible=gun!==0;
		this.pistol.bar.Size=UDim2.fromOffset(139*(reload??1),3);
		this.fpv.bar.BackgroundColor3=drone?mint:muted;
		this.fpv.value.TextColor3=stock===0?red:mint;
		this.fpv.value.Text=stock+" / 2";
		this.fpv.name.Text="2   "+fleet[this.selected].name;
		this.pistol.value.Text=reload!==undefined?"•••":ammo+" / "+magazine(stat("Pistol"),gun);
		this.console.Visible=!!drone;
		const driving=drone?.craft===TANK;
		this.console.AnchorPoint=new Vector2(driving?1:.5,1);
		this.console.Position=driving?new UDim2(1,-18,1,-20):new UDim2(.5,0,1,-20);
		this.hints.Position=driving?new UDim2(.5,0,0,192):new UDim2(.5,0,1,-94);
		this.inventory.Visible=!drone;
		this.center.Visible=alive && !this.menu && reload===undefined;
		this.hints.Visible=this.help && alive && reload===undefined && world.GetAttribute("Phase")!=="result";
		this.keys.Text=drone?(this.ru?"WASD наклон   Q/E курс   Space/Shift высота   M режим   N ПНВ   X выход":"WASD tilt   Q/E yaw   Space/Shift lift   M mode   N NV   X exit")
			:(this.ru?"ЛКМ огонь   ПКМ прицел   R зарядить   Y тип   2 запуск   6 танк   H скрыть":"LMB fire   RMB aim   R reload   Y model   2 launch   6 tank   H hide");
		if(!drone && world.GetAttribute("Phase")==="live")
			this.keys.Text=(world.GetAttribute("Duel")?(this.ru?"Захвати B":"Capture B"):(this.ru?"Захвати A B C":"Capture A B C"))+
				(this.ru?"   •   Y тип   2 запуск   6 танк   F защита   G помощь   B ящик":"   •   Y model   2 launch   6 tank   F defend   G help   B cache");
		this.armorLine.Visible=this.repairLine.Visible=this.reloadLine.Visible=drone?.craft===TANK;
		if (drone) {
			this.data.TextColor3=drone.time<=8?red:mint;
			this.data2.TextColor3=pale;
			this.data.Text=drone.mode.upper()+"    "+math.ceil(drone.time)+" s    "+math.round(drone.speed)+" km/h    "+math.floor(drone.alt)+" m";
			const spec=fleet[drone.craft];
			this.data2.Text=spec.name+(drone.nv?"  NV   ":"   ")+drone.tilt+"°      V  "+math.round(volume*100)+"%      "+drone.range+" / "+(stat("Gate")>0?68:math.floor(signal(stat("Range"))*spec.range))+" m";
			if(drone.craft===TANK) {
				const clock=world.GetServerTimeNow();
				const repair=math.clamp(stat("RepairAt")-clock,0,TRACK_REPAIR_DURATION);
				const loading=math.clamp(stat("ReloadTank")-clock,0,armorConfig.reload);
				this.armorLine.Size=UDim2.fromOffset(400*stat("TankHP")/armorConfig.hp,3);
				this.repairLine.Size=UDim2.fromOffset(195*(1-repair/TRACK_REPAIR_DURATION),3);
				this.repairLine.BackgroundColor3=repair>0?orange:mint;
				this.reloadLine.Size=UDim2.fromOffset(195*(1-loading/armorConfig.reload),3);
				this.reloadLine.BackgroundColor3=loading>0?orange:mint;
				this.data.TextColor3=stat("TankHP")<armorConfig.hp/2?orange:mint;
				this.data.Text=(this.ru?"КОРПУС":"HULL")+"    "+stat("TankHP")+" / "+armorConfig.hp+" HP    "+math.round(drone.speed)+" km/h";
				this.data2.TextColor3=repair>0?orange:mint;
				const modules=(this.ru?"Л":"L")+(repair>0 && me.GetAttribute("LeftDown")?" ×":" ✓")+"   "+
					(this.ru?"П":"R")+(repair>0 && me.GetAttribute("RightDown")?" ×":" ✓");
				const fix=repair>0?(this.ru?"  РЕМОНТ ":"  REPAIR ")+string.format("%.1f",math.ceil(10*repair)/10):(this.ru?"  МТО ✓":"  ENG ✓");
				const gun=loading>0?(this.ru?"ЗАРЯДКА ":"RELOAD ")+string.format("%.1f",loading):(this.ru?"ОРУДИЕ ГОТОВО":"GUN READY");
				this.data2.Text=modules+fix+"      •      "+gun;
				this.keys.Text=this.ru?"WASD ход   Мышь башня   ЛКМ огонь   ПКМ / C прицел   E выход":"WASD drive   Mouse aim   LMB fire   RMB / C scope   E exit";
			} else if(drone.craft===REAPER) {
				this.data.Text="MQ-9 REAPER    "+math.ceil(drone.time)+" s    "+math.floor(drone.alt)+" m";
				this.data2.Text=(this.ru?"ОБЗОР":"FOV")+"   "+drone.tilt+"°    •    "+(this.ru?"СЕВЕР ↑":"NORTH ↑");
				this.keys.Text=this.ru?"WASD камера   Q/E масштаб   N ПНВ   X выход":"WASD camera   Q/E zoom   N NV   X exit";
				if(world.GetAttribute("Phase")==="live") this.keys.Text+=this.ru?"   G помощь":"   G help";
			}
		}
		const empty=stock===0 && !drone;
		this.message.Visible=!this.results.Visible && (!alive || this.until>now || (empty && stat("Gate")===0));
		this.note.Text=!alive?(me.GetAttribute("PilotDeath")?(this.ru?"ОПЕРАТОР ПОГИБ • ИЩИ УКРЫТИЕ":"PILOT DOWN • LAUNCH FROM COVER"):(this.ru?"ВОЗРОЖДЕНИЕ…":"RESPAWNING…")):this.until>now?this.latest:
			(this.ru?"НЕТ ДРОНОВ   /   НАЙДИ ЯЩИК И ЗАЖМИ E":"OUT OF DRONES   /   HOLD E AT A CACHE");
		this.nearest(camera,stock,drone!==undefined,alive);
		if (this.menu) this.shop();
	}
}
