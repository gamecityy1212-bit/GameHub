// Login / logout only (no sign-up). Add users in Firebase console > Authentication.
import { DEMO, getFirebase } from "./db.js";
import { EMAIL_DOMAIN } from "./config.js";

const DEMO_FLAG = "gamehub_demo_user";

export async function login(id, password) {
  if (DEMO) { if (id !== "player1" || password !== "demo123") throw { code: "auth/invalid-credential" }; sessionStorage.setItem(DEMO_FLAG, "1"); return; }
  const { auth, authM } = await getFirebase();
  const email = id.includes("@") ? id : id + EMAIL_DOMAIN;
  await authM.signInWithEmailAndPassword(auth, email, password);
}
export async function logout() {
  if (DEMO) { sessionStorage.removeItem(DEMO_FLAG); return; }
  const { auth, authM } = await getFirebase(); await authM.signOut(auth);
}
export async function onUserChange(cb) {
  if (DEMO) { cb(!!sessionStorage.getItem(DEMO_FLAG)); return; }
  const { auth, authM } = await getFirebase(); authM.onAuthStateChanged(auth, u => cb(!!u));
}

// For Home and Profit pages: send to login if signed out, wire the Log out button.
export function requireLogin() {
  document.getElementById("logoutBtn")?.addEventListener("click", async () => { await logout(); location.replace("index.html"); });
  return new Promise(res => onUserChange(ok => ok ? res() : location.replace("index.html")));
}
