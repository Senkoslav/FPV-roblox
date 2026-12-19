-- Run against an isolated copy of the compiled place, with actual Studio terrain and audio.
local yard = workspace.Front
local env = require(game.ServerScriptService.TS.environment)
local geometry = require(game.ServerScriptService.TS.geometry)
local terrain = RaycastParams.new()
terrain.FilterType = Enum.RaycastFilterType.Include
terrain.FilterDescendantsInstances = {workspace.Terrain}
local function floorAt(z, expected)
	for _=1,25 do
		task.wait(.08)
		local hit=workspace:Raycast(Vector3.new(-94,30,z),Vector3.new(0,-60,0),terrain)
		if hit and hit.Material==expected then return hit.Position.Y end
	end
	error("Unexpected terrain at "..z.." expected "..tostring(expected))
end
local function checkAccess(winter)
	local filter=RaycastParams.new()
	filter.FilterType=Enum.RaycastFilterType.Include
	filter.FilterDescendantsInstances={yard,workspace.Arena,workspace.Terrain}
	filter.RespectCanCollide=true
	local function groundAt(p,height,name)
		local hit=workspace:Raycast(p,Vector3.new(0,-12,0),filter)
		assert(hit and math.abs(hit.Position.Y-height)<.66,name.." at "..tostring(p).." obstructed or uneven: "..tostring(hit and hit.Instance))
	end
	-- Duel spawns, then the three recorder sites.
	for _,xz in {{34,55},{13,53},{51,54},{34,-48},{54,-49},{12,-48},{-85,45},{-5,4},{108,-53}} do
		local at=Vector3.new(xz[1],6,xz[2])
		groundAt(at,0,"Round location")
		for _,part in workspace:GetPartBoundsInBox(CFrame.new(at-Vector3.yAxis*3),Vector3.new(4,5,4)) do
			assert(not part.CanCollide,"Blocked round location "..tostring(at).." by "..part.Name)
		end
	end
	local stairs,drops,caps=0,0,0
	for _,step in yard.Trenches:GetChildren() do
		if step.Name=="Step" then
			groundAt(step.Position+Vector3.yAxis*6,step.Position.Y+.6,"Stair")
			stairs+=1
		end
	end
	for _,drop in workspace.Arena.Supplies:GetChildren() do
		local p=drop.Cache.Position
		for _,d in {Vector3.zAxis,-Vector3.zAxis,Vector3.xAxis,-Vector3.xAxis} do
			groundAt(p+Vector3.yAxis*4+d*3.6,0,drop.Name)
		end
		drops+=1
	end
	for _,v in {{34,5,82},{-193,138,53},{157,-189,47},{-169,-138,48}} do
		local p=Vector3.new(v[1],3,v[2])
		local cf=geometry.launchAt(yard,CFrame.new(p),Vector3.zAxis)
		assert(cf.Y>17 and not geometry.clearPath(cf.Position,p,{}),"Unsafe launch at "..tostring(p))
		for _,side in {-1,1} do
			groundAt(p+Vector3.zAxis*v[3]*.5*side,0,"Door")
		end
	end
	for _,item in yard:GetDescendants() do
		if item.Name=="Roof snow" then
			assert(item.Transparency==(winter and 0 or 1) and not item.CanQuery and not item.CanCollide)
			caps+=1
		elseif item.Name=="Roof" then
			assert(item.Material~=Enum.Material.Snow and item.CanCollide)
		end
	end
	assert(stairs==64 and drops==6 and caps==14)
	return {stairs,drops,caps}
