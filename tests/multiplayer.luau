-- This fixture exists only in the throw-away Studio CLI copy. It never ships with the place.
local test=game:GetService("StudioTestService")
local client=Instance.new("LocalScript")
client.Name="TwoPlayerPilot"
client.Source=[[
local events=game.ReplicatedStorage:WaitForChild("Combat")
local scriptEvent=game.ReplicatedStorage:WaitForChild("TestDriver")
scriptEvent.OnClientEvent:Connect(function(...) events:FireServer(...) end)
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
driver.OnServerEvent:Connect(function(p) ready[p]=true end)
driver.Parent=game.ReplicatedStorage
local function run()
	local t=time()
	repeat task.wait(.1) until (#players:GetPlayers()==2 and (function()
		for _,p in players:GetPlayers() do if not ready[p] or p:GetAttribute("Stock")~=2 then return false end end
		return true
	end)()) or time()-t>38
	local a,b=table.unpack(players:GetPlayers())
	assert(a and b and ready[a] and ready[b],"Waiting for clients")
	task.wait(2.6)
	local function root(p) return p.Character.HumanoidRootPart end
	assert(math.abs(root(a).Position.X)>70 and math.abs(root(b).Position.X)>70,"Spawn positions "..tostring(root(a).Position).." "..tostring(root(b).Position))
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
	driver:FireClient(a,"upgrade","Armor")
	task.wait(.3)
	assert(a:GetAttribute("Armor")==1 and a:GetAttribute("Points")==0,"Upgrade failed")
	warp(a,34,3,12)
	task.wait(.4)
	driver:FireClient(a,"launch",Vector3.new(0,0,-1))
	task.wait(1.3)
	local roof=workspace:FindFirstChild("FPV_"..a.UserId)
	assert(roof and roof.Position.Y>55 and a:GetAttribute("Stock")==0,"Roof launch missing")
	driver:FireClient(a,"cancel",roof:GetAttribute("FlightId") or 2)
	task.wait(.35)
	driver:FireClient(a,"launch",Vector3.new(0,0,-1))
	task.wait(.35)
	assert(not a:GetAttribute("Piloting") and a:GetAttribute("Stock")==0,"Extra launch")
	assert(b.Character and b.Character.Humanoid.Health>0,"No respawn")
	warp(a,-94,3,123)
	warp(b,-94,3,95)
	task.wait(2.4)
	for _=1,3 do
		driver:FireClient(a,"fire",root(b).Position)
		task.wait(.35)
	end
	assert(a:GetAttribute("Kills")==2 and a:GetAttribute("Ammo")==9,"Pistol damage "..tostring(b.Character.Humanoid.Health))
	return "OK"
end
local ok,result=pcall(run)
service:EndTest(tostring(result))
]]
scriptServer.Parent=game.ServerScriptService
local res=test:ExecuteMultiplayerTestAsync(2,{})
print("Two-player result",tostring(res))
assert(res=="OK","Two-player test did not pass")
print("PASS: two clients, deployment, direct hit, return, upgrade, roof, inventory, respawn, pistol")
print("LOST_SIGNAL_STUDIO_OK")
