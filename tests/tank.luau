-- Run in a local Studio server. The temporary model is removed even on failure.
local Tank=require(game.ServerScriptService.TS.tanks).Tank
local tank=Tank.new(1,false)
local ok,result=pcall(function()
	tank.pose=CFrame.new(0,1.6,150)
	local drive={pitch=1,roll=0,yaw=0}
	tank:move(drive,.04)
	local filter=RaycastParams.new()
	filter.FilterType=Enum.RaycastFilterType.Include
	filter.FilterDescendantsInstances={tank.model}
	for _,case in {
		{"LeftTrack",-10,-.6,0,15,0,0},{"RightTrack",10,-.6,0,-15,0,0},
		{"Rear",0,0,12,0,0,-14},{"Engine",0,10,4,0,-14,0},
		{"Roof",0,10,0,0,-14,0},{"Ammo",0,2.65,10,0,0,-14},
		{"Front",0,0,-12,0,0,14},{"Hull",-10,.74,0,15,0,0},
		{"Turret",-10,2.1,0,15,0,0},
	} do
		local zone,x,y,z,dx,dy,dz=table.unpack(case)
		local ray=workspace:Spherecast(tank.pose:PointToWorldSpace(Vector3.new(x,y,z)),.82,Vector3.new(dx,dy,dz),filter)
		assert(ray and ray.Instance:GetAttribute("HitZone")==zone,zone.." hit "..tostring(ray and ray.Instance))
	end
	local track=tank.model.track_left
	local function now() return workspace:GetServerTimeNow() end
	tank:hit(track)
	local first=tank.armor.repairAt
	local p=tank.pose.Position
	local before=tank.sight
	tank:aim(1,.24,.1)
	tank:move({pitch=1,roll=1,yaw=0},.1)
	assert(tank.sight.LookVector.Y>before.LookVector.Y and tank.sight.LookVector.X<before.LookVector.X)
	assert(tank.pose.Position==p and tank:fire() and not tank:fire())
	task.wait(1.2)
	tank:hit(track)
	local finish=tank.armor.repairAt
	assert(finish-first>=1.15 and tank.armor.hp==200)
	while now()<finish-.05 do
		drive.pitch=-drive.pitch
		assert(tank:move(drive,.04).Magnitude==0 and tank.pose.Position==p)
		task.wait(.06)
	end
	task.wait(.1)
	assert(tank:move(drive,.04).Magnitude>0)
	return "PASS: tank zones, repeated track hit, immobilization and recovery"
end)
tank.model:Destroy()
assert(ok,result)
return result
