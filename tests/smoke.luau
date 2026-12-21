-- Test the Luau and battlefield embedded in the actual file shipped to Studio.
local fs = require("@lune/fs")
local rbx = require("@lune/roblox")
local luau = require("@lune/luau")
local Vector3, CFrame = rbx.Vector3, rbx.CFrame
local game = rbx.deserializePlace(fs.readFile("build/LostSignal.rbxlx"))
local function load(module)
	return luau.load(module.Source, {
		debugName = module.Name,
		environment = {Vector3=Vector3, CFrame=CFrame},
	})()
end
local shared = game.ReplicatedStorage.Shared
local flight, combat = load(shared.flight), load(shared.combat)
local yard = game.Workspace.Front
local start = CFrame.new(-94,12,123)
local dt = flight.STEP
local function empty() return nil end
local function near(a,b,epsilon) assert(math.abs(a-b)<epsilon, ("got %.6f, expected %.6f"):format(a,b)) end
local function input(pitch,roll,yaw,lift)
	return {pitch=pitch or 0,roll=roll or 0,yaw=yaw or 0,lift=lift or 0}
end
local function run(drone,sticks,n)
	for _=1,n do drone:step(sticks,empty) end
end
local passed = 0
local function check(name,fn)
	fn()
	passed+=1
	print("PASS: "..name)
end

