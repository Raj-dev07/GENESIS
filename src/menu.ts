import { title } from "./title";
import { button as btn, pixel } from "./icons";
export function menu() {
  document.querySelector("#app")!.innerHTML = `
 <main id="menu"><canvas id="sky"></canvas>
 <div class="title" aria-label="Project Genesis"><div class="project"><i></i>PROJECT<i></i></div><canvas id="logo" aria-label="Genesis"></canvas><div class="tag">Create a world. Live inside it. Watch it create another.</div></div>
 <div class="launch">${["Create World", "Continue", "Load World"].map((l, i) => '<button data-do="' + ["create", "continue", "load"][i] + '">' + pixel(i) + l + "</button>").join("")}</div>
 <div class="utilities">${[btn("rules", "World Settings", "Globe2"), btn("graphics", "Graphics", "Monitor"), btn("benchmark", "Benchmark", "Activity"), btn("credits", "Credits", "ScrollText")].join("<b></b>")}</div>
 <div class="edition"><svg width="32" height="32" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#4dd297" d="M8 10V6H6V4H1V8H3V10H7V15H9V8H13V6H15V1H11V2H9V4H8Z"/><path fill="#deff95" d="M9 5V3H11V2H15V3H12V5Z M1 4H6V6H1Z"/></svg><span>Awakening<small>UPDATE 3.0</small></span></div></main>
 <div id="system"></div><div id="hud" hidden></div><div id="modal" hidden></div><aside hidden></aside><div id="pilot" hidden></div><div id="speech" hidden></div><output hidden></output><pre hidden></pre>`;
  title(document.querySelector("#logo")!);
}
