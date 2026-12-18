import { Aircraft, METRES } from "../shared/flight";
import { TimeTrial } from "../shared/course";

let ru = game.GetService("LocalizationService").RobloxLocaleId.lower().sub(1, 2) === "ru";
const tr = (russian: string, english: string) => ru ? russian : english;
const ice = Color3.fromRGB(102, 255, 222);
const white = Color3.fromRGB(245, 248, 242);
const amber = Color3.fromRGB(255, 183, 64);
const ink = Color3.fromRGB(11, 23, 31);
const red = Color3.fromRGB(255, 107, 66);
function clockText(seconds: number) {
	const n = math.floor(seconds * 100);
	return string.format("%02d:%02d.%02d", math.floor(n / 6000), math.floor(n / 100) % 60, n % 100);
}

function label(parent: Instance, id: string, size: number, x: number, y: number, w: number, h: number, anchor = 0.5) {
	const text = new Instance("TextLabel");
	text.Name = id;
	text.AnchorPoint = new Vector2(anchor, 0.5);
	text.Position = UDim2.fromOffset(x, y);
	text.Size = UDim2.fromOffset(w, h);
	text.BackgroundTransparency = 1;
	text.Text = "";
	text.TextSize = size;
	text.Font = Enum.Font.RobotoMono;
	text.TextXAlignment = anchor === 0 ? Enum.TextXAlignment.Left : anchor === 1 ? Enum.TextXAlignment.Right : Enum.TextXAlignment.Center;
	text.TextColor3 = white;
	text.TextStrokeColor3 = ink;
	text.TextStrokeTransparency = 0.41;
	text.Parent = parent;
	return text;
}

function panel(parent: Instance, id: string, x: number, y: number, w: number, h: number, ax: number, ay: number) {
	const frame = new Instance("Frame");
	frame.Name = id;
	frame.AnchorPoint = new Vector2(ax, ay);
	frame.Position = new UDim2(ax, x, ay, y);
	frame.Size = UDim2.fromOffset(w, h);
	frame.BackgroundColor3 = ink;
	frame.BackgroundTransparency = 0.27;
	frame.BorderSizePixel = 0;
	frame.Parent = parent;
	const scale = new Instance("UIScale");
	scale.Parent = frame;
	return { frame, scale };
}

export class Hud {
	private screen = new Instance("ScreenGui");
	private brand = panel(this.screen, "Identity", 22, 65, 195, 53, 0, 0);
	private timing = panel(this.screen, "TimeTrial", 0, 65, 224, 65, 0.5, 0);
	private state = panel(this.screen, "Video", -22, 65, 195, 53, 1, 0);
	private speed = panel(this.screen, "Speed", 22, -24, 166, 68, 0, 1);
	private thrust = panel(this.screen, "Power", -22, -24, 166, 68, 1, 1);
	private tips = panel(this.screen, "Bindings", 0, -24, 568, 62, 0.5, 1);
	private banner = panel(this.screen, "Notification", 0, 0, 530, 45, 0.5, 0.5);
	private panels = [this.brand, this.timing, this.state, this.speed, this.thrust, this.tips, this.banner];
	private timer = label(this.timing.frame, "Time", 28, 112, 21, 220, 32);
	private record = label(this.timing.frame, "Best", 14, 112, 47, 215, 22);
	private route = label(this.brand.frame, "Sector", 14, 13, 37, 178, 18, 0);
	private mode = label(this.state.frame, "Mode", 17, 181, 16, 179, 23, 1);
	private view = label(this.state.frame, "View", 14, 181, 37, 179, 20, 1);
	private velocity = label(this.speed.frame, "Velocity", 27, 12, 21, 146, 33, 0);
	private altitude = label(this.speed.frame, "Elevation", 15, 13, 50, 145, 23, 0);
	private throttle = label(this.thrust.frame, "Throttle", 19, 151, 22, 145, 27, 1);
	private audioLevel = 100;
	private tilt = 9;
	private bar = new Instance("Frame");
	private lines = [label(this.tips.frame, "Sticks", 15, 284, 18, 562, 25), label(this.tips.frame, "Commands", 14, 284, 43, 562, 24)];
	private message = label(this.banner.frame, "Status", 17, 265, 22, 524, 40);
	private marker = label(this.screen, "Target", 16, 0, 0, 106, 25);
	private progress = new Array<Frame>();
	private highlighted = -2;
	private lastWidth = 0;
	private refresh = 0;
	public help = true;

