const nf = new Intl.NumberFormat("en-US");
export const num = (n: number) => nf.format(Math.round(n));
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const month = (t: number) => new Date(t).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
export const hour = (h: number) => `${String(Math.floor(h) % 24).padStart(2, "0")}:00`;
export const clock = (t: number) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
export function span(days: number) {
  if (days < 45) return `${Math.round(days)} ${Math.round(days) === 1 ? "day" : "days"}`;
  if (days < 700) return `${Math.round(days / 30.4)} months`;
  return `${(days / 365.25).toFixed(1)} years`;
}
