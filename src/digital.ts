import { serviceAt } from "./services";
import { post } from "./ledger";
import type { Sim, Citizen, Town } from "./sim";
export type Page = {
  source?: number;
  script?: string;
  author?: number;
  title: string;
  by: string;
  text: string;
  tick: number;
};
export function device() {
  return {
    files: [] as { name: string; text: string }[],
    output: "",
    active: "field",
  };
}
export function linked(t: Town) {
  return (
    t.city.grid && t.city.known[7] && !!t.counts[18] && !!t.city.works?.exchange
  );
}
// A town can share a wired terminal at its central market. Check access for
// each command, including when the avatar has moved since opening the panel.
export function publicTerminal(t: Town, p: number, size: number) {
  if (!linked(t) || !t.counts[2] || !t.city.known[6]) return false;
  const dx = (p % size) - (t.p % size);
  const dy = Math.floor(p / size) - Math.floor(t.p / size);
  return dx * dx + dy * dy <= 4;
}
function publish(t: Town, page: Page) {
  const sites = (t.city.sites ??= []);
  sites.unshift(page);
  if (sites.length > 12) sites.pop();
}
export function broadcast(s: Sim, t: Town, people: Citizen[]) {
  if (
    !linked(t) ||
    t.stock[8] < 0.1 ||
    !people.length ||
    s.tick < (t.city.sites?.[0]?.tick ?? -100) + 100
  )
    return;
  const writer = people.find(
    (a) =>
      !a.frozen &&
      a.id !== s.control.id &&
      a.age >= 16 &&
      (a.task === "Study" || a.business || a.job === 4),
  );
  if (!writer) return;
  t.stock[8] -= 0.1;
  const market = writer.business || t.crisis;
  const indicator = market
    ? "price"
    : t.stock[8] < t.pop * 0.1
      ? "power"
      : "food";
  const script =
    indicator === "price"
      ? "PRINT Cost of seven meals\nREAD price\nMUL 7\nSHOW"
      : "PRINT " +
        indicator +
        " per resident at publication census\nREAD " +
        indicator +
        "\nMUL " +
        (1 / Math.max(1, t.pop)).toFixed(6) +
        "\nSHOW";
  publish(t, {
    author: writer.id,
    script,
    title: market ? "Market report" : "Field journal",
    by: writer.name,
    tick: s.tick,
    text: market
      ? "Local meals cost $" +
        t.prices[2].toFixed(2) +
        ". " +
        Math.floor(t.stock[2]) +
        " in stock."
      : (writer.mind.local[0]?.text ?? writer.goal) + " · " + writer.mind.plan,
  });
}
// A closed set of read-only operations. No host language interpreter, URLs,
// imported code, recursion or device access. Each line costs one instruction.
export function runProgram(t: Town, text: string) {
  let total = 0;
  const lines = text.split("\n", 17);
  if (lines.length > 16) return "16 instruction limit";
  const output = [];
  for (const line of lines) {
    const [op, ...words] = line.trim().split(/\s+/);
    const arg = words.join(" ");
    if (!op) continue;
    if (op === "PRINT") output.push(arg);
    else if (
      op === "READ" &&
      ["people", "food", "power", "price"].includes(arg)
    ) {
      total = (
        {
          people: t.pop,
          food: t.stock[2],
          power: t.stock[8],
          price: t.prices[2],
        } as Record<string, number>
      )[arg];
    } else if (op === "HISTORY") {
      if (!linked(t)) return "Town archive offline";
      output.push(t.city.log.slice(0, 5).join("\n") || "No local records yet");
    } else if (op === "SHOW") output.push(total.toFixed(2));
    else if (["ADD", "MUL"].includes(op) && arg && Number.isFinite(+arg)) {
      total = op === "ADD" ? total + Number(arg) : total * Number(arg);
      if (Math.abs(total) > 1e9) return "Value outside range";
    } else return "Unknown instruction · " + op;
  }
  return output.join("\n").slice(0, 640) || "Finished";
}

