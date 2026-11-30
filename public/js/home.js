// Page 2: slot check, booking, yesterday / today / pending cards.
import { requireLogin } from "./auth.js";
import { getRange, watchRange, addBooking, markReceived, deleteBooking } from "./db.js";
import { SCREENS } from "./config.js";
import { todayStr, addDays, t12, dateLabel, inr, esc, profit, pendingOf, remainingOf, receivedOf, availability, summarize, validate } from "./slots.js";

const $ = id => document.getElementById(id);
await requireLogin();
const today = todayStr(), yday = addDays(today, -1);
$("date").value = today; $("date").min = today;
$("midnight").onchange = () => { $("end").disabled = $("midnight").checked; };
const endTime = () => $("midnight").checked ? "24:00" : $("end").value;

function paymentLabel(booking) {
  if (booking.paymentStatus === "received") return "Paid";
  if (booking.paymentStatus === "prepaid" || booking.prepaid === true) return "Prepaid";
  return "Payment pending";
}

function renderTodaySchedule(bookings) {
  // A booking occupies a screen whether or not it has been prepaid.
  const confirmed = bookings.filter(b => b.status !== "cancelled").sort((a, b) =>
    a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  $("todayScheduleDate").textContent = `Booked on ${dateLabel(today)}`;
  $("todaySchedule").innerHTML = SCREENS.map(screen => {
    const screenBookings = confirmed.filter(b => b.screen === screen.id);
    const rows = screenBookings.length ? screenBookings.map(b => {
      const price = Number(b.price) > 0 ? inr(b.price) : "Not recorded";
      const payment = paymentLabel(b);
      const paymentClass = payment === "Payment pending" ? "pending" : "paid";
      return `<li class="schedule-item"><div><strong>${t12(b.start)} to ${t12(b.end)}</strong><span>${esc(b.nickname || "No nickname")}</span></div><small>Booking price: ${price} &middot; <em class="${paymentClass}">${payment}</em></small><button class="mini delete-booking" data-delete-id="${esc(b.id)}">Delete</button></li>`;
    }).join("") : '<li class="empty">No bookings yet.</li>';
    return `<div class="schedule-screen"><h3>${esc(screen.name)}</h3><ul>${rows}</ul></div>`;
  }).join("");
}

function renderPendingPayments(bookings) {
  $("pendingList").innerHTML = bookings.length ? bookings.map(b => {
    const remaining = remainingOf(b), received = receivedOf(b);
    return `<li><div>${esc(SCREENS.find(s => s.id === b.screen)?.name)} &middot; ${dateLabel(b.date)}, ${t12(b.start)} to ${t12(b.end)}<small>${esc(b.nickname || "No nickname")} &middot; price ${inr(b.price)} &middot; ${inr(received)} received &middot; ${inr(remaining)} remaining</small></div><div class="recv"><input type="number" min="1" max="${remaining}" id="amt-${b.id}" value="${remaining}" aria-label="Payment amount"><button class="mini" data-id="${b.id}">Add payment</button></div></li>`;
  }).join("") : '<p class="empty">No unpaid bookings waiting.</p>';
}

/* ----- profit cards + pending payments (live) ----- */
watchRange(addDays(today, -30), today, list => {
  const y = list.filter(b => b.date === yday), t = list.filter(b => b.date === today), py = profit(y);
  $("ydayAmt").textContent = inr(py);
  $("ydayNote").textContent = `${dateLabel(yday)}` + (py ? "" : " · No payments recorded");
  $("todayAmt").textContent = inr(profit(t));
  const pt = pendingOf(t); $("pendAmt").textContent = pt.length ? `${pt.length} · ${inr(pt.reduce((s, b) => s + b.price, 0))}` : "None";
  // Collect pending payments as soon as their booking is made; do not wait for the slot to end.
  const due = pendingOf(list).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const outstanding = pt.reduce((sum, booking) => sum + remainingOf(booking), 0);
  $("pendAmt").textContent = pt.length ? `${pt.length} pending - ${inr(outstanding)}` : "None";
  $("pendingList").innerHTML = due.length ? due.map(b => `<li><div>${esc(SCREENS.find(s => s.id === b.screen)?.name)} · ${dateLabel(b.date)}, ${t12(b.start)} to ${t12(b.end)}<small>${esc(b.nickname || "No nickname")} · price ${inr(b.price)}</small></div>
    <div class="recv"><input type="number" min="0" id="amt-${b.id}" value="${b.price}" aria-label="Amount received"><button class="mini" data-id="${b.id}">Mark received</button></div></li>`).join("")
    : '<p class="empty">No unpaid bookings waiting.</p>';
  renderPendingPayments(due);
  renderTodaySchedule(t);
});
$("todaySchedule").onclick = async e => {
  const id = e.target.dataset.deleteId; if (!id) return;
  if (!confirm("Delete this booking? This cannot be undone.")) return;
  e.target.disabled = true;
  try { await deleteBooking(id); }
  catch { e.target.disabled = false; alert("Could not delete this booking. Please try again."); }
};
$("pendingList").onclick = async e => {
  const id = e.target.dataset.id; if (!id) return;
  const amt = Number($("amt-" + id).value); if (!(amt > 0)) return;
  e.target.disabled = true;
  try { await markReceived(id, amt); }
  catch (error) { e.target.disabled = false; alert(error.message || "Could not add this payment."); }
};

/* ----- slot check ----- */
async function check() {
  const date = $("date").value, start = $("start").value, end = endTime(), price = $("price").value;
  const msg = validate(date, start, end, price); $("formErr").textContent = msg; $("result").innerHTML = "";
  if (msg) return;
  $("checkBtn").disabled = true;
  try {
    const results = availability(await getRange(date, date), start, end), sum = summarize(results), range = `${dateLabel(date)}, ${t12(start)} to ${t12(end)}`;
    $("result").innerHTML = `<div class="summary ${sum.kind}">${esc(sum.text)}</div><div class="cards">${results.map(r => `
      <div class="card ${r.free ? "ok" : "full"}"><h3>${esc(r.screen.name)}</h3><div class="state">${r.free ? "Open" : "Full in this time period"}</div>
      <small>${r.free ? esc(range) : "Booked " + r.clashes.map(c => t12(c.start) + " to " + t12(c.end)).join(", ")}</small>
      ${r.free ? `<button class="book" data-screen="${r.screen.id}">Book ${esc(r.screen.name)}</button>` : ""}</div>`).join("")}</div>`;
    $("result").querySelectorAll(".book").forEach(btn => btn.onclick = async () => {
      btn.disabled = true; const screen = Number(btn.dataset.screen);
      const fresh = availability(await getRange(date, date), start, end).find(r => r.screen.id === screen);
      if (!fresh.free) return check();   // someone booked it meanwhile
      const prepaid = $("prepaid").checked;
      await addBooking({ date, screen, start, end, nickname: $("nickname").value.trim(), price: Number(price), prepaid });
      $("result").innerHTML = `<div class="summary ok">${esc(SCREENS.find(s => s.id === screen).name)} booked: ${esc(range)}. ${prepaid ? inr(price) + " counted as received." : "Payment pending."}</div>`;
    });
  } catch { $("formErr").textContent = "Could not reach the database. Check your connection and try again."; }
  $("checkBtn").disabled = false;
}
$("checkBtn").onclick = check;
$("date").onchange = () => { $("result").innerHTML = ""; };
