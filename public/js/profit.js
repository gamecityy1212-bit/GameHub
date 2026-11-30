// Page 3: Profit History calendar (live), month summary, daily breakdown.
import { requireLogin } from "./auth.js";
import { watchRange, markReceived } from "./db.js";
import { SCREENS } from "./config.js";
import { todayStr, addDays, t12, dateLabel, inr, esc, profit, pendingOf, remainingOf, receivedOf, byDate } from "./slots.js";

const $ = id => document.getElementById(id);
await requireLogin();
const today = todayStr(), yday = addDays(today, -1), p2 = n => String(n).padStart(2, "0");
const wanted = new URLSearchParams(location.search).get("date");
let sel = /^\d{4}-\d{2}-\d{2}$/.test(wanted || "") ? wanted : yday;       // yesterday by default
let y = +sel.slice(0, 4), m = +sel.slice(5, 7) - 1, data = [], unsub = null;
const curY = +today.slice(0, 4), curM = +today.slice(5, 7) - 1;

function load() {
  unsub?.();
  unsub = watchRange(`${y}-${p2(m + 1)}-01`, `${y}-${p2(m + 1)}-${p2(new Date(y, m + 1, 0).getDate())}`, list => { data = list; render(); });
}

function renderDayPayments(list) {
  $("dayRows").innerHTML = list.length ? list.map(b => {
    const remaining = remainingOf(b), received = receivedOf(b);
    const paymentDetail = `${inr(received)} received${remaining ? ` &middot; ${inr(remaining)} remaining` : ""}`;
    const action = b.paymentStatus === "pending" && remaining
      ? `<div class="recv"><input type="number" min="1" max="${remaining}" id="amt-${b.id}" value="${remaining}" aria-label="Payment amount"><button class="mini" data-id="${b.id}">Add payment</button></div>`
      : `<span class="ok-amt">${inr(received)}</span>`;
    return `<li><div><b>${esc(SCREENS.find(s => s.id === b.screen)?.name)}</b> &middot; ${t12(b.start)} to ${t12(b.end)}<small>${esc(b.nickname || "No nickname")} &middot; price ${inr(b.price)} &middot; ${paymentDetail}</small></div>${action}</li>`;
  }).join("") : '<p class="empty">No bookings on this date.</p>';
}

function render() {
  $("monthLabel").textContent = new Date(y, m, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  $("nextBtn").disabled = y > curY || (y === curY && m >= curM);
  const map = byDate(data), days = new Date(y, m + 1, 0).getDate(), pad = new Date(y, m, 1).getDay();
  let html = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<div class="dow">${d}</div>`).join("") + '<div class="day blank"></div>'.repeat(pad);
  const totals = [];
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${p2(m + 1)}-${p2(d)}`, bs = map[ds] || [], p = profit(bs); if (p > 0) totals.push([ds, p]);
    html += `<button class="day${p ? " has" : ""}${ds === yday ? " yday" : ""}${ds === sel ? " sel" : ""}" data-d="${ds}"${ds > today ? " disabled" : ""}>
      <span class="n">${d}</span>${pendingOf(bs).length ? '<i class="dot" title="Unpaid bookings"></i>' : ""}${p ? `<span class="amt">${inr(p)}</span>` : ""}</button>`;
  }
  $("cal").innerHTML = html;

  const total = totals.reduce((s, t) => s + t[1], 0), best = totals.reduce((a, t) => (t[1] > (a?.[1] || 0) ? t : a), null);
  $("sMonth").textContent = inr(total); $("sDays").textContent = totals.length;
  $("sBest").textContent = best ? `${inr(best[1])} (${dateLabel(best[0])})` : "None";
  $("sAvg").textContent = totals.length ? inr(Math.round(total / totals.length)) : inr(0);
  $("sBook").textContent = data.filter(b => b.status !== "cancelled").length;

  const list = (map[sel] || []).filter(b => b.status !== "cancelled").sort((a, b) => a.start.localeCompare(b.start));
  $("dayTitle").textContent = "Daily breakdown: " + dateLabel(sel) + (sel === yday ? " (yesterday)" : "");
  $("dayRows").innerHTML = list.length ? list.map(b => `<li><div><b>${esc(SCREENS.find(s => s.id === b.screen)?.name)}</b> · ${t12(b.start)} to ${t12(b.end)}<small>${esc(b.nickname || "No nickname")} · price ${inr(b.price)} · ${b.paymentStatus}</small></div>
    ${b.paymentStatus === "pending" ? `<div class="recv"><input type="number" min="0" id="amt-${b.id}" value="${b.price}" aria-label="Amount received"><button class="mini" data-id="${b.id}">Mark received</button></div>` : `<span class="ok-amt">${inr(b.amountReceived)}</span>`}</li>`).join("")
    : '<p class="empty">No bookings on this date.</p>';
  renderDayPayments(list);
  $("dayTotal").textContent = "Profit on this day: " + inr(profit(list));
}

$("cal").onclick = e => { const b = e.target.closest(".day[data-d]"); if (b) { sel = b.dataset.d; $("pickDate").value = sel; render(); } };
$("prevBtn").onclick = () => { m--; if (m < 0) { m = 11; y--; } load(); };
$("nextBtn").onclick = () => { m++; if (m > 11) { m = 0; y++; } load(); };
$("pickDate").max = today; $("pickDate").value = sel;
$("pickDate").onchange = e => { if (!e.target.value) return; sel = e.target.value; y = +sel.slice(0, 4); m = +sel.slice(5, 7) - 1; load(); };
$("dayRows").onclick = async e => { const id = e.target.dataset.id; if (!id) return; const amount = Number($("amt-" + id).value); if (!(amount > 0)) return; e.target.disabled = true; try { await markReceived(id, amount); } catch (error) { e.target.disabled = false; alert(error.message || "Could not add this payment."); } };
load();