check("Place contains player, server, runtime, trenches, tree belts and shelters",function()
	assert(game.StarterPlayer.StarterPlayerScripts.TS.main:IsA("LocalScript"))
	assert(game.ServerScriptService.TS.main:IsA("Script"))
	assert(game.ReplicatedStorage.rbxts_include.RuntimeLib:IsA("ModuleScript"))
	assert(not game.Workspace.StreamingEnabled)
	assert(#yard.Trenches:GetChildren()>100 and #yard.Windbreaks:GetChildren()>100)
	local count=0
	for _,item in yard:GetChildren() do if item.Name=="Shelter" then count+=1 end end
	assert(count==4)
	for _,item in game:GetDescendants() do
		if item:IsA("LuaSourceContainer") then assert(luau.compile(item.Source)) end
	end
end)

check("Seasonal roof skins, shelter details and stair geometry",function()
	local steps,roofs=0,0
	for _,g in yard:GetChildren() do
		if g.Name=="Shelter" then
			local snow,solid=0,0
			for _,part in g:GetChildren() do
				if part.Name=="Roof snow" then
					assert(not part.CanQuery and not part.CanCollide and part.Transparency==1)
					snow+=1
				elseif part.Name=="Roof" then
					assert(part.CanCollide)
					solid+=1
				end
			end
			assert(snow==solid and solid>=2 and g:FindFirstChild("Drum") and g:FindFirstChild("Gable"))
			roofs+=solid
		end
	end
	for _,item in yard.Trenches:GetChildren() do
		if item.Name=="Step" then
			assert(item.CanCollide and item.Size.Z>=8)
			steps+=1
		end
	end
	assert(steps==64 and roofs==14)
end)

check("Foliage fallback preserves targeting and collision",function()
	local counts={CrownLeaves=0,Fir=0,Skirt=0}
	for _,p in yard:GetDescendants() do
		if counts[p.Name] then
			assert(not p.CanCollide and not p.CanQuery and p:FindFirstChild("Canopy"))
			counts[p.Name]+=1
		end
	end
	assert(counts.CrownLeaves>100 and counts.Fir>100 and counts.Skirt==2*counts.Fir)
end)

check("Stick deadzone, signed response and saturation",function()
	assert(flight.expo(0.06)==0 and flight.expo(-0.09)==0)
	assert(flight.expo(0.6)<0.6 and flight.expo(0.6)>0)
	near(flight.expo(-1.2),-1,1e-5)
	near(flight.expo(1),1,1e-5)
end)

check("Neutral hover holds 30 s in both modes",function()
	for _,mode in {"Angle","Acro"} do
		local drone = flight.Aircraft.new(start,mode)
		run(drone,input(),3600)
		assert((drone.position-start.Position).Magnitude<0.005 and not drone.failure)
	end
end)

check("Angle climbs, levels and brakes after releasing controls",function()
	local drone = flight.Aircraft.new(start)
	run(drone,input(1,0,0,0.25),180)
	assert(drone.position.Y>start.Position.Y+3 and drone.velocity.Z < -18)
	run(drone,input(),360)
	assert(drone.attitude.UpVector.Y>0.999 and drone.velocity.Magnitude<0.2)
end)

check("Right roll accelerates right, right yaw turns right",function()
	local drone = flight.Aircraft.new(start)
	run(drone,input(0,1),120)
	assert(drone.velocity.X>15)
	run(drone,input(0,0,1),96)
	-- Measure yaw in the horizontal plane while the controller banks to brake.
	local look=drone.attitude.LookVector
	assert(Vector3.new(look.X,0,look.Z).Unit.X>0.96)
	assert(drone.attitude.UpVector.X<0)
end)

check("Acro keeps its bank and Angle restores level",function()
	local drone = flight.Aircraft.new(start,"Acro")
	run(drone,input(0,0.5),30)
	run(drone,input(),55)
	assert(drone.attitude.UpVector.X>0.55)
	drone:toggle()
	run(drone,input(),110)
	assert(drone.attitude.UpVector.X < -0.1, "Expected real counter-bank")
	run(drone,input(),140)
	assert(drone.attitude.UpVector.Y>0.999 and drone.velocity.Magnitude<0.5)
end)

check("X mixer uses correct arm pairs, lag and throttle limits",function()
	local d=flight.Aircraft.new(start,"Acro")
	local initial=d.motors[1]
	run(d,input(1),1)
	assert(d.motors[1]<d.motors[2] and d.motors[3]<d.motors[4])
	local yaw=flight.Aircraft.new(start,"Acro")
	run(yaw,input(0,0,1),1)
	assert(yaw.motors[1]>yaw.motors[2] and yaw.motors[4]>yaw.motors[3])
	local lift=flight.Aircraft.new(start,"Acro")
	run(lift,input(0,0,0,1),1)
	assert(lift.motors[1]>initial and lift.motors[1]<0.75)
	run(lift,input(0,0,0,1),30)
	assert(lift:throttle()>0.99)
	run(lift,input(0,0,0,-1),48)
	assert(lift:throttle()<0.01)
end)

check("Ground cushion depends on clearance and orientation",function()
	local close=flight.Aircraft.new(start,"Acro")
	local high=flight.Aircraft.new(start,"Acro")
	close:step(input(),empty,0.12)
	high:step(input(),empty,4)
	assert(close.velocity.Y>high.velocity.Y and close.velocity.Y>0.02)
	local inverted=flight.Aircraft.new(start*CFrame.Angles(math.pi,0,0),"Acro")
	inverted:step(input(),empty,0.1)
	near(inverted.velocity.Y,-2*9.81/flight.METRES*dt,0.001)
end)

check("Mode switch keeps shaft speeds and angular momentum",function()
	local d=flight.Aircraft.new(start,"Acro")
	run(d,input(0.8),18)
	local before=d.attitude.LookVector.Y
	local motor=d.motors[2]
	d:toggle()
	near(d.motors[2],motor,1e-7)
	run(d,input(),1)
	assert(d.attitude.LookVector.Y<before)
end)

check("Repeated flips stay orthonormal, including saturated yaw",function()
	local d=flight.Aircraft.new(CFrame.new(0,140,0),"Acro")
	for i=1,480 do
		d:step(input(1,0.65,0.78,math.sin(i/15)),empty)
		for _,speed in d.motors do assert(speed>=0 and speed<=1) end
		near(d.attitude.UpVector.Magnitude,1,1e-4)
		near(d.attitude.LookVector:Dot(d.attitude.UpVector),0,1e-4)
		assert(not d.failure)
	end
end)

check("Soft contact slides, hard normal impact stops and freezes",function()
	local function ground() return {Distance=0.01,Normal=Vector3.new(0,1,0)} end
	local drone = flight.Aircraft.new(start)
	drone.velocity=Vector3.new(40,-3,0)
	drone:step(input(),ground)
	assert(not drone.failure and drone.velocity.X>35 and drone.velocity.Y>0)
	drone.velocity=Vector3.new(1,-23,0)
	drone:step(input(),ground)
	assert(drone.failure=="impact" and drone.velocity.Magnitude==0)
	for _,speed in drone.motors do assert(speed==0) end
	local p=drone.position
	run(drone,input(1),12)
	assert(drone.position==p)
end)

check("Water and signal-loss limits",function()
	for _,case in {{0,-18,"water"},{431,15,"range"},{0,266,"range"}} do
		local drone=flight.Aircraft.new(CFrame.new(case[1],case[2],0))
		run(drone,input(0,0,0,1),1)
		assert(drone.failure==case[3])
	end
end)

check("FPV speed upgrade changes flight consistently at 30, 60 and 120 FPS",function()
	local stock=flight.Aircraft.new(start)
	run(stock,input(1),360)
	local reference
	for _,fps in {30,60,120} do
		local drone=flight.Aircraft.new(start,"Angle",combat.boost(3))
		local accumulator=0
		for _=1,3*fps do
			accumulator+=1/fps
			while accumulator>=dt do
				drone:step(input(1),empty)
				accumulator-=dt
			end
		end
		assert(not drone.failure and drone.velocity.Magnitude>stock.velocity.Magnitude)
		if reference then assert((drone.position-reference).Magnitude<0.01) end
		reference=drone.position
	end
end)

check("Upgrade spending, limits, battery, range and night vision",function()
	local p=combat.fresh()
	assert(not combat.upgrade(p,"Speed"))
	p.Kills=5
	assert(not combat.upgrade(p,"Unknown"))
	assert(combat.upgrade(p,"Camera") and not combat.upgrade(p,"Camera"))
	for _=1,3 do assert(combat.upgrade(p,"Drone")) end
	assert(not combat.upgrade(p,"Drone") and combat.battery(p.Drone)==65)
	assert(combat.upgrade(p,"Range") and combat.signal(p.Range)==98)
	assert(combat.points(p)==0 and not combat.upgrade(p,"Armor"))
	assert(combat.health(3)==130 and combat.movement(3)>combat.movement(0))
end)

check("Two launches, cooldown and empty-only local resupply",function()
	local bag=combat.Loadout.new()
	bag:reset(0)
	assert(bag:launch(1) and not bag:launch(1.05) and bag.drones==1)
	assert(not bag:replenish(3,true))
	assert(bag:launch(2) and not bag:launch(5) and bag.drones==0)
	assert(not bag:replenish(20,true) and not bag:replenish(1,false))
	assert(bag:replenish(4,true) and bag.drones==2 and not bag:replenish(4,true))
end)

check("Weapon unlock thresholds, fire rate, separate magazines and reload",function()
	local bag=combat.Loadout.new()
	bag:reset(0)
	assert(bag:shoot(0) and not bag:shoot(0.1) and bag.ammo==11)
	assert(not bag:switchTo(1,1) and bag:switchTo(1,2) and bag.ammo==24)
	assert(bag:shoot(1) and bag:switchTo(0,2) and bag.ammo==11)
	assert(bag:reload(2,1) and not bag:shoot(3) and not bag:finishReload(3,1))
	assert(bag:finishReload(3.4,1) and bag.ammo==15)
	assert(bag:switchTo(1,2) and bag.ammo==23)
	assert(not bag:switchTo(2,4) and bag:switchTo(2,5))
	assert(not bag:switchTo(3,8) and bag:switchTo(3,9))
	assert(not bag:switchTo(-1,500) and not bag:switchTo(1.5,500) and not bag:switchTo(4,500))
end)

check("Drone direct and splash damage, stick validation",function()
	assert(combat.damageAt(0,0,true)>combat.health(3))
	assert(combat.damageAt(6,0,false)<combat.damageAt(2,0,false))
	assert(combat.damageAt(20,3,false)==0)
	assert(combat.validAxis(-1) and not combat.validAxis(0/0) and not combat.validAxis(2))
end)

check("Empty and tactical reload timings, interruption and upgrade",function()
	for id=0,3 do
		local bag=combat.Loadout.new()
		bag:reset(0)
		bag:switchTo(id,10)
		assert(bag:shoot(0) and bag:reload(1,0))
		local partial=bag.reloadDuration
		assert(bag:launch(1.2) and bag.reloadEnds==0 and not bag:finishReload(5,0))
		bag.ammo=0
		assert(bag:reload(7,0) and bag.reloadDuration>partial)
		assert(bag:finishReload(11,0) and bag:shoot(12))
		assert(bag:reload(13,3) and bag.reloadDuration<partial)
	end
end)

local rules=load(shared.match)
check("Contested objectives freeze, recover and change hands",function()
	local a=rules.Site.new()
	a:advance(2,true,false)
	near(a.progress,.4,1e-5)
	a:advance(5,true,true)
	assert(a.contested and a.owner==0)
	near(a.progress,.4,1e-5)
	a:advance(2,false,false)
	assert(a.progress==0)
	assert(a:advance(5,true,false)==1 and a.owner==1)
	assert(a:advance(1,true,false)==0)
	a:advance(2,false,true)
	a:advance(2,false,false)
	assert(a.owner==1 and a.progress==1)
	a:advance(5,false,true)
	assert(a.owner==0)
	assert(a:advance(5,false,true)==-1 and a.owner==-1)
end)

check("Round victory, tie, practice, restart and contested scoring",function()
	local m=rules.Match.new()
	m:step(1,false)
	assert(m.phase=="practice")
	m:step(1,true)
	assert(m.phase=="live" and m.remaining==rules.ROUND)
	local a,b=m.sites[1],m.sites[2]
	a:advance(5,true,false)
	b:advance(5,false,true)
	b:advance(1,true,true)
	m:step(3.2,true)
	assert(m.blue==3 and m.red==0)
	m:step(rules.GOAL,true)
	assert(m.phase=="result" and m:winner()==1)
	m:step(rules.BREAK,true)
	assert(m.phase=="live" and m.blue==0 and m.sites[1].owner==0)
	m:step(rules.ROUND,true)
	assert(m.phase=="result" and m:winner()==0)
	m:step(rules.BREAK,true)
	m:step(1,false)
	assert(m.phase=="practice" and m.remaining==0)
end)

local race=load(shared.course)
local career=load(shared.career)
check("Gates require an ordered crossing inside the opening",function()
	local route=race.Course.new()
	local first=race.GATES[1]
	local side=Vector3.new(race.APERTURE+.01,0,0)
	assert(not route:move(first+side+Vector3.zAxis,first+side-Vector3.zAxis,dt))
	assert(not route:move(first+Vector3.xAxis,first,dt))
	assert(not route:move(race.GATES[2]+Vector3.zAxis,race.GATES[2]-Vector3.zAxis,dt))
	for _,gate in race.GATES do
		assert(route:move(gate+Vector3.zAxis*12,gate-Vector3.zAxis*3,dt))
	end
	assert(route:finished() and not route:move(first,first,dt))
end)

check("New pilot can finish the tutorial in Angle without manual altitude correction",function()
	local route=race.Course.new()
	local drone=flight.Aircraft.new(CFrame.new(race.START),"Angle")
	for i=1,1200 do
		local before=drone.position
		drone:step(input(1,0,0,0),empty)
		route:move(before,drone.position,dt)
		assert(not drone.failure and drone.position.Y>3)
		if route:finished() then break end
	end
	assert(route:finished() and route:record()>3000 and route:record()<6000)
end)

check("Duel stays on B for the whole round, then resets to the larger mode",function()
	local m=rules.Match.new()
	m:step(.1,true,true)
	assert(m.duel and m.remaining==150 and m.goal==75 and m.round==1)
	m.sites[1].owner=1
	m.sites[3].owner=1
	m.sites[2].owner=-1
	m:step(4,true,false)
	assert(m.duel and m.blue==0 and m.red==4)
	m:step(71,true,false)
	assert(m.phase=="result" and m:winner()==-1)
	m:step(10,true,false)
	assert(m.round==2 and m.phase=="live" and not m.duel and m.goal==200)
	m:step(.2,false,true)
	assert(m.phase=="practice" and m:winner()==0)
end)

check("Career migration, stale record, invalid data and week rollover",function()
	local c=career.readCareer({Kills=5,XP=0/0,BestMs=-1})
	assert(c.XP==0 and c.BestMs==0 and not c.Emblem)
	career.updateWeek(c,30)
	assert(career.finishCourse(c,5200) and c.Improved==0)
	assert(not career.finishCourse(c,5300) and career.finishCourse(c,4800) and c.Improved==1)
	c.Taken=3
	career.updateWeek(c,30)
	assert(c.Emblem and career.challenges(c)==2)
	local newer=career.readCareer({Week=31,XP=60,BestMs=5000})
	local merged=career.mergeCareer(newer,c)
	assert(merged.BestMs==4800 and merged.XP==60 and merged.Emblem and merged.Taken==0)
	assert(merged.Week==31 and merged.Improved==0)
	assert(career.weekId(4*86400)==career.weekId(4*86400-1)+1)
end)

check("Team contribution caps, repeat victims, AFK and once-only delivery rewards",function()
	local c=career.Contribution.new()
	assert(c:grant("Capture",1)==40 and c:grant("Finish")==20 and c.earned==60)
	assert(c:grant("Finish")==0 and c:grant("Kill")==0)
	assert(career.Contribution.new():grant("Finish")==0)
	c=career.Contribution.new()
	assert(c:grant("Capture",0)==40 and c:grant("Capture",0)==40 and c:grant("Capture",0)==0)
	assert(c:grant("Capture",2)==40)
	assert(c:grant("Assist",12,0)==15 and c:grant("Kill",12,10)==0 and c:grant("Kill",12,13)==25)
	assert(c:grant("Scan")==20 and c:grant("Scan")==0)
	assert(c:grant("Deliver")==20 and c:grant("Deliver")==0)
end)

check("Moss unlocks from one capture and a completed round without kills",function()
	local c=career.Contribution.new()
	assert(c:grant("Capture",1)==40 and c.earned<career.MASTERY_STEP)
	assert(c:grant("Finish")==20 and c.earned==career.MASTERY_STEP)
	assert(c:grant("Finish")==0 and c.earned==60)
end)

check("Two rounds with one FPV interception each unlock Moss",function()
	local xp=0
	for round=1,2 do
		local c=career.Contribution.new()
		xp+=c:grant("Intercept")
		assert(xp<career.MASTERY_STEP)
		xp+=c:grant("Finish")
		assert((xp>=career.MASTERY_STEP)==(round==2))
	end
end)

check("Support can unlock Moss with three assists and a finish",function()
	local c=career.Contribution.new()
	for id=1,3 do
		assert(c:grant("Assist",id,10)==15)
	end
	assert(c.earned<career.MASTERY_STEP)
	assert(c:grant("Finish")==20 and c.earned>=career.MASTERY_STEP)
end)

check("First camo records elapsed seconds and first action only on unlock",function()
	local now,events=10,{}
	local services={
		GetService=function(self) return self end,
		WaitForChild=function(self) return self end,
		IsStudio=function() return true end,
		GenerateGUID=function() return "test" end,
	}
	local modules={career=career,combat=combat}
	local env={
		game=services, time=function() return now end,
		require=function() return {import=function(_,_,_,name) return modules[name] end} end,
		Enum={AnalyticsCustomFieldKeys={CustomField01={Name="version"},CustomField02={Name="entry"},CustomField03={Name="detail"}}},
		print=function(_,name,detail,value)
			if name=="FirstCamo" then table.insert(events,{detail,value}) end
		end,
	}
	local server=game.ServerScriptService.TS
	modules.analytics=luau.load(server.analytics.Source,{environment=env})()
	local Profile=luau.load(server.profiles.Source,{environment=env})().Profile
	local player={UserId=1,SetAttribute=function(self,k,v) self[k]=v end}
	local profile=Profile.new(player)
	profile:load()
	now=15
	profile.session:once("ControlReady")
	profile:award(1,"Capture",1)
	assert(#events==0 and player.XP==40)
	now=95
	profile:award(1,"Finish")
	assert(#events==1 and events[1][1]=="Capture" and events[1][2]==80)
	local returning=Profile.new(player,{GetAsync=function() return {XP=60} end})
	returning:load()
	returning:award(2,"Capture",1)
	assert(#events==1 and player.XP==100)
end)

check("Optional stock carryover guarantees one FPV and resets at round start",function()
	local bag=combat.Loadout.new()
	for _,stock in {0,1,2,3} do
		bag:reset(0,stock)
		assert(bag.drones==math.clamp(stock,1,2))
	end
	bag:reset(0,0)
	assert(bag:launch(2) and not bag:launch(4))
	bag:reset(0)
	assert(bag.drones==2)
end)

local armor=load(shared.armor)
check("Each track stops the tank for exactly six seconds and a repeat resets the deadline",function()
	assert(armor.TRACK_REPAIR_DURATION==6)
	for _,zone in {"LeftTrack","RightTrack"} do
		local a=armor.Armor.new()
		a:strike(zone,3)
		assert(a:immobilized(8.999) and not a:immobilized(9))
		a:strike(zone,8)
		assert(a:immobilized(9) and a:immobilized(13.999) and not a:immobilized(14))
		assert(a.hp==armor.armorConfig.hp)
	end
end)
check("Tank front resists all FPV models, turret uses standard armor, rear is critical",function()
	for _,amount in armor.armorConfig.fpvDamage do
		local front,side,back=armor.Armor.new(),armor.Armor.new(),armor.Armor.new()
		front:strike("Front",0,amount)
		side:strike("Turret",0,amount)
		back:strike("Rear",0,amount)
		assert(front.hp>side.hp and side.hp==armor.armorConfig.hp-amount and back.hp==0)
	end
end)
check("A second track hit keeps both sides disabled until the new deadline",function()
	local a=armor.Armor.new()
	a:strike("LeftTrack",1)
	a:strike("RightTrack",4)
	assert(a.left and a.right and a:immobilized(9.999) and not a:immobilized(10))
	a:strike("RightTrack",11)
	assert(not a.left and a.right)
end)
check("Hull survives one FPV while each critical zone destroys a full tank",function()
	local a=armor.Armor.new()
	a:strike("Hull",0)
	assert(a.hp==80 and not a:immobilized(0))
	a:strike("Hull",1)
	assert(a.hp==0)
	for _,zone in {"Engine","Ammo","Roof","Rear"} do
		local tank=armor.Armor.new()
		tank:strike(zone,0)
		assert(tank.hp==0,zone)
	end
end)
check("Fleet choices are bounded and the Reaper maintains its orbit",function()
	local fleet=load(shared.fleet)
	for _,id in {-1,1.5,5,0/0,"1"} do assert(not fleet.validCraft(id)) end
	for i=0,4 do assert(fleet.validCraft(i)) end
	for i=0,50 do
		local path=fleet.orbit(i)
		near(path.pose.Position.Y,145,.001)
		near(path.pose.LookVector:Dot(path.velocity.Unit),1,.001)
	end
end)
print(("Lost Signal: %d checks passed"):format(passed))
