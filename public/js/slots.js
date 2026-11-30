// Pure helpers: dates, overlap logic, validation, money. No database, no DOM.
import { OPEN, CLOSE, SCREENS } from "./config.js";

const iso = d => { d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
export const todayStr = () => iso(new Date());
export const addDays = (s, n) => { const d = new Date(s + "T00:00"); d.setDate(d.getDate() + n); return iso(d); };
export const nowHM = () => { const n = new Date(); return String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0"); };

export function t12(t) {
  if (t === "24:00") return "12:00 AM";
  let [h, m] = t.split(":").map(Number); const s = h >= 12 ? "PM" : "AM"; h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${s}`;
}
export const dateLabel = d => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long" });
export const inr = n => "₹" + Number(n || 0).toLocaleString("en-IN");
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Money: received advances count immediately; pending bookings remain until their balance is zero.
export const receivedOf = booking => Math.max(0, Number(booking.amountReceived) || 0);
export const remainingOf = booking => Math.max(0, (Number(booking.price) || 0) - receivedOf(booking));
export const profit = list => list.filter(b => b.status !== "cancelled").reduce((s, b) => s + receivedOf(b), 0);
export const pendingOf = list => list.filter(b => b.status !== "cancelled" && b.paymentStatus === "pending" && remainingOf(b) > 0);
export const byDate = list => list.reduce((m, b) => ((m[b.date] ||= []).push(b), m), {});
export const hasEnded = b => b.date < todayStr() || (b.date === todayStr() && b.end <= nowHM());

// Overlap: existing.start < requested.end AND existing.end > requested.start
export const overlaps = (list, start, end) => list.filter(b => b.start < end && b.end > start);
export const availability = (bookings, start, end) => SCREENS.map(screen => {
  const clashes = overlaps(bookings.filter(b => b.screen === screen.id && b.status !== "cancelled"), start, end);
  return { screen, free: !clashes.length, clashes };
});
export function summarize(results) {
  const free = results.filter(r => r.free).map(r => r.screen.name), full = results.filter(r => !r.free).map(r => r.screen.name);
  if (!full.length) return { kind: "ok", text: "Both screens are free" };
  if (!free.length) return { kind: "full", text: "Both screens are full" };
  return { kind: "mixed", text: `${full.join(", ")} is full. ${free.join(", ")} is free.` };
}

export function validate(date, start, end, price) {
  if (!date || !start || !end) return "Pick a date and both times.";
  if (date < todayStr()) return "Pick today or a later date.";
  if (end <= start) return "End time must be after the start time.";
  if (start < OPEN || end > CLOSE) return `Slots run from ${t12(OPEN)} to ${t12(CLOSE)}.`;
  if (date === todayStr() && start < nowHM()) return "That start time has already passed.";
  if (price !== undefined && !(Number(price) > 0)) return "Enter the booking price in ₹.";
  return "";
}
