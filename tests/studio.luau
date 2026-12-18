-- Optional integration check. Run from Studio's RunScript CLI against the local place.
local yard = workspace:FindFirstChild("Dock17")
assert(yard, "Dock 17 missing")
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
	pilot:step(input,cast)
	assert(not pilot.failure, "Test pilot crashed going to gate "..(lap.next + 1))
	lap:advance(pos, pilot.position, (i-1)*flight.STEP, flight.STEP)
	if lap.last then break end
end
assert(lap.best and lap.best>0 and lap.next==1,"Test pilot missed gate "..(lap.next+1))
print("PASS: full timed lap with Studio spherecasts",lap.best)
print("LOST_SIGNAL_STUDIO_OK")