	public constructor(parent: Instance, private readonly gates: BasePart[]) {
		this.screen.Name = "LostSignal";
		this.screen.ResetOnSpawn = false;
		this.screen.IgnoreGuiInset = true;
		this.screen.AutoLocalize = false;
		const title = label(this.brand.frame, "Title", 18, 12, 15, 180, 22, 0);
		title.Text = "LOST SIGNAL";
		title.Font = Enum.Font.GothamBold;
		this.mode.TextColor3 = ice;
		this.record.TextColor3 = ice;
		this.route.TextColor3 = ice;
		this.lines[1].TextColor3 = ice;
		const reticle = label(this.screen, "Sight", 25, 0, 0, 27, 27);
		reticle.Position = UDim2.fromScale(0.5, 0.5);
		reticle.Text = "+";
		this.marker.BackgroundColor3 = ink;
		this.marker.BackgroundTransparency = 0.14;
		this.marker.BorderSizePixel = 0;
		this.marker.TextColor3 = ice;
		this.banner.frame.Position = UDim2.fromScale(0.5, 0.745);
		this.bar.BorderSizePixel = 0;
		this.bar.BackgroundColor3 = ice;
		this.bar.Position = UDim2.fromOffset(151, 44);
		this.bar.AnchorPoint = new Vector2(1, 0);
		this.bar.Parent = this.thrust.frame;
		for (let i = 0; i < gates.size(); i++) {
			const tick = new Instance("Frame");
			const w = 224 / gates.size();
			tick.Size = UDim2.fromOffset(w - 2, 3);
			tick.Position = UDim2.fromOffset(w * i, 62);
			tick.BorderSizePixel = 0;
			tick.Parent = this.timing.frame;
			this.progress.push(tick);
		}
		this.screen.Parent = parent;
	}

	public instrumentSettings(tilt: number, volume: number) {
		this.tilt = math.round(tilt);
		this.audioLevel = math.round(volume * 100);
	}

	public changeLanguage() {
		ru = !ru;
	}

	private highlight(targetIndex: number, running: boolean) {
		const state = running ? targetIndex + this.gates.size() : targetIndex;
		if (state === this.highlighted) return;
		this.highlighted = state;
		this.gates.forEach((g, index) => {
			const active = targetIndex === index;
			for (const part of g.Parent!.GetChildren()) {
				if (part.Name === "Strip" && part.IsA("BasePart")) {
					part.Color = active ? ice : amber;
					part.Material = active ? Enum.Material.Neon : Enum.Material.SmoothPlastic;
					const spill = part.FindFirstChildOfClass("SurfaceLight");
					if (spill) spill.Enabled = active;
				}
			}
			this.progress[index].BackgroundColor3 = active ? ice : running && (targetIndex === 0 || index < targetIndex) ? amber : Color3.fromRGB(81, 92, 96);
		});
	}

	private point(camera: Camera, trial: TimeTrial, position: Vector3) {
		const gate = this.gates[trial.next];
		const v = camera.ViewportSize;
		const target = gate.Position;
		const wrongSide = gate.CFrame.PointToObjectSpace(position).Z < -0.5;
		const [point] = camera.WorldToViewportPoint(target);
		const marginY = math.min(v.Y * 0.32, 155);
		// Project the top edge too, so the distance tag clears the aperture when approaching.
		const [rim] = camera.WorldToViewportPoint(target.add(gate.CFrame.UpVector.mul(gate.Size.Y / 2 + 2)));
		const offset = math.clamp(point.Y - rim.Y + 32, 45, v.Y * 0.3 + 45);
		let x = point.X, y = point.Y - offset;
		let arrow = "";
		if (point.Z <= 0.1) {
			const right = camera.CFrame.PointToObjectSpace(target).X >= 0;
			x = right ? v.X : 0;
			y = v.Y * 0.5;
			arrow = right ? " >" : "< ";
		} else if (x < 65 || x > v.X - 65) arrow = x < 65 ? "< " : " >";
		else if (point.Y < 0 || point.Y > v.Y) arrow = point.Y < 0 ? "^ " : "v ";
		this.marker.Position = UDim2.fromOffset(math.clamp(x, 65, math.max(65, v.X - 65)), math.clamp(y, marginY, v.Y - marginY));
		this.marker.TextColor3 = wrongSide ? amber : ice;
		const distance = math.round(target.sub(position).Magnitude * METRES);
		this.marker.Text = wrongSide ? arrow + tr("ОБЛЕТИ", "GO ROUND") : string.format("%s%02d  %dm", arrow, trial.next + 1, distance);
	}

