import { expo, Mode, Sticks } from "../shared/flight";

const input = game.GetService("UserInputService");
const actions = game.GetService("ContextActionService");
const gui = game.GetService("GuiService");
const key = Enum.KeyCode;

export type Action = "reset" | "mode" | "view" | "route" | "help" | "language" | "volume" | "tiltUp" | "tiltDown";
const commands = new Map<Enum.KeyCode, Action>([
	[key.R, "reset"], [key.ButtonY, "reset"],
	[key.M, "mode"], [key.ButtonX, "mode"],
	[key.C, "view"], [key.ButtonB, "view"],
	[key.F, "route"], [key.DPadUp, "route"],
	[key.L, "language"], [key.DPadRight, "language"],
	[key.V, "volume"], [key.DPadLeft, "volume"],
	[key.LeftBracket, "tiltDown"], [key.ButtonL1, "tiltDown"],
	[key.RightBracket, "tiltUp"], [key.ButtonR1, "tiltUp"],
	[key.H, "help"], [key.DPadDown, "help"],
]);

export class Controls {
	private held = new Set<Enum.KeyCode>();
	private left = Vector3.zero;
	private right = Vector3.zero;
	private focused = true;
	public gamepad = input.GamepadEnabled && !input.KeyboardEnabled;

	public constructor(command: (action: Action) => void) {
		const bound: Enum.KeyCode[] = [key.W, key.S, key.A, key.D, key.Q, key.E, key.Space, key.LeftShift, key.Thumbstick1, key.Thumbstick2];
		commands.forEach((_, code) => bound.push(code));
		actions.BindActionAtPriority("Pilot", (_, state, event) => {
			if (this.paused()) return Enum.ContextActionResult.Pass;
			const code = event.KeyCode;
			const released = state === Enum.UserInputState.End || state === Enum.UserInputState.Cancel;
			if (code === key.Thumbstick1 || code === key.Thumbstick2) {
				const position = released ? Vector3.zero : event.Position;
				if (position.Magnitude > 0.1) this.gamepad = true;
				if (code === key.Thumbstick1) this.left = position;
				else this.right = position;
			} else if (state === Enum.UserInputState.Begin) {
				this.gamepad = event.UserInputType === Enum.UserInputType.Gamepad1;
				const action = commands.get(code);
				if (action) command(action);
				else this.held.add(code);
			} else if (released) {
				this.held.delete(code);
			}
			return Enum.ContextActionResult.Sink;
		}, false, Enum.ContextActionPriority.High.Value + 1, ...bound);

		input.WindowFocusReleased.Connect(() => {
			this.focused = false;
			this.clear();
		});
		input.WindowFocused.Connect(() => this.focused = true);
		input.TextBoxFocused.Connect(() => this.clear());
		input.GamepadDisconnected.Connect(() => {
			this.gamepad = false;
			this.clear();
		});
		gui.MenuOpened.Connect(() => this.clear());
	}

	public paused() {
		return !this.focused || gui.MenuIsOpen || input.GetFocusedTextBox() !== undefined;
	}

	public clear() {
		this.held.clear();
		this.left = Vector3.zero;
		this.right = Vector3.zero;
	}

	public sample(mode: Mode): Sticks {
		const axis = (plus: Enum.KeyCode, minus: Enum.KeyCode, analog: number, scale = 1) => {
			const digital = (this.held.has(plus) ? 1 : 0) - (this.held.has(minus) ? 1 : 0);
			return math.clamp(digital * scale + expo(analog), -1, 1);
		};
		const acro = mode === "Acro";
		return {
			pitch: axis(key.W, key.S, this.right.Y, acro ? 0.43 : 1),
			roll: axis(key.D, key.A, this.right.X, acro ? 0.43 : 1),
			yaw: axis(key.E, key.Q, this.left.X, acro ? 0.6 : 1),
			lift: axis(key.Space, key.LeftShift, this.left.Y),
		};
	}
}
