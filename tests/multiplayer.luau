-- This fixture exists only in the throw-away Studio CLI copy. It never ships with the place.
local test=game:GetService("StudioTestService")
local client=Instance.new("LocalScript")
client.Name="TwoPlayerPilot"
client.Source=[[
local events=game.ReplicatedStorage:WaitForChild("Combat")
local scriptEvent=game.ReplicatedStorage:WaitForChild("TestDriver")
game.ReplicatedStorage:WaitForChild("Telemetry").OnClientEvent:Connect(function() end)
scriptEvent.OnClientEvent:Connect(function(kind,...)
	if kind=="leave" then
		local session=game:GetService("StudioTestService")
		if session:CanLeaveTest() then session:LeaveTest() end
		return
	end
	if kind=="observe" then
		local player=game.Players:GetPlayerByUserId(...)
		game.Players.LocalPlayer.PlayerScripts.TS.main.Enabled=true
		local reported=false
		game:GetService("RunService").Heartbeat:Connect(function()
			if reported or not player.Character then return end
			local gun=player.Character:FindFirstChildOfClass("Tool")
			local clip=gun and gun:FindFirstChild("Clip")
			local weld=clip and clip:FindFirstChild("Motion")
			if weld and weld.C1.Position.Magnitude>.55 then
				reported=true
				scriptEvent:FireServer("magazine")
			end
		end)
		return
	end
	events:FireServer(kind,...)
end)
events.OnClientEvent:Connect(function(kind,uid)
	if kind~="launch" or uid==game.Players.LocalPlayer.UserId then return end
	task.wait(1.05)
	local p=game.Players:GetPlayerByUserId(uid)
	local c=p and p.Character
	local drone=workspace:FindFirstChild("LS-05")
	if drone and drone:FindFirstChild("Rotors",true) and c and c:FindFirstChild("Controller",true) and c:FindFirstChild("FPV visor",true) then
		scriptEvent:FireServer("observed")
	end
end)
scriptEvent:FireServer("ready")
]]
local clients=game.StarterPlayer.StarterPlayerScripts
clients.TS.main.Enabled=false
client.Parent=clients
local scriptServer=Instance.new("Script")
scriptServer.Name="VerifyCombat"
scriptServer.Source=[[
local players=game.Players
local service=game:GetService("StudioTestService")
local driver=Instance.new("RemoteEvent")
driver.Name="TestDriver"
local ready={}
local observed={}
local magazine={}
driver.OnServerEvent:Connect(function(p,kind)
	if kind=="observed" then observed[p]=true elseif kind=="magazine" then magazine[p]=true else ready[p]=true end
end)
driver.Parent=game.ReplicatedStorage
local function run()
	local t=time()
	task.delay(18,function() if #players:GetPlayers()==1 then service:AddPlayers(1) end end)
	repeat task.wait(.1) until (#players:GetPlayers()==2 and (function()
		for _,p in players:GetPlayers() do if not ready[p] or p:GetAttribute("Stock")~=2 then return false end end
		return true
	end)()) or time()-t>38
	local a,b=table.unpack(players:GetPlayers())
	assert(a and b and ready[a] and ready[b],"Clients "..#players:GetPlayers().." ready "..tostring(ready[a]).." "..tostring(ready[b]))
	driver:FireClient(b,"observe",a.UserId)
	task.wait(3.1)
	local function root(p) return p.Character.HumanoidRootPart end
	assert(workspace:GetAttribute("Duel") and root(a).Position.Z*root(b).Position.Z<0,"Spawn positions "..tostring(root(a).Position).." "..tostring(root(b).Position))
	assert(a.Team and b.Team and a.Team~=b.Team and workspace:GetAttribute("Phase")=="live","Team assignment")
	assert(#workspace.Arena.Range:GetChildren()==0,"Solo target in multiplayer")
	local function warp(p,x,y,z)
		p.Character:PivotTo(CFrame.new(x,y,z))
	end
	warp(a,-94,3,123)
	warp(b,-94,3,95)
	task.wait(.6)
	driver:FireClient(a,"launch",Vector3.new(0,0,-1))
	task.wait(1.4)
	local drone=workspace:FindFirstChild("FPV_"..a.UserId)
	assert(drone and a:GetAttribute("Stock")==1 and root(a).Anchored,"Launch missing")
	local id=drone:GetAttribute("FlightId") or 1
	for _=1,130 do
		if not drone.Parent then break end
		driver:FireClient(a,"input",id,Vector3.new(1,0,0),-0.035)
		task.wait(.03)
	end
	task.wait(.3)
	assert(not drone.Parent and not root(a).Anchored,"Flight did not end "..tostring(drone.Position))
	assert(a:GetAttribute("Kills")==1 and a:GetAttribute("Points")==1,"Direct hit failed "..tostring(drone.Position).." hp "..tostring(b.Character.Humanoid.Health))
	assert(observed[b],"Observer did not receive pilot gear")
	assert(not a.Character:FindFirstChild("Controller",true),"Controller still equipped")
	driver:FireClient(a,"upgrade","Armor")
	task.wait(.3)
	assert(a:GetAttribute("Armor")==1 and a:GetAttribute("Points")==0,"Upgrade failed")
	warp(a,34,3,12)
	task.wait(.4)
	driver:FireClient(a,"launch",Vector3.new(0,0,-1))
	task.wait(1.3)
	local roof=workspace:FindFirstChild("FPV_"..a.UserId)
	assert(roof and roof.Position.Y>20 and a:GetAttribute("Stock")==0,"Roof launch missing")
	driver:FireClient(a,"cancel",roof:GetAttribute("FlightId") or 2)
	task.wait(.35)
	driver:FireClient(a,"launch",Vector3.new(0,0,-1))
	task.wait(.35)
	assert(not a:GetAttribute("Piloting") and a:GetAttribute("Stock")==0,"Extra launch")
	assert(b.Character and b.Character.Humanoid.Health>0,"No respawn")
	warp(a,-94,3,123)
	warp(b,-94,3,95)
	task.wait(2.4)
	-- A missing cosmetic part must never suppress a valid hit.
	local barrel=a.Character:FindFirstChild("Barrel",true)
	if barrel then barrel:Destroy() end
	for _=1,3 do
		driver:FireClient(a,"fire",root(b).Position)
		task.wait(.35)
	end
	assert(a.Character:FindFirstChild("Barrel",true) and a:GetAttribute("Kills")==2 and a:GetAttribute("Ammo")==9,"Pistol damage "..tostring(b.Character.Humanoid.Health))
	driver:FireClient(a,"reload")
	task.wait(.35)
	assert(a:GetAttribute("Reloading") and a:GetAttribute("Ammo")==9,"Reload too fast")
	task.wait(1.65)
	assert(magazine[b],"Observer did not see moving magazine")
	assert(not a:GetAttribute("Reloading") and a:GetAttribute("Ammo")==12,"Reload did not finish")
	driver:FireClient(a,"weapon",1)
	task.wait(.4)
	assert(a:GetAttribute("Weapon")==1 and a:GetAttribute("Ammo")==24,"SMG not unlocked")
	driver:FireClient(a,"weapon",3)
	task.wait(.3)
	assert(a:GetAttribute("Weapon")==1,"Locked rifle equipped")
	driver:FireClient(a,"take")
	task.wait(.3)
	assert(a:GetAttribute("Stock")==0,"Remote supply pickup")
	warp(a,-101,3,121)
	task.wait(.4)
	driver:FireClient(a,"take")
	task.wait(.4)
	local box=workspace.Arena.Supplies.Drop1.Cache
	assert(a:GetAttribute("Stock")==2 and box.Transparency==1 and box:GetAttribute("ReadyAt"),"Supply did not dispense")
	warp(a,25,3,25)
	driver:FireClient(a,"stance","Crouch")
	task.wait(.85)
	assert(a:GetAttribute("Stance")=="Crouch" and a.Character.Humanoid.WalkSpeed<12,"Crouch")
	driver:FireClient(a,"stance","Prone")
	task.wait(.8)
	assert(a.Character.Humanoid.WalkSpeed<6 and a.Character.Head.Position.Y<3,"Prone height "..tostring(a.Character.Head.Position))
	driver:FireClient(a,"stance","Stand")
	task.wait(4.5)
	assert(workspace:GetAttribute("BOwner")~=0 and a:GetAttribute("Captures")==1,"Capture at "..tostring(root(a).Position))
	warp(b,30,3,25)
	task.wait(1.3)
	assert(workspace:GetAttribute("BConflict"),"Missing contested flag")
	local total=workspace:GetAttribute("Azure")+workspace:GetAttribute("Ember")
	task.wait(1.2)
	assert(workspace:GetAttribute("Azure")+workspace:GetAttribute("Ember")==total,"Scoring contested objective")
	warp(b,-94,3,123)
	task.wait(7.5)
	assert(box.Transparency==0 and box.CanCollide and not box:GetAttribute("ReadyAt"),"Supply did not respawn")
	local match=require(game.ServerScriptService.TS.objectives).match
	driver:FireClient(a,"launch",Vector3.new(0,0,-1))
	task.wait(1)
	assert(a:GetAttribute("Piloting"),"No pilot at end")
	match.remaining=.1
	task.wait(.5)
	assert(workspace:GetAttribute("Phase")=="result" and not a:GetAttribute("Piloting") and root(a).Anchored,"End round")
	match.remaining=.1
	task.wait(.6)
	assert(workspace:GetAttribute("Phase")=="live" and not root(a).Anchored and a:GetAttribute("Stock")==2 and a:GetAttribute("Captures")==0 and a:GetAttribute("Kills")==2 and workspace:GetAttribute("BOwner")==0,"Round reset")
	-- A late joiner shares one side, then leaves with a live aircraft.
	service:AddPlayers(1)
	local c
	local start=time()
	repeat
		task.wait(.2)
		for _,p in players:GetPlayers() do
			if p~=a and p~=b and ready[p] and p:GetAttribute("Stock")==2 then c=p end
		end
	until c or time()-start>23
	assert(c,"Third player did not join")
	task.wait(1.5)
	local mate,enemy=a,b
	if c.Team==b.Team then mate,enemy=b,a end
	assert(c.Team==mate.Team and c.Team~=enemy.Team,"Late join")
	warp(mate,-94,3,123)
	warp(c,-99,3,121)
	warp(enemy,-94,3,95)
	task.wait(2.6)
	local friendHP=mate.Character.Humanoid.Health
	driver:FireClient(c,"fire",root(mate).Position)
	local sent=time()
	repeat task.wait(.1) until c:GetAttribute("Ammo")~=12 or time()-sent>2
	assert(c:GetAttribute("Ammo")==11,"Missing friendly shot, ammo "..tostring(c:GetAttribute("Ammo")).." gun "..tostring(c.Character:FindFirstChildOfClass("Tool")).." position "..tostring(root(c).Position).." phase "..tostring(workspace:GetAttribute("Phase")))
	assert(mate.Character.Humanoid.Health>=friendHP,"Friendly damage "..friendHP.." -> "..mate.Character.Humanoid.Health.." teams "..tostring(c.Team).." "..tostring(mate.Team))
	-- Wait for server-side ammo changes on slow clients. Never resend a shot.
	task.wait(.35)
	local function fireAtEnemy(shooter)
		local before=shooter:GetAttribute("Ammo")
		driver:FireClient(shooter,"fire",root(enemy).Position)
		local started=time()
		repeat task.wait(.05) until shooter:GetAttribute("Ammo")~=before or time()-started>3
		assert(shooter:GetAttribute("Ammo")==before-1,"Server did not consume round for "..shooter.Name)
	end
	fireAtEnemy(c)
	assert(enemy.Character.Humanoid.Health<enemy.Character.Humanoid.MaxHealth,"Missing contribution "..tostring(c:GetAttribute("Ammo")).." from "..tostring(root(c).Position).." to "..tostring(root(enemy).Position))
	for _=1,3 do
		if enemy.Character.Humanoid.Health<=0 then break end
		fireAtEnemy(mate)
		task.wait(.34)
	end
	assert(c:GetAttribute("Assists")==1 and c:GetAttribute("Score")==10,"Assist credit")
	driver:FireClient(c,"launch",Vector3.new(0,0,-1))
	task.wait(1.3)
	local key="FPV_"..c.UserId
	assert(workspace:FindFirstChild(key),"No departing pilot")
	driver:FireClient(c,"leave")
	local left=time()
	repeat task.wait(.1) until not c.Parent or time()-left>6
	assert(not c.Parent and not workspace:FindFirstChild(key) and workspace:GetAttribute("Phase")=="live","Departing pilot cleanup")
	return "OK"
end
local ok,result=pcall(run)
service:EndTest(tostring(result))
]]
scriptServer.Parent=game.ServerScriptService
local res=test:ExecuteMultiplayerTestAsync(2,{})
print("Squad result",tostring(res))
assert(res=="OK","Squad test did not pass")
print("PASS: three clients, friendly fire, assist, disconnect, deployment, direct hit, return, upgrade, roof, inventory, respawn, pistol, observer gear and reload, unlocks, pickup, resupply timer, teams, posture, capture, contest, round reset")
print("LOST_SIGNAL_STUDIO_OK")
