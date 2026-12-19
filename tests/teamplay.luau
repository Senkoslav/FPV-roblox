-- Isolated Studio copy only. Exercise the compiled server modules with stand-ins,
-- never spawn network clients or write to a live DataStore.
assert(game:GetService("RunService"):IsStudio() and game.PlaceId==0)
local scripts=game.ServerScriptService.TS
local rules=require(scripts.objectives)
local match=rules.match
local beacon=require(scripts.beacon).Beacon.new()
local profile=require(scripts.profiles).Profile
local users,units={},{}
for i=1,4 do
	local p={Team=if i%2==1 then game.Teams.Azure else game.Teams.Ember,UserId=i}
	function p:SetAttribute(k,v) self[k]=v end
	function p:GetAttribute(k) return self[k] end
	rules.resetScore(p)
	local stats=profile.new(p)
	stats:load()
	table.insert(users,p)
	table.insert(units,{player=p,profile=stats,root=Instance.new("Part"),hum={Health=100},body=Instance.new("Model")})
end
local function advance(dt,count)
	return rules.advance(dt,table.move(users,1,count,1,{}),table.move(units,1,count,1,{}),function(p,idx)
		units[p.UserId].profile:award(match.round,"Capture",idx)
	end)
end
local attacker,enemy,helper=users[1],users[2],users[3]
attacker.Parent,enemy.Parent,helper.Parent=true,true,true
local hits={[attacker]=9,[enemy]=9,[helper]=2}
local eligible=rules.takeAssists(hits,attacker,10)
assert(#eligible==1 and eligible[1]==helper and helper.Assists==1 and helper.Score==10)
assert(#rules.takeAssists(hits,attacker,10)==0 and helper.Assists==1)
assert(#rules.takeAssists({[helper]=1.99},attacker,10)==0)
helper.Parent=nil
assert(#rules.takeAssists({[helper]=9},attacker,10)==0)
print("PASS: assist credited once, expired and disconnected helpers excluded")
assert(not advance(.1,1))
assert(not advance(1,2) and workspace:GetAttribute("StartsIn")==1)
assert(advance(1.1,2) and match.duel and workspace:GetAttribute("Goal")==75)
units[1].root.Position=Vector3.new(-110,3,68)
advance(5,2)
assert(match.sites[1].owner==0 and users[1].XP==0)
units[1].root.Position=Vector3.new(25,3,25)
advance(5,3)
assert(match.duel and users[1].Captures==1 and users[1].XP==40)
units[2].root.Position=units[1].root.Position
advance(.2,4)
local old=match.blue
advance(2,4)
assert(match.sites[2].contested and match.blue==old)
assert(advance(.1,1) and match.phase=="practice" and users[1].XP==40)
assert(advance(2.1,4) and not match.duel and match.goal==200)
local function exercise()
	match.remaining=149
	for i,u in units do
		u.root.Position=Vector3.new(i*10,3,111)
		u.pilot=nil
	end
	beacon:step(.1,units)
	local box=workspace.Recorder:GetPivot().Position
	local eye=box+Vector3.new(0,20,0)
	units[1].pilot={core={CFrame=CFrame.lookAt(eye,box,Vector3.xAxis)}}
	for _=1,21 do beacon:step(.1,units) end
	assert(users[1].Scan==100 and users[3].BeaconTarget==box and not users[2].BeaconTarget,"Team scan")
	units[3].root.Position=box+Vector3.yAxis
	beacon:step(.1,units)
	assert(beacon:carrying(users[3]),"Collect")
	beacon:step(.1,{units[1],units[2],units[4]})
	assert(not beacon:carrying(users[3]) and workspace.Recorder,"Drop on disconnect")
	units[2].root.Position=workspace.Recorder:GetPivot().Position+Vector3.yAxis
	beacon:step(.1,{units[1],units[2],units[4]})
	assert(beacon:carrying(users[2]),"Intercept")
	beacon:step(.1,units)
	units[2].root.Position=users[2].BeaconTarget
	assert(beacon:step(.1,units)==-1,"Announce red delivery")
	assert(match.red==10 and not workspace:FindFirstChild("Recorder"),"Deliver")
	assert(users[1].RoundXP==20 and users[2].RoundXP==20)
	beacon:step(.1,units)
	assert(match.red==10 and not workspace:FindFirstChild("Recorder"),"Only once")
end
exercise()
match:reset(true,false)
match.remaining=149
beacon:step(.1,units)
beacon:step(45,units)
assert(not workspace:FindFirstChild("Recorder") and match.red==0)
for _,u in units do u.root:Destroy() u.body:Destroy() end
print("PASS: simulated teams, duel, contest, disconnect, recorder scan, drop, interception, delivery and timeout")

-- Exercise the same Profile persistence code against an isolated in-memory store.
local data={Kills=2,Pistol=1,Drone=1}
local reads,writes,flaky=0,0,false
local store={}
local lostReply=false
function store:GetAsync(key)
	assert(key=="Player_9")
	reads+=1
	if flaky then error("simulated read failure") end
	return table.clone(data)
end
function store:UpdateAsync(key,transform)
	assert(key=="Player_9")
	writes+=1
	if writes==1 then error("simulated write failure") end
	local nextValue,ids=transform(table.clone(data))
	assert(ids[1]==9)
	data=nextValue
	if lostReply then lostReply=false error("simulated lost response") end
end
local function login()
	local p={UserId=9,SetAttribute=users[1].SetAttribute,GetAttribute=users[1].GetAttribute}
	local session=profile.new(p,store)
	session:load()
	return session,p
end
local first=login()
assert(first.stats.Kills==2 and first.stats.Drone==1 and first.career.XP==0)
first.stats.Kills=3
first.stats.Speed=1
first:record(4700)
first:award(101,"Capture",1)
first:save(true)
assert(writes==2 and data.Version==2 and data.XP==40 and data.BestMs==4700 and data.Speed==1)
first:save()
assert(writes==2,"Already committed revision")
local second=login()
second:award(101,"Capture",1)
second:award(101,"Capture",1)
assert(second.career.XP==80,"Rejoin must keep grant limit")
second.stats.Kills=5
second.stats.Armor=2
second:sync()
-- New eliminations and upgrades from both sessions should be combined.
data.Kills=4
data.Boots=1
data.BestMs=4500
second:save(true)
assert(data.Kills==6 and data.Boots==1 and data.Armor==2 and data.Speed==1)
assert(data.BestMs==4500 and data.XP==80)
-- Two sessions spend the same free point. Retain the committed purchase.
data.Kills+=1
local left,right=login(),login()
left.stats.Range=1
right.stats.Camera=1
left:award(102,"Capture",1)
right:award(103,"Capture",2)
local taken=data.Taken
left:save(true)
lostReply=true
right:save(true)
assert(data.Range==1 and data.Camera==0 and data.Kills==7)
assert(data.XP==160 and data.Taken==taken+2,"Concurrent gains and retry")
right:award(103,"Intercept")
right:save(true)
assert(data.XP==175 and data.Intercepts==1 and data.Taken==taken+2,"Incremental save")
local before=writes
flaky=true
local broken,p=login()
broken:award(102,"Capture",0)
broken:save(true)
assert(p.SessionOnly and reads==5 and writes==before and data.XP==175,"Failed read must block writes")
print("PASS: profile migration, retry, rejoin limits, concurrent purchases, read failure")
print("LOST_SIGNAL_STUDIO_OK")
