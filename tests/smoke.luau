-- Test the Luau and gate transforms embedded in the actual file shipped to Studio.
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
local flight, course = load(shared.flight), load(shared.course)
local yard = game.Workspace.Dock17
local gates = {}
for i=1,8 do gates[i]=yard.Gates[tostring(i)].Opening end
local start = gates[1].CFrame * CFrame.new(0,0,58)
local radius, dt = flight.RADIUS, flight.STEP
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

check("Place contains player, server, runtime, static map and eight unobstructed triggers",function()
	assert(game.StarterPlayer.StarterPlayerScripts.TS.main:IsA("LocalScript"))
	assert(game.ServerScriptService.TS.main:IsA("Script"))
	assert(game.ReplicatedStorage.rbxts_include.RuntimeLib:IsA("ModuleScript"))
	assert(not game.Workspace.StreamingEnabled)
	assert(#yard.Gates:GetChildren()==8)
	for _,g in gates do
		assert(g.Anchored and not g.CanQuery and not g.CanCollide and g.Transparency==1)
	end
	for _,item in game:GetDescendants() do
		if item:IsA("LuaSourceContainer") then assert(luau.compile(item.Source)) end
	end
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
	for _,case in {{0,-5,"water"},{431,15,"range"},{0,266,"range"}} do
		local drone=flight.Aircraft.new(CFrame.new(case[1],case[2],0))
		run(drone,input(0,0,0,1),1)
		assert(drone.failure==case[3])
	end
end)

check("Every oriented opening accepts only forward in-frame crossings",function()
	for i,g in gates do
		local function point(x,y,z) return g.CFrame:PointToWorldSpace(Vector3.new(x,y,z)) end
		near(course.crossing(g,point(1,0,12),point(-1,0,-36),radius),0.25,1e-4)
		assert(course.crossing(g,point(0,0,-1),point(0,0,1),radius)==nil)
		assert(course.crossing(g,point(12.6,0,1),point(12.6,0,-1),radius)==nil)
		assert(course.crossing(g,point(0,8.5,1),point(0,8.5,-1),radius)==nil)
		local path = gates[i%#gates+1].CFrame.Position-g.CFrame.Position
		assert(path:Dot(g.CFrame.LookVector)>0)
	end
end)

check("Ordered gates, flying finish, record and reset",function()
	local trial=course.TimeTrial.new(gates,radius)
	local function pass(index,t)
		local gate=gates[index]
		local direction=gate.CFrame.LookVector
		trial:advance(gate.CFrame.Position-direction,gate.CFrame.Position+direction,t,dt)
	end
	pass(2,0)
	assert(trial.started==nil)
	pass(1,1)
	pass(3,2)
	pass(1,3)
	assert(trial.next==1 and not trial.last)
	for i=2,8 do pass(i,2*i) end
	pass(1,21)
	near(trial.best,20,1e-5)
	for i=2,8 do pass(i,21+i*3) end
	pass(1,50)
	near(trial.best,20,1e-5)
	near(trial.last,29,1e-5)
	assert(trial.next==1)
	trial:reset()
	assert(trial.next==0 and not trial.started and not trial.last)
	near(trial.best,20,1e-5)
end)

check("Six seconds forward at 30, 60 and 120 FPS targets gate 3",function()
	local reference
	for _,fps in {30,60,120} do
		local drone=flight.Aircraft.new(start)
		local trial=course.TimeTrial.new(gates,radius)
		local time,accumulator=0,0
		for _=1,6*fps do
			accumulator+=1/fps
			while accumulator>=dt do
				local from=drone.position
				drone:step(input(1),empty)
				trial:advance(from,drone.position,time,dt)
				time+=dt
				accumulator-=dt
			end
		end
		assert(trial.next==2 and trial.started>0 and not drone.failure)
		near(drone.position.Y,start.Position.Y,0.1)
		if reference then assert((drone.position-reference).Magnitude<0.01) end
		reference=drone.position
	end
end)

print(("Lost Signal: %d checks passed"):format(passed))