end
env.landscape(yard)
require(game.ServerScriptService.TS.arena).buildArena(function() return false end)
assert(workspace.Terrain.Decoration and workspace.Terrain.GrassLength<.3)
local leaves=yard.Windbreaks:FindFirstChild("CrownLeaves")
assert(leaves and leaves.Transparency==0)
assert(math.abs(floorAt(123,Enum.Material.Grass))<.5,"Summer ground too high")
checkAccess(false)
local floor=floorAt(68,Enum.Material.Ground)
assert(math.abs(floor+8)<1,"Trench floor "..floor)
assert(workspace.Terrain:FindFirstChildOfClass("Clouds") and workspace.GlobalWind.Magnitude>0)
assert(game.Lighting:FindFirstChildOfClass("Atmosphere") and game.Lighting:FindFirstChildOfClass("Sky"))
local forward=Vector3.new(0,0,-1)
local roof=geometry.launchAt(yard,CFrame.new(34,3,12),forward)
local field=geometry.launchAt(yard,CFrame.new(-94,3,123),forward)
assert(roof.Position.Y>20 and math.abs(field.Position.Y-5.8)<.1,"Unsafe launch position")
assert(not geometry.clearPath(roof.Position,Vector3.new(34,3,12),{}),"Roof should stop splash damage")
env.season(true)
assert(math.abs(floorAt(123,Enum.Material.Snow))<.5 and workspace:GetAttribute("Winter"))
assert(math.abs(floorAt(68,Enum.Material.Ground)-floor)<.5)
checkAccess(true)
assert(leaves.Transparency==1)
local indoors=workspace:Raycast(Vector3.new(34,8,12),Vector3.new(0,-14,0),terrain)
assert(indoors and indoors.Material==Enum.Material.Ground and math.abs(indoors.Position.Y)<.5,"Shelter floor")
local eyes=require(game.ReplicatedStorage.Shared.stance).eyes
local mock=Instance.new("Model",workspace)
local root=Instance.new("Part",mock)
local head=Instance.new("Part",mock)
root.Position=Vector3.new(15,4,44.9)
head.Position=Vector3.new(15,4,47.1)
assert(eyes(root,head,mock).Z<45.5,"Eye camera passed through shelter wall")
mock:Destroy()
print("PASS: terrain, seasons, trenches, sky, safe launch and roof obstruction",floor,roof.Position.Y)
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
for i=1,80 do if folder.BatteryAlert.IsReady then break end task.wait(.05) end
assert(folder.BatteryAlert.IsReady,"Battery cue unavailable")
sound:warnBattery(20)
assert(not folder.BatteryAlert.IsPlaying)
sound:warnBattery(7)
task.wait(.045)
assert(folder.BatteryAlert.IsPlaying,"No low battery alert")
print("PASS: battery alert threshold")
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
local client=game.StarterPlayer.StarterPlayerScripts.TS
local audio=require(client.weaponAudio).WeaponAudio.new(false)
local analyzer=Instance.new("AudioAnalyzer",game.SoundService)
local link=Instance.new("Wire",analyzer)
link.SourceInstance=audio.bus
link.TargetInstance=analyzer
local samples=game.SoundService.WeaponAudio
local function measure(index,position)
	local a=samples:FindFirstChild("Cue"..index)
	assert(a,"Missing sound "..index)
	for _=1,80 do if a.IsReady then break end task.wait(.05) end
	assert(a.IsReady and a.TimeLength>=a.PlaybackRegion.Max,"Not ready "..a.Asset)
	audio:play(index,position)
	local peak=0
	for i=1,27 do
		task.wait(.012)
		peak=math.max(peak,analyzer.PeakLevel)
	end
	assert(peak>.0001,"Silent sample "..index)
	print("PASS: weapon sample",index,a.Asset,peak)
end
for index=0,10 do measure(index) end
measure(2,workspace.CurrentCamera.CFrame.Position+Vector3.new(10,0,-12))
local remote=require(client.airframe).Airframe.new()
local pose=workspace.CurrentCamera.CFrame*CFrame.new(0,0,-12)
remote:show(pose,.016,{.55,.55,.55,.55})
local deck=workspace["LS-05"].Deck
local rpm=deck.Rotors.AudioPlayer.PlaybackSpeed
remote:show(pose,.016,{.85,.85,.85,.85})
assert(deck.Rotors.AudioPlayer.PlaybackSpeed>rpm)
task.wait(1.3)
assert(analyzer.RmsLevel>.00001,"No position-dependent rotor sound")
remote:destroy()
print("PASS: remote FPV audio and pitch")
audio:volume(0)
assert(audio.bus.Volume==0)
audio:destroy()
analyzer:Destroy()
assert(not workspace.Terrain:FindFirstChild("WeaponSource"))
local motion=require(client.handling)
local camera=workspace.CurrentCamera
camera.CFrame=CFrame.new(-94,5,123)*CFrame.Angles(.1,.68,0)
local view=require(client.firstPerson).FirstPerson.new()
for index=0,3 do
	local function show(t)
		view:show(camera,index,false,motion.handling(t,true),0,0,1,true)
		local gun=camera.FirstPerson
		assert(gun:FindFirstChild("Patina"),"Missing mastery camo")
		assert(gun["Left sleeve"].Size.Z<4 and gun.Sleeve.Size.Z<4,"Sleeve outside viewmodel")
		local origin=gun.Receiver.CFrame
		return origin:PointToObjectSpace(gun.Magazine.Position),origin:PointToObjectSpace(gun.Bolt.Position)
	end
	local home,rest=show(0)
	local out=show(.38)
	local seated,pulled=show(.808)
	local done,closed=show(1)
	assert(out.Y<home.Y-1 and (home-seated).Magnitude<.02 and (home-done).Magnitude<.02,"Magazine path")
	assert(pulled.Z>rest.Z+.12 and (rest-closed).Magnitude<.02,"Bolt path")
end
view:hide()
print("PASS: positional audio, mute, magazine and slide on all four weapons")
print("LOST_SIGNAL_STUDIO_OK")
