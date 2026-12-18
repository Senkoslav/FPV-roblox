import { Aircraft, METRES, STEP, RADIUS, Sweep } from "../shared/flight";
import { TimeTrial } from "../shared/course";
import { Airframe } from "./airframe";
import { Controls } from "./controls";
import { MotorAudio } from "./motors";
import { Hud } from "./hud";

const world = game.GetService("Workspace");
const player = game.GetService("Players").LocalPlayer;
const run = game.GetService("RunService");

if (!game.IsLoaded()) game.Loaded.Wait();
// The stock player list and chat cover the instruments in a solo session.
const core = game.GetService("StarterGui");
core.SetCoreGuiEnabled(Enum.CoreGuiType.Chat, false);
core.SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false);
const yard = world.WaitForChild("Dock17");
const route = yard.WaitForChild("Gates");
const gates = route.GetChildren()
	.sort((a, b) => tonumber(a.Name)! < tonumber(b.Name)!)
	.map((gate) => gate.WaitForChild("Opening") as BasePart);

const startPose = gates[0].CFrame.mul(new CFrame(0, 0, 58));
const trial = new TimeTrial(gates, RADIUS);
const hud = new Hud(player.WaitForChild("PlayerGui"), gates);
const body = new Airframe();
const sound = new MotorAudio();
script.Destroying.Connect(() => sound.destroy());
const filter = new RaycastParams();
filter.FilterType = Enum.RaycastFilterType.Include;
filter.FilterDescendantsInstances = [yard];
filter.RespectCanCollide = true;
const sweep: Sweep = (from, delta) => world.Spherecast(from, RADIUS, delta, filter);

let drone = new Aircraft(startPose);
let accumulator = 0;
let elapsed = 0;
let racing = true;
let chase = false;
let ready = true;
let angleOffset = 0;
let tilt = 9;
let follow = startPose.LookVector;
const floorProbe = new Vector3(0, -4, 0);

function reset() {
	drone = new Aircraft(startPose, drone.mode);
	trial.reset();
	controls.clear();
	follow = startPose.LookVector;
	accumulator = 0;
	elapsed = 0;
	ready = true;
}

const controls = new Controls((action) => {
	switch (action) {
		case "reset": reset(); break;
		case "mode": drone.toggle(); break;
		case "view": chase = !chase; break;
		case "route": racing = !racing; reset(); break;
		case "language": hud.changeLanguage(); break;
		case "volume": sound.cycle(); break;
		case "tiltUp": angleOffset = math.min(18, angleOffset + 3); break;
		case "tiltDown": angleOffset = math.max(-9, angleOffset - 3); break;
		case "help": hud.help = !hud.help; break;
	}
});

function renderCamera(camera: Camera, dt: number) {
	const pose = drone.attitude.add(drone.position);
	const target = (drone.mode === "Angle" ? 9 : 18) + angleOffset;
	tilt += (target - tilt) * (1 - math.exp(-12 * dt));
	camera.CameraType = Enum.CameraType.Scriptable;
	// Follow the quad's heading while keeping the horizon level in the external view.
	let outside = false;
	if (chase) {
		const look = pose.LookVector;
		const direction = new Vector3(look.X, 0, look.Z);
		// Smooth only the spectator camera, never introduce tracking lag into FPV.
		if (direction.Magnitude > 0.15 && pose.UpVector.Y > 0) {
			const yawGap = math.atan2(follow.Cross(direction).Y, follow.Dot(direction));
			follow = CFrame.Angles(0, yawGap * (1 - math.exp(-12 * dt)), 0).VectorToWorldSpace(follow).Unit;
		}
		const offset = follow.mul(-3.3).add(new Vector3(0, 1.05, 0));
		const wall = world.Spherecast(pose.Position, 0.24, offset, filter);
		const distance = wall ? wall.Distance - 0.06 : offset.Magnitude;
		if (distance > 1) {
			const eye = pose.Position.add(offset.Unit.mul(distance));
			camera.CFrame = CFrame.lookAt(eye, pose.Position.add(follow.mul(4)));
			body.show(pose, dt, drone.motors);
			outside = true;
		}
	}
	if (!outside) {
		body.hide();
		camera.CFrame = pose.mul(CFrame.Angles(math.rad(tilt), 0, 0));
	}
	camera.Focus = camera.CFrame.mul(new CFrame(0, 0, -45));
	camera.FieldOfView = outside ? 70 : 83;
	return outside;
}

run.BindToRenderStep("LostSignal", Enum.RenderPriority.Camera.Value + 1, (dt) => {
	const camera = world.CurrentCamera;
	if (!camera) return;
	const paused = controls.paused();
	if (!paused && !drone.failure) {
		const input = controls.sample(drone.mode);
		if (input.pitch !== 0 || input.roll !== 0 || input.lift !== 0 || input.yaw !== 0) ready = false;
		// Cap the backlog after a stall. Local flight and the timer use the same simulation clock.
		accumulator += math.min(dt, 0.1);
		while (accumulator >= STEP) {
			const start = drone.position;
			const ground = world.Raycast(start, floorProbe, filter);
			const gap = ground && ground.Normal.Y > 0.85 ? ground.Distance - RADIUS : math.huge;
			drone.step(input, sweep, gap);
			if (racing && !drone.failure) trial.advance(start, drone.position, elapsed, STEP);
			elapsed += STEP;
			accumulator -= STEP;
			if (drone.failure) break;
		}
	}
	const outside = renderCamera(camera, paused || drone.failure ? 0 : dt);
	sound.update(drone.motors, drone.velocity.Magnitude * METRES, outside, paused || ready, dt);
	hud.instrumentSettings(tilt, sound.volume());
	hud.draw(camera, drone, trial, elapsed, racing, outside, controls.gamepad, paused, ready, dt);
});
print("[Lost Signal] Ready • Dock 17");
