// Data layer: Firebase Firestore, or localStorage demo data until config.js is filled in.
import { firebaseConfig } from "./config.js";
import { todayStr, addDays } from "./slots.js";

export const DEMO = firebaseConfig.apiKey.startsWith("YOUR_");
const CDN = "https://www.gstatic.com/firebasejs/10.12.2";
let fb = null;
export async function getFirebase() {
  if (fb) return fb;
  const [appM, authM, fsM] = await Promise.all([import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-auth.js`), import(`${CDN}/firebase-firestore.js`)]);
  const app = appM.initializeApp(firebaseConfig);
  return (fb = { auth: authM.getAuth(app), db: fsM.getFirestore(app), authM, fsM });
}

/* ----- demo store (localStorage, shared by all pages) ----- */
const KEY = "gamehub_demo", listeners = new Set();
const mk = (i, date, screen, start, end, nickname, price, paid) => ({ id: "d" + i, date, screen, start, end, nickname, price, prepaid: paid === "prepaid",
  paymentStatus: paid, amountReceived: paid === "pending" ? 0 : price, status: "confirmed" });
function demoAll() {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch {}
  const t = todayStr(), y = addDays(t, -1), y2 = addDays(t, -2);
  const seed = [mk(1, y, 1, "10:00", "11:00", "Tanmay", 500, "prepaid"), mk(2, y, 2, "14:00", "15:00", "Raj", 400, "received"),
    mk(3, y2, 1, "18:00", "19:00", "", 600, "received"), mk(4, t, 1, "10:00", "10:30", "Amit", 250, "pending"), mk(5, t, 1, "14:00", "15:00", "", 400, "prepaid"), mk(6, t, 2, "14:00", "15:00", "Neel", 400, "prepaid")];
  demoSave(seed); return seed;
}
const demoSave = l => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} };
const inRange = (l, a, b) => l.filter(x => x.date >= a && x.date <= b);
const notify = () => { const l = demoAll(); listeners.forEach(s => s.cb(inRange(l, s.from, s.to))); };

/* ----- public API ----- */
export async function getRange(from, to) {
  if (DEMO) return inRange(demoAll(), from, to);
  const { db, fsM } = await getFirebase();
  const q = fsM.query(fsM.collection(db, "bookings"), fsM.where("date", ">=", from), fsM.where("date", "<=", to));
  return (await fsM.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
}

// Live updates: cb(list) runs now and again whenever bookings in the range change. Returns an unsubscribe function.
export function watchRange(from, to, cb) {
  if (DEMO) { const s = { from, to, cb }; listeners.add(s); cb(inRange(demoAll(), from, to)); return () => listeners.delete(s); }
  let unsub = () => {}, stopped = false;
  getFirebase().then(({ db, fsM }) => {
    if (stopped) return;
    const q = fsM.query(fsM.collection(db, "bookings"), fsM.where("date", ">=", from), fsM.where("date", "<=", to));
    unsub = fsM.onSnapshot(q, snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
  });
  return () => { stopped = true; unsub(); };
}

export async function addBooking({ date, screen, start, end, nickname, price, prepaid }) {
  const rec = { date, screen, start, end, nickname: nickname || "", price, prepaid, paymentStatus: prepaid ? "prepaid" : "pending", amountReceived: prepaid ? price : 0, status: "confirmed" };
  if (DEMO) { const l = demoAll(); l.push({ id: "d" + Date.now(), ...rec }); demoSave(l); notify(); return; }
  const { auth, db, fsM } = await getFirebase();
  await fsM.addDoc(fsM.collection(db, "bookings"), { ...rec, uid: auth.currentUser.uid, createdAt: fsM.serverTimestamp() });
}

export async function markReceived(id, amount) {
  if (!(Number(amount) > 0)) throw new Error("Enter an amount greater than zero.");
  if (DEMO) {
    const l = demoAll(), b = l.find(x => x.id === id);
    if (!b) throw new Error("Booking not found.");
    const next = (Number(b.amountReceived) || 0) + Number(amount);
    if (next > b.price) throw new Error("Amount is more than the remaining balance.");
    Object.assign(b, { paymentStatus: next === b.price ? "received" : "pending", amountReceived: next });
    demoSave(l); notify(); return;
  }
  const { db, fsM } = await getFirebase(), ref = fsM.doc(db, "bookings", id);
  await fsM.runTransaction(db, async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists()) throw new Error("Booking not found.");
    const booking = snap.data(), price = Number(booking.price), next = (Number(booking.amountReceived) || 0) + Number(amount);
    if (next > price) throw new Error("Amount is more than the remaining balance.");
    transaction.update(ref, { paymentStatus: next === price ? "received" : "pending", amountReceived: next, receivedAt: fsM.serverTimestamp() });
  });
}

export async function deleteBooking(id) {
  if (DEMO) {
    const remaining = demoAll().filter(b => b.id !== id);
    demoSave(remaining); notify(); return;
  }
  const { db, fsM } = await getFirebase();
  await fsM.deleteDoc(fsM.doc(db, "bookings", id));
}
