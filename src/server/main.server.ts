import { harbour } from "./environment";

// Players fly a local aircraft. A humanoid would steal camera focus and appear on the course.
game.GetService("Players").CharacterAutoLoads = false;
harbour();