export function terminal(s: Sim, a: Citizen, cmd: string) {
  const t = s.towns[a.town],
    l = s.lives[a.id],
    h = s.homes[l.inside];
  if (
    !t.city.known[6] ||
    (!l.phone &&
      !(
        h?.items.includes("Computer") &&
        h.power &&
        serviceAt(s, t, l.inside).power
      ) &&
      !(
        l.inside === a.p &&
        s.houses.some(
          (b) =>
            b.p === a.p && b.town === a.town && [6, 9, 18].includes(b.type),
        ) &&
        serviceAt(s, t, a.p).power
      ) &&
      !(l.inside < 0 && a.post < 0 && publicTerminal(t, a.p, s.o.size)))
  )
    return "Use a home computer, smartphone or public terminal";
  if (!t.city.grid || t.stock[8] < 0.1) return "No electricity";
  const os = (l.device ??= device()),
    [op, name, ...lines] = cmd.split("\n"),
    text = lines.join("\n").slice(0, 640);
  if (op === "License") {
    const page = t.city.sites?.find(
      (v) => v.author === Number(name) && v.tick === Number(text),
    );
    const writer = s.index.get(Number(name));
    if (
      !linked(t) ||
      !page?.script ||
      page.source !== undefined ||
      !writer ||
      writer === a ||
      writer.town !== a.town ||
      writer.post >= 0
    )
      return "Publisher unavailable";
    const filename = "report-" + page.tick.toString(36);
    if (os.files.some((f) => f.name === filename)) return "Already installed";
    if (os.files.length >= 8 || a.money < 1)
      return "Needs one open file slot and $1";
    a.money--;
    writer.account.bank++;
    post(t, s.tick, a.id, writer.id, 1, "Software");
    writer.rep += 0.02;
    t.stock[8] -= 0.1;
    os.files.push({ name: filename, text: page.script });
    os.active = filename;
    os.output = "Purchased " + filename + " from " + writer.name;
    s.remember(a, os.output);
    s.remember(writer, "Sold software to " + a.name);
    return os.output;
  }
  if (!/^[a-z0-9_-]{1,16}$/i.test(name))
    return "Use a short filename without spaces";
  const file = os.files.find((f) => f.name === name);
  if (op === "Delete") {
    if (!file) return "File missing";
    os.files.splice(os.files.indexOf(file), 1);
    os.active = os.files[0]?.name ?? "field";
    os.output = "Deleted " + name;
  } else {
    if (!file && os.files.length >= 8) return "Disk full · eight files";
    if (file) file.text = text;
    else os.files.push({ name, text });
    os.active = name;
    if (op === "Run") os.output = runProgram(t, text);
    else if (op === "Publish") {
      if (!linked(t)) return "Internet exchange offline · file saved locally";
      publish(t, { title: name, text, by: a.name, tick: s.tick });
      os.output = "Published to " + t.name;
      s.remember(a, "Published " + name + " on the local network");
    } else if (op === "Learn") {
      if (!linked(t) || !t.counts[3] || a.energy < 3)
        return "Needs internet, a school and 3 energy";
      a.energy -= 3;
      a.education = Math.min(1, a.education + 0.02);
      os.output =
        "Completed a remote class · " +
        Math.round(a.education * 100) +
        "% educated";
    } else os.output = "Saved " + name;
  }
  t.stock[8] -= 0.1;
  return os.output.slice(0, 65);
}

// Store and forward one report per exchange interval. Publications require
// mutual contact, a continuous physical route and power at both ends.
export function relay(s: Sim, t: Town) {
  if (!linked(t) || t.stock[8] < 0.1 || t.fallen) return;
  const here = s.towns.indexOf(t);
  for (const [i, other] of s.towns.entries()) {
    if (
      t === other ||
      other.fallen ||
      !linked(other) ||
      other.stock[8] < 0.1 ||
      (t.band && !t.band.contacts.includes(i)) ||
      (other.band && !other.band.contacts.includes(here)) ||
      t.city.partners[other.name] === "Conflict" ||
      !other.city.sites?.length
    )
      continue;
    const route = s.nav.corridor(t.p, other.p);
    if (!route.length) continue;
    const page = other.city.sites.find(
      (v) =>
        v.source === undefined &&
        v.tick + route.length <= s.tick &&
        v.tick > (t.city.received?.[i] ?? -1),
    );
    if (!page) continue;
    (t.city.received ??= {})[i] = page.tick;
    t.stock[8] -= 0.1;
    other.stock[8] -= 0.1;
    publish(t, { ...page, source: i, by: page.by + " · " + other.name });
    break;
  }
}
