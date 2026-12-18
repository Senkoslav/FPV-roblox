import { Aircraft, STEP, RADIUS, Sweep } from "../shared/flight";
import { TimeTrial } from "../shared/course";
import { Airframe } from "./airframe";
import { Controls } from "./controls";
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

function reset() {
	drone = new Aircraft(startPose, drone.mode);
	trial.reset();
	controls.clear();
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
		case "help": hud.help = !hud.help; break;
	}
});

function renderCamera(camera: Camera, dt: number) {
	const pose = drone.attitude.add(drone.position);
	camera.CameraType = Enum.CameraType.Scriptable;
	// Follow the quad's heading while keeping the horizon level in the external view.
	let outside = false;
	if (chase) {
		const look = pose.LookVector;
		const direction = new Vector3(look.X, 0, look.Z);
		const horizontal = direction.Magnitude > 0.001 ? direction.Unit : new Vector3(0, 0, -1);
		const offset = horizontal.mul(-3.3).add(new Vector3(0, 1.05, 0));
		const wall = world.Spherecast(pose.Position, 0.24, offset, filter);
		const distance = wall ? wall.Distance - 0.06 : offset.Magnitude;
		if (distance > 1) {
			const eye = pose.Position.add(offset.Unit.mul(distance));
			camera.CFrame = CFrame.lookAt(eye, pose.Position.add(horizontal.mul(4)));
			body.show(pose, dt, drone.throttle());
			outside = true;
		}
	}
	if (!outside) {
		body.hide();
		const degrees = drone.mode === "Angle" ? 6 : 18;
		camera.CFrame = pose.mul(CFrame.Angles(math.rad(degrees), 0, 0));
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
			drone.step(input, sweep);
			if (racing && !drone.failure) trial.advance(start, drone.position, elapsed, STEP);
			elapsed += STEP;
			accumulator -= STEP;
			if (drone.failure) break;
		}
	}
	const outside = renderCamera(camera, paused || drone.failure ? 0 : dt);
	hud.draw(camera, drone, trial, elapsed, racing, outside, controls.gamepad, paused, ready, dt);
});
print("[Lost Signal] Ready • Dock 17");
