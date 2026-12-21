import type { Sim, Citizen, Town } from "./sim";
export type Page = { title: string; by: string; text: string; tick: number };
export function device() {
  return {
    files: [] as { name: string; text: string }[],
    output: "",
    active: "field",
    query: "",
  };
}
export function linked(t: Town) {
  return (
    t.city.grid && t.city.known[7] && !!t.counts[18] && !!t.city.works?.exchange
  );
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
  publish(t, {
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
    (!l.phone && !(h?.items.includes("Computer") && h.power))
  )
    return "Use a home computer or smartphone";
  if (!t.city.grid || t.stock[8] < 0.1) return "No electricity";
  const os = (l.device ??= device()),
    [op, name, ...lines] = cmd.split("\n"),
    text = lines.join("\n").slice(0, 640);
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
