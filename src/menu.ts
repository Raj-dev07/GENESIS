import { title } from "./title";
import { button as btn, pixel } from "./icons";
export function menu() {
  document.querySelector("#app")!.innerHTML = `
 <main id="menu"><canvas id="sky"></canvas>
 <div class="title" aria-label="Project Genesis"><div class="project"><i></i>PROJECT<i></i></div><canvas id="logo" aria-label="Genesis"></canvas><div class="tag">You create the world. They decide its fate.</div></div>
 <div class="launch">${["Create World", "Continue", "Load World"].map((l, i) => '<button data-do="' + ["create", "continue", "load"][i] + '">' + pixel(i) + l + "</button>").join("")}</div>
 <div class="utilities">${[btn("rules", "World Settings", "Globe2"), btn("graphics", "Graphics", "Monitor"), btn("benchmark", "Benchmark", "Activity"), btn("credits", "Credits", "ScrollText")].join("<b></b>")}</div>
 <small class="version">v1.0.0</small></main>
 <div id="system"></div><div id="hud" hidden></div><div id="modal" hidden></div><aside hidden></aside><output hidden></output><pre hidden></pre>`;
  title(document.querySelector("#logo")!);
}
