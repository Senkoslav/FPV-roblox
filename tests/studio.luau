-- Optional integration check. Run from Studio's RunScript CLI against the local place.
local yard = workspace:FindFirstChild("Dock17")
assert(yard, "Dock 17 missing")
require(game.ServerScriptService.TS.environment).harbour()
-- Terrain contacts are meshed asynchronously. Give Studio up to two seconds to expose the water.
local water
for _=1,20 do
	task.wait(0.1)
	water=workspace:Raycast(Vector3.new(356,30,0), Vector3.new(0,-50,0))
	if water and water.Material==Enum.Material.Water then break end
end
assert(water and water.Material==Enum.Material.Water and math.abs(water.Position.Y+4)<0.5,
	water and tostring(water.Position).." "..tostring(water.Material) or "No water hit")
assert(workspace.Terrain:FindFirstChildOfClass("Clouds") and workspace.GlobalWind.Magnitude>0)
local plumes,lights,stencils=0,0,0
for _,item in yard:GetDescendants() do
	if item:IsA("ParticleEmitter") and item.WindAffectsDrag then plumes+=1 end
	if item:IsA("SurfaceLight") and item.Name=="Sodium" and item.Enabled then lights+=1 end
	if item:IsA("SurfaceGui") and item.Paint.Text~="" then stencils+=1 end
end
assert(plumes==3 and lights>=10 and stencils>=20)
assert(game.Lighting:FindFirstChildOfClass("Sky") and game.Lighting:FindFirstChildOfClass("Atmosphere"))
print("PASS: sea, clouds, steam, work lights, markings",water.Position.Y,plumes,lights,stencils)
local flight = require(game.ReplicatedStorage.Shared.flight)
local race = require(game.ReplicatedStorage.Shared.course)
local filter = RaycastParams.new()
filter.FilterType = Enum.RaycastFilterType.Include
filter.FilterDescendantsInstances = {yard}
filter.RespectCanCollide = true
local function cast(p, delta)
	return workspace:Spherecast(p, flight.RADIUS, delta, filter)
end
local gates = {}
for i=1,8 do
	gates[i] = yard.Gates[tostring(i)].Opening
end
local start = gates[1].CFrame * CFrame.new(0,0,58)
local drone = flight.Aircraft.new(start)
local trial = race.TimeTrial.new(gates, flight.RADIUS)
for i = 1,720 do
	local before = drone.position
	drone:step({pitch=1,roll=0,yaw=0,lift=0},cast)
	assert(not drone.failure, "Crash on start straight")
	trial:advance(before, drone.position, (i-1)*flight.STEP, flight.STEP)
end
assert(trial.next == 2, "Expected to be aiming at gate 3")
print("PASS: Angle start straight",drone.position)
for i,gate in gates do
	local target = gates[i%#gates+1]
	local delta = target.Position - gate.Position
	local hit = cast(gate.Position,delta)
	assert(not hit, ("Blocked segment %d at %s"):format(i,hit and hit.Instance:GetFullName() or ""))
	assert(delta:Dot(gate.CFrame.LookVector)>0 and delta:Dot(target.CFrame.LookVector)>0)
end
print("PASS: all eight centre lines clear")
local down = cast(start.Position, Vector3.new(0,-14,0))
assert(down and down.Instance.Name == "Tarmac", "No ground contact")
local post = cast(gates[1].Position, Vector3.new(16,0,0))
assert(post and post.Instance.Name == "Post", "No gate frame collision")
print("PASS: physical contact with ground and gate")
-- Fly an entire lap via stick inputs. The pilot has no access to the aircraft's setters.
local pilot = flight.Aircraft.new(start)
local lap = race.TimeTrial.new(gates, flight.RADIUS)
for i = 1,120*100 do
	local pos = pilot.position
	local gate = gates[lap.next + 1]
	local aim = gate.Position + gate.CFrame.LookVector * 4
	local vec = aim - pos
	local flat = Vector3.new(vec.X, 0, vec.Z)
	local speed = math.clamp(flat.Magnitude * 0.62, 8, 24)
	local demand = (flat.Unit * speed - pilot.velocity) * 1.7
	local input = {
		pitch = math.clamp(-demand.Z/20,-1,1),
		roll = math.clamp(demand.X/20,-1,1),
		yaw = 0,
		lift = math.clamp(vec.Y/16,-1,1)
	}
	local ground=workspace:Raycast(pos,Vector3.new(0,-4,0),filter)
	local gap=ground and ground.Normal.Y>0.85 and ground.Distance-flight.RADIUS or math.huge
	pilot:step(input,cast,gap)
	assert(not pilot.failure, "Test pilot crashed going to gate "..(lap.next + 1))
	lap:advance(pos, pilot.position, (i-1)*flight.STEP, flight.STEP)
	if lap.last then break end
end
assert(lap.best and lap.best>0 and lap.next==1,"Test pilot missed gate "..(lap.next+1))
print("PASS: full timed lap with Studio spherecasts",lap.best)
-- Run the real mixer into a meter, without sending any test audio to the speakers.
local sound = require(game.StarterPlayer.StarterPlayerScripts.TS.motors).MotorAudio.new(false)
local meter = Instance.new("AudioAnalyzer",game.SoundService)
local wire = Instance.new("Wire",meter)
wire.SourceInstance=sound.bus
wire.TargetInstance=meter
local folder = game.SoundService.LS05
local function listen(speed,ticks)
	local peak=0
	for i=1,ticks do
		sound:update({speed,speed,speed,speed},0,false,false,0.05)
		task.wait(0.05)
		peak=math.max(peak,meter.RmsLevel)
	end
	return peak
end
local peak = listen(0.51,20)
local idlePitch=folder.Motor1.PlaybackSpeed
assert(peak>0.00005, "Silent motor mix")
for i=1,60 do if folder.Motor1.IsReady then break end task.wait(.1) end
local loaded=folder.Motor1.IsReady
local climb=listen(0.92,16)
assert(folder.Motor1.PlaybackSpeed>idlePitch and climb>0.00005)
sound:update({0.7,0.5,0.3,0.4},20,false,false,0.3)
assert(folder.Motor1.PlaybackSpeed>folder.Motor3.PlaybackSpeed and folder.Slipstream.Volume>0.1)
sound:update({0.5,0.5,0.5,0.5},0,false,true,0.02)
assert(sound.bus.Volume==0)
sound:cycle()
sound:cycle()
listen(0.8,4)
assert(sound.bus.Volume==0)
sound:cycle()
listen(0.6,4)
listen(0,14)
assert(sound.bus.Volume==0)
print("PASS: audio meter, pitch, wind, pause, mute, shutdown. Recording loaded",loaded,"RMS",peak,climb)
meter:Destroy()
sound:destroy()
print("LOST_SIGNAL_STUDIO_OK")