	public draw(camera: Camera, drone: Aircraft, trial: TimeTrial, time: number, racing: boolean, chase: boolean, pad: boolean, paused: boolean, ready: boolean, dt: number) {
		const width = camera.ViewportSize.X;
		if (width !== this.lastWidth) {
			this.lastWidth = width;
			const ratio = math.clamp((width - 100) / 920, 0.52, 1.15);
			for (const p of this.panels) p.scale.Scale = ratio;
		}
		this.marker.Visible = racing && !drone.failure;
		if (this.marker.Visible) this.point(camera, trial, drone.position);
		this.highlight(racing ? trial.next : -1, trial.started !== undefined);
		this.timing.frame.Visible = racing;
		this.tips.frame.Visible = this.help;
		this.timer.Text = clockText(trial.started !== undefined ? time - trial.started : 0);
		this.refresh -= dt;
		if (this.refresh > 0) return;
		this.refresh = 1 / 20;
		this.record.Text = tr("РЕКОРД  ", "BEST  ") + (trial.best !== undefined ? clockText(trial.best) : "--:--.--");
		this.route.Text = racing ? string.format("DOCK 17  /  %02d-%02d", trial.next + 1, this.gates.size()) : "DOCK 17  /  FREE";
		this.mode.Text = drone.mode.upper() + (chase ? "" : "   " + tostring(this.tilt) + "°");
		this.view.Text = (pad ? "←" : "V") + tostring(this.audioLevel) + "%  " + (pad ? "→" : "L") + (ru ? " RU  " : " EN  ") + (chase ? tr("СЗАДИ", "CHASE") : "FPV");
		this.velocity.Text = string.format("%03d ", math.round(drone.velocity.Magnitude * METRES * 3.6)) + tr("км/ч", "km/h");
		this.altitude.Text = string.format(tr("ВЫС  %.1f м", "ALT  %.1f m"), drone.position.Y * METRES);
		const throttle = drone.failure ? 0 : drone.throttle();
		this.throttle.Text = string.format(tr("ТЯГА  %d%%", "THR  %d%%"), math.round(throttle * 100));
		this.bar.Size = UDim2.fromOffset(136 * throttle, 7);
		this.lines[0].Text = pad
			? tr("Левый стик  тяга и курс    Правый  тангаж и крен", "Left  throttle / yaw     Right  pitch / roll")
			: tr("W S  тангаж    A D  крен    Q E  курс    Space Shift  тяга", "W S  pitch     A D  roll     Q E  yaw     Space Shift  lift");
		this.lines[1].Text = pad
			? tr("Y сброс  X режим  B вид  ↑ трасса  LB/RB угол  ← звук  ↓ помощь", "Y reset  X mode  B view  ↑ course  LB/RB tilt  ← sound  ↓ help")
			: tr("R сброс  M режим  C вид  F трасса  [] угол  V звук  H помощь", "R reset  M mode  C view  F course  [] tilt  V audio  H help");
		this.message.TextColor3 = drone.failure ? red : ice;
		if (drone.failure) {
			const cause = drone.failure === "water" ? tr("ВОДА", "SPLASH") : drone.failure === "range" ? tr("НЕТ СИГНАЛА", "SIGNAL LOST") : tr("АВАРИЯ", "CRASH");
			this.message.Text = cause + "   /   " + (pad ? "Y" : "R") + tr("  НА СТАРТ", "  RESET");
		} else if (paused) this.message.Text = tr("ПАУЗА", "PAUSED");
		else if (ready && drone.mode === "Acro") this.message.Text = tr("ACRO   /   Управляй короткими импульсами", "ACRO   /   Use small, brief stick inputs");
		else if (ready && racing) this.message.Text = pad
			? tr("Правый стик вперёд  /  Старт через бирюзовые ворота", "Right stick forward  /  Fly through the cyan gate")
			: tr("Удерживай W  /  Старт через бирюзовые ворота", "Hold W  /  Fly through the cyan gate");
		else if (trial.finished !== undefined && time - trial.finished < 3.4) {
			this.message.Text = tr("КРУГ   ", "LAP   ") + clockText(trial.last!);
		} else this.message.Text = "";
		this.banner.frame.Visible = this.message.Text !== "";
	}
}
