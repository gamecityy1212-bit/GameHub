// Page 1: login page logic.
import { DEMO } from "./db.js";
import { login, onUserChange } from "./auth.js";

const $ = id => document.getElementById(id);
if (DEMO) $("demoNote").classList.remove("hidden");
onUserChange(ok => { if (ok) location.replace("home.html"); });

async function go() {
  const id = $("lid").value.trim().toLowerCase(), pw = $("pw").value;
  $("loginErr").textContent = "";
  if (!id || !pw) { $("loginErr").textContent = "Enter your login ID and password."; return; }
  $("loginBtn").disabled = true;
  try { await login(id, pw); location.replace("home.html"); }
  catch (e) { $("loginErr").textContent = e.code === "auth/too-many-requests" ? "Too many attempts. Try again in a few minutes." : "Incorrect login ID or password."; }
  $("loginBtn").disabled = false;
}
$("loginBtn").onclick = go;
["lid", "pw"].forEach(i => $(i).addEventListener("keydown", e => e.key === "Enter" && go()));
