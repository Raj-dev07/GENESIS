import type { Citizen } from "./sim";
import type { Profile } from "./human";

// Character cutaway at the same palette indices as the street camera.
// All path data and colors come from fixed palettes, including after import.
export function residentSprite(a: Citizen, profile: Profile | null) {
  const skin =
    ["#d4945a", "#915437", "#f0ba87", "#693e32"][profile?.skin ?? a.id % 4] ??
    "#d4945a";
  const hair =
    ["#252438", "#6b3924", "#ca903b", "#9c999f"][profile?.hair ?? a.id % 4] ??
    "#252438";
  const shirt =
    ["#e96c50", "#37b6ad", "#fab642", "#a88ce3", "#f6edcf", "#417a61"][
      profile?.shirt ?? a.look % 6
    ] ?? "#417a61";
  const style = profile?.style ?? a.id % 3;
  return `<svg class="resident" viewBox="0 0 20 24" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#45333d" opacity=".36" d="M4 21h12v2H4z"/>
    <path fill="#253148" d="M6 16h8v5h1v1h-4v-4H9v4H5v-1h1z"/>
    <path fill="${shirt}" d="M5 12h10v1h1v3h-2v2H6v-2H4v-3h1z"/>
    <path fill="#132e48" opacity=".32" d="M6 16h8v2H6zm6-3h2v3h-2z"/>
    <path fill="white" opacity=".55" d="M6 13h4v1H6z"/>
    <path fill="${skin}" d="M5 6h10v5h-2v1H7v-1H5zm-1 10h2v2H4zm10 0h2v2h-2z"/>
    <path fill="${hair}" d="M4 5h2V4h8v1h2v4h-2V7h-3v1H9V7H6v3H4z${style === 1 ? "M4 8h2v5H3v-3h1zm10 0h2v2h1v3h-3z" : style === 2 ? "M8 1h4v1h1v2H7V2h1z" : ""}"/>
    <path fill="#20243a" d="M7 9h1v2H7zm5 0h1v2h-1z"/>
    <path fill="#fff" opacity=".35" d="M6 5h3v1H6z"/>
  </svg>`;
}
