import { auth, db } from "./firebase-config.js";
import { signInAnonymously, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { collection, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, writeBatch, serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { SEED, CATS, ACCOMP, INFO } from "./menu-data.js";

const root = document.getElementById("app");
const P = new URLSearchParams(location.search);
const TABLE = P.get("table");
const FCFA = n => new Intl.NumberFormat("fr-FR").format(n) + " FCFA";
const ms = t => t && t.toMillis ? t.toMillis() : Date.now();
const nice = id => id.replace("-", " ");
const baseUrl = () => location.origin + location.pathname.replace(/index\.html$/, "");
const BRAND = INFO.nom;
let unsubs = [];

// Création d'éléments SANS innerHTML : tout le texte passe par textContent (anti-XSS)
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
function show(...n) { unsubs.forEach(f => f()); unsubs = []; root.replaceChildren(...n); }
function listen(q, cb) { unsubs.push(onSnapshot(q, cb, e => toast(err(e)))); }
function toast(m) { const t = document.getElementById("toast"); t.textContent = m; t.style.display = "block"; setTimeout(() => t.style.display = "none", 4000); }
function err(e) {
  const c = e.code || "";
  if (c.includes("permission")) return "Action refusée. Vérifiez que le plat est disponible ou attendez quelques secondes.";
  if (c.includes("wrong-password") || c.includes("invalid-credential") || c.includes("user-not-found")) return "Email ou mot de passe incorrect.";
  if (c.includes("network")) return "Pas de connexion internet. Réessayez.";
  return "Une erreur est survenue. Réessayez.";
}
const header = (title, right) => h("header", {}, h("b", {}, title), right || "");
const logoutBtn = () => h("button", { class: "btn sm dark", onclick: () => { localStorage.removeItem("loginAt"); signOut(auth); } }, "Déconnexion");
const safeImg = u => /^https:\/\//.test(u || "") ? h("img", { src: u, alt: "", loading: "lazy" }) : h("div", { class: "ph" });

// ---------- Menu : tri, affichage, navigation par catégorie ----------
function sortMenu(menu) {
  return [...menu].sort((a, b) => {
    const ia = CATS.indexOf(a.cat), ib = CATS.indexOf(b.cat);
    return ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)) || ((a.id.length === 4 ? 0 : 1) - (b.id.length === 4 ? 0 : 1)) || (a.id < b.id ? -1 : 1);
  });
}
function menuNodes(menu, cart, cb) {
  const out = []; let last = null;
  for (const m of sortMenu(menu)) {
    if (m.cat !== last) { out.push(h("h2", {}, m.cat)); last = m.cat; }
    out.push(h("div", { class: "card item" + (m.dispo ? "" : " off") },
      m.photo ? safeImg(m.photo) : null,
      h("div", { class: "i" }, h("b", {}, m.nom), m.desc ? h("div", { class: "mut" }, m.desc) : null, h("div", { class: "prix" }, FCFA(m.prix)), m.dispo ? null : h("b", {}, "TERMINÉ")),
      cart && m.dispo ? h("div", { class: "qty" },
        h("button", { onclick: () => { cart[m.id] = Math.max(0, (cart[m.id] || 0) - 1); cb(); } }, "−"),
        h("b", {}, cart[m.id] || 0),
        h("button", { onclick: () => { cart[m.id] = Math.min(20, (cart[m.id] || 0) + 1); cb(); } }, "+")) : null));
  }
  return out;
}
function browser(cart, onCart) {
  let menu = [], sel = "";
  const pick = h("select", { class: "inp", onchange: () => { sel = pick.value; draw(); } });
  const list = h("div", {}, h("div", { class: "skel" }), h("div", { class: "skel" }));
  const draw = () => list.replaceChildren(...menuNodes(menu.filter(m => !sel || m.cat === sel), cart, () => { draw(); if (onCart) onCart(); }));
  return {
    el: h("div", {}, pick, list),
    set(m) {
      menu = m;
      const cats = CATS.filter(c => m.some(x => x.cat === c)).concat([...new Set(m.map(x => x.cat))].filter(c => !CATS.includes(c)));
      pick.replaceChildren(h("option", { value: "" }, "Toutes les catégories"), ...cats.map(c => h("option", { value: c }, c)));
      pick.value = cats.includes(sel) ? sel : ""; sel = pick.value; draw();
    }
  };
}

// ================= VISITEUR (sans QR Code) : infos + menu en lecture seule =================
function visitorHome() {
  show(header(BRAND), h("main", {},
    h("div", { class: "card hero" }, h("h2", {}, INFO.nom), h("b", {}, INFO.slogan), h("div", { class: "mut" }, INFO.adresse)),
    h("a", { class: "btn", href: "tel:" + INFO.tel }, "📞 Réserver : " + INFO.telAff),
    h("button", { class: "btn dark", onclick: visitorMenu }, "Voir le menu"),
    h("h2", {}, "Horaires"),
    h("div", { class: "card" }, INFO.horaires.map(([j, hh]) => h("div", { class: "row" }, h("span", {}, j), h("b", {}, hh)))),
    h("div", { class: "card mut" }, "Vous êtes au restaurant ? Scannez le QR Code posé sur votre table pour commander. Facebook : " + INFO.facebook),
    h("a", { class: "mut", href: "?staff" }, "Accès personnel")));
}
function visitorMenu() {
  const br = browser(null);
  show(header(BRAND, h("button", { class: "btn sm dark", onclick: visitorHome }, "Retour")), h("main", {}, h("h2", {}, "Notre menu"), br.el));
  listen(collection(db, "menu"), s => br.set(s.docs.map(d => ({ id: d.id, ...d.data() }))));
}

// ================= CLIENT & SERVEUR : prise de commande =================
function orderScreen(table, staffMode, back) {
  let cart = {}, menu = [];
  const nameIn = h("input", { class: "inp", placeholder: "Votre nom (ex : Jean)", maxlength: 30 });
  const noteIn = h("input", { class: "inp", placeholder: "Accompagnement / remarque (facultatif)", maxlength: 100 });
  const chips = h("div", { class: "chips" }, ACCOMP.map(a => h("button", { class: "chip", onclick: () => { const v = noteIn.value ? noteIn.value + ", " + a : a; noteIn.value = v.slice(0, 100); } }, a)));
  const bar = h("div", { class: "cartbar" });
  const total = () => menu.reduce((s, m) => s + (cart[m.id] || 0) * m.prix, 0);
  const upd = () => {
    const n = Object.values(cart).reduce((a, b) => a + b, 0);
    bar.replaceChildren(h("div", { class: "mut" }, n + " article(s) · " + FCFA(total()) + " (le prix final est calculé par le système)"),
      h("button", { class: "btn", onclick: send }, "Envoyer ma commande"));
  };
  const br = browser(cart, upd);
  async function send() {
    const name = nameIn.value.trim(), note = noteIn.value.trim();
    if (name.length < 2 || name.length > 30 || /[<>]/.test(name + note)) return toast("Écrivez votre nom (2 à 30 lettres, sans < ou >).");
    const lines = menu.filter(m => cart[m.id] > 0 && m.dispo);
    if (!lines.length) return toast("Ajoutez au moins un plat.");
    if (lines.length > 7) return toast("Maximum 7 plats différents par commande. Faites une 2e commande dans 1 minute.");
    // ANTI-TRICHE PRIX : on n'envoie QUE l'identifiant du plat et la quantité. Le prix est relu dans la base de
    // données (menu) par les règles Firestore, qui REJETTENT la commande si le total ou un prix ne correspond pas.
    const items = lines.map(m => ({ id: m.id, nom: m.nom, qty: cart[m.id] }));
    const fl = lines.map(m => ({ id: m.id, nom: m.nom, qty: cart[m.id], prix: m.prix }));
    const oref = doc(collection(db, "orders"));
    const b = writeBatch(db);
    b.set(doc(db, "limits", table), { last: serverTimestamp() }); // anti-spam : 1 commande / 40 s / table
    b.set(oref, { uid: auth.currentUser.uid, table, name, note, items, status: "recue", createdAt: serverTimestamp(), by: staffMode ? "serveur" : "client" });
    b.set(doc(db, "finance", oref.id), { table, total: total(), lines: fl, createdAt: serverTimestamp() });
    try {
      await b.commit();
      if (staffMode) { toast("Commande envoyée en cuisine."); back(); } else { localStorage.setItem("order_" + table, oref.id); track(table, oref.id); }
    } catch (e) { toast(err(e)); }
  }
  show(header(BRAND, staffMode ? h("button", { class: "btn sm dark", onclick: back }, "Retour") : ""),
    h("main", {}, h("h2", {}, "Vous êtes à la " + nice(table)), nameIn, noteIn, chips, br.el), bar);
  upd();
  listen(collection(db, "menu"), s => { menu = s.docs.map(d => ({ id: d.id, ...d.data() })); br.set(menu); upd(); });
}

function track(table, id) {
  const st = h("div", { class: "status" }, "Chargement…");
  const lab = { recue: "✅ Commande reçue", cuisine: "👨‍🍳 En cuisine", prete: "🍽️ Prête, le serveur arrive", servie: "Bon appétit ! 🎉" };
  show(header(BRAND), h("main", {}, h("h2", {}, nice(table)), h("div", { class: "card" }, st),
    h("button", { class: "btn red", onclick: async () => { try { await setDoc(doc(db, "appels", table), { table, at: serverTimestamp() }); toast("Le serveur a été prévenu."); } catch (e) { toast(err(e)); } } }, "🔔 Appeler le serveur"),
    h("button", { class: "btn dark", onclick: () => { localStorage.removeItem("order_" + table); orderScreen(table, false); } }, "Nouvelle commande")));
  unsubs.push(onSnapshot(doc(db, "orders", id), s => { if (s.exists()) st.textContent = lab[s.data().status] || "…"; }, e => toast(err(e))));
}

function clientHome() {
  if (!/^Table-\d{1,2}$/.test(TABLE)) return show(h("main", {}, h("div", { class: "card" }, "Lien invalide. Scannez le QR Code posé sur votre table.")));
  const id = localStorage.getItem("order_" + TABLE);
  id ? track(TABLE, id) : orderScreen(TABLE, false);
}

// ================= CONNEXION PERSONNEL =================
function login() {
  const em = h("input", { class: "inp", type: "email", placeholder: "Email", autocomplete: "username" });
  const pw = h("input", { class: "inp", type: "password", placeholder: "Mot de passe (8 caractères min.)", autocomplete: "current-password" });
  show(header("Connexion personnel"), h("main", {}, h("h2", {}, "Connexion du personnel"), em, pw,
    h("button", { class: "btn", onclick: async () => {
      if (pw.value.length < 8) return toast("Le mot de passe doit avoir au moins 8 caractères.");
      try { await signInWithEmailAndPassword(auth, em.value.trim(), pw.value); localStorage.setItem("loginAt", Date.now()); } catch (e) { toast(err(e)); }
    } }, "Se connecter"), h("a", { class: "mut", href: "./" }, "← Retour au site")));
}

async function route(user) {
  const s = await getDoc(doc(db, "users", user.uid));
  const role = s.exists() ? s.data().role : null;
  if (role === "serveur") return serveur();
  if (role === "cuisinier") return cuisine();
  if (role === "admin") return P.has("table") ? clientHome() : admin();
  toast("Ce compte n'a pas de rôle. Contactez le patron."); signOut(auth);
}

// ================= SERVEUR =================
function serveur() {
  let tables = [], orders = [], calls = [], sel = null;
  const out = h("main", {});
  const draw = () => {
    const grid = h("div", { class: "grid" }, tables.map(t => {
      const o = orders.filter(x => x.table === t);
      const cl = calls.includes(t) ? "appel" : o.some(x => x.status === "prete") ? "prete" : o.length ? "cours" : "libre";
      return h("button", { class: "tb " + cl, onclick: () => { sel = t; draw(); } }, nice(t));
    }));
    const kids = [h("h2", {}, "Tables"), grid];
    if (sel) {
      kids.push(h("h2", {}, nice(sel)));
      if (calls.includes(sel)) kids.push(h("button", { class: "btn red", onclick: () => deleteDoc(doc(db, "appels", sel)) }, "Appel traité"));
      orders.filter(x => x.table === sel).forEach(o => kids.push(h("div", { class: "card" }, h("b", {}, o.name + " — " + ({ recue: "Reçue", cuisine: "En cuisine", prete: "PRÊTE" }[o.status])),
        o.items.map(i => h("div", {}, i.qty + " × " + i.nom)), o.note ? h("div", { class: "mut" }, "Note : " + o.note) : null,
        h("button", { class: "btn green", onclick: () => updateDoc(doc(db, "orders", o.id), { status: "servie", servedAt: serverTimestamp() }).catch(e => toast(err(e))) }, "J'ai servi"))));
      kids.push(h("button", { class: "btn dark", onclick: () => orderScreen(sel, true, serveur) }, "Nouvelle commande pour ce client"));
    }
    out.replaceChildren(...kids);
  };
  show(header("Serveur", logoutBtn()), out);
  listen(collection(db, "tables"), s => { tables = s.docs.map(d => d.id).sort((a, b) => parseInt(a.slice(6)) - parseInt(b.slice(6))); draw(); });
  listen(query(collection(db, "orders"), where("status", "in", ["recue", "cuisine", "prete"])), s => { orders = s.docs.map(d => ({ id: d.id, ...d.data() })); draw(); });
  listen(collection(db, "appels"), s => { calls = s.docs.map(d => d.id); draw(); });
}

// ================= CUISINIER (aucun prix affiché) =================
function cuisine() {
  let orders = [], menu = [], fq = "";
  const ob = h("div", {}), lb = h("div", {});
  const q = h("input", { class: "inp", placeholder: "Chercher un plat…", oninput: () => { fq = q.value.toLowerCase(); fillMenu(); } });
  const fillOrders = () => {
    const now = Date.now();
    ob.replaceChildren(h("h2", {}, "Commandes (" + orders.length + ")"), ...[...orders].sort((a, b) => ms(a.createdAt) - ms(b.createdAt)).map(o => {
      const min = Math.floor((now - ms(o.createdAt)) / 60000), urg = min >= 20;
      return h("div", { class: "card" + (urg ? " urgent" : "") },
        h("b", {}, nice(o.table) + " · " + o.name + (urg ? "  ⚠️ PRIORITAIRE" : "")), h("div", { class: "mut" }, "Il y a " + min + " min"),
        o.items.map(i => h("div", {}, i.qty + " × " + i.nom)), o.note ? h("div", {}, "📝 " + o.note) : null,
        o.status === "recue"
          ? h("button", { class: "btn", onclick: () => updateDoc(doc(db, "orders", o.id), { status: "cuisine", startedAt: serverTimestamp() }).catch(e => toast(err(e))) }, "Commencer")
          : h("button", { class: "btn green", onclick: () => updateDoc(doc(db, "orders", o.id), { status: "prete", readyAt: serverTimestamp() }).catch(e => toast(err(e))) }, "Plat prêt"));
    }));
  };
  const fillMenu = () => lb.replaceChildren(...sortMenu(menu).filter(m => m.nom.toLowerCase().includes(fq)).map(m => h("div", { class: "card item" }, h("div", { class: "i" }, h("b", {}, m.nom)),
    h("button", { class: "btn sm " + (m.dispo ? "red" : "green"), onclick: () => updateDoc(doc(db, "menu", m.id), { dispo: !m.dispo }).catch(e => toast(err(e))) }, m.dispo ? "Signaler Terminé" : "De nouveau disponible"))));
  show(header("Cuisine", logoutBtn()), h("main", { class: "kitchen" }, ob, h("h2", {}, "Disponibilité des plats"), q, lb));
  listen(query(collection(db, "orders"), where("status", "in", ["recue", "cuisine"])), s => { orders = s.docs.map(d => ({ id: d.id, ...d.data() })); fillOrders(); });
  listen(collection(db, "menu"), s => { menu = s.docs.map(d => ({ id: d.id, ...d.data() })); fillMenu(); });
  const iv = setInterval(fillOrders, 30000); unsubs.push(() => clearInterval(iv));
}

// ================= QR CODE (fond blanc + marge obligatoire pour être scannable) =================
function qrCanvas(t) {
  if (typeof QRCode === "undefined") { toast("Le générateur de QR Code n'a pas chargé. Vérifiez internet."); return null; }
  const box = h("div", { style: "position:absolute;left:-9999px" }); document.body.append(box);
  const q = new QRCode(box, { text: baseUrl() + "?table=" + t, width: 200, height: 200, correctLevel: QRCode.CorrectLevel.M });
  const m = q._oQRCode, n = m.getModuleCount(), cell = 16, pad = cell * 4, size = n * cell + pad * 2;
  const c = document.createElement("canvas"); c.width = size; c.height = size + 130;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#000";
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (m.isDark(r, k)) x.fillRect(pad + k * cell, pad + r * cell, cell, cell);
  x.textAlign = "center"; x.font = "bold 52px Arial"; x.fillText(nice(t), size / 2, size + 25);
  x.font = "28px Arial"; x.fillStyle = "#FF6B00"; x.fillText("Scannez pour commander", size / 2, size + 75);
  x.fillStyle = "#000"; x.font = "bold 26px Arial"; x.fillText(BRAND, size / 2, size + 112);
  box.remove(); return c;
}
function qrDialog(t) {
  const c = qrCanvas(t); if (!c) return;
  const url = baseUrl() + "?table=" + t;
  const m = h("div", { class: "modal" }, h("div", { class: "card", style: "text-align:center" },
    h("img", { src: c.toDataURL("image/png"), alt: "QR " + t, style: "width:100%;max-width:340px;background:#fff" }),
    h("div", { class: "mut", style: "word-break:break-all" }, url),
    h("button", { class: "btn", onclick: () => c.toBlob(b => { const a = h("a", { href: URL.createObjectURL(b), download: "QR-" + t + ".png" }); document.body.append(a); a.click(); a.remove(); }) }, "Télécharger l'image"),
    h("div", { class: "mut" }, "Si rien ne se télécharge : appuyez longuement sur l'image, puis « Télécharger l'image »."),
    h("a", { class: "btn dark", href: url, target: "_blank", rel: "noopener" }, "Tester le lien"),
    h("button", { class: "btn grey", onclick: () => m.remove() }, "Fermer")));
  document.body.append(m);
}

// ================= PATRON / ADMIN =================
async function importSeed() {
  if (!confirm("Importer le menu complet de " + BRAND + " ? Les plats déjà importés reprendront leurs prix d'origine.")) return;
  const rows = SEED.trim().split("\n").map(l => l.split("|"));
  try {
    for (let i = 0; i < rows.length; i += 30) {
      const b = writeBatch(db);
      rows.slice(i, i + 30).forEach(([cat, nom, prix, desc], j) => b.set(doc(db, "menu", "m" + String(i + j + 1).padStart(3, "0")), { nom, prix: parseInt(prix, 10), cat, photo: "", dispo: true, desc: desc || "" }));
      await b.commit();
    }
    toast("Menu importé : " + rows.length + " plats.");
  } catch (e) { toast(err(e)); }
}

function admin() {
  let tab = "dash", fin = [], ord = [], menu = [], tables = [], mf = "";
  const out = h("main", {});
  const tabs = h("div", { class: "tabs" });
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const w0 = new Date(d0); w0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7));
  const draw = () => {
    tabs.replaceChildren(...[["dash", "Tableau de bord"], ["menu", "Menu"], ["tables", "Tables / QR"]].map(([k, l]) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; draw(); } }, l)));
    out.replaceChildren(tabs, tab === "dash" ? dash() : tab === "menu" ? menuTab() : tablesTab());
  };
  function dash() {
    const today = fin.filter(f => ms(f.createdAt) >= d0.getTime());
    const sum = a => a.reduce((s, f) => s + f.total, 0);
    const cnt = {}; fin.forEach(f => f.lines.forEach(l => cnt[l.nom] = (cnt[l.nom] || 0) + l.qty));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5), max = top[0] ? top[0][1] : 1;
    const done = ord.filter(o => o.readyAt && ms(o.readyAt) >= d0.getTime());
    const avg = done.length ? Math.round(done.reduce((s, o) => s + (ms(o.readyAt) - ms(o.createdAt)), 0) / done.length / 60000) : 0;
    const clients = new Set(ord.filter(o => ms(o.createdAt) >= d0.getTime()).map(o => o.name.toLowerCase())).size;
    const resume = `📊 ${BRAND} — ${d0.toLocaleDateString("fr-FR")}\nEncaissé aujourd'hui : ${FCFA(sum(today))}\nCommandes : ${today.length}\nClients : ${clients}\nPlat le plus vendu (semaine) : ${top[0] ? top[0][0] : "—"}\nAttente moyenne : ${avg} min\nCette semaine : ${FCFA(sum(fin))}`;
    return h("div", {}, h("div", { class: "stats" },
      h("div", { class: "card stat" }, "Aujourd'hui", h("b", {}, FCFA(sum(today)))), h("div", { class: "card stat" }, "Cette semaine", h("b", {}, FCFA(sum(fin)))),
      h("div", { class: "card stat" }, "Commandes", h("b", {}, today.length)), h("div", { class: "card stat" }, "Clients", h("b", {}, clients)),
      h("div", { class: "card stat" }, "Attente moyenne", h("b", {}, avg + " min"))),
      h("h2", {}, "Plats les plus vendus (semaine)"),
      ...top.map(([n, q]) => h("div", {}, h("div", {}, n + " : " + q), h("div", { class: "bar", style: "width:" + Math.round(q / max * 100) + "%" }))),
      h("button", { class: "btn", onclick: () => navigator.clipboard.writeText(resume).then(() => toast("Résumé copié, collez-le dans WhatsApp.")) }, "Résumé de la journée"));
  }
  function menuTab() {
    const nom = h("input", { class: "inp", placeholder: "Nom du plat", maxlength: 40 }), prix = h("input", { class: "inp", type: "number", placeholder: "Prix en FCFA" });
    const cat = h("input", { class: "inp", placeholder: "Catégorie (ex : Poulets)", maxlength: 30, list: "cats" }), dsc = h("input", { class: "inp", placeholder: "Description / ingrédients (facultatif)", maxlength: 200 });
    const ph = h("input", { class: "inp", placeholder: "Lien https de la photo (facultatif)" });
    const wrap = p => p.catch(e => toast(err(e)));
    const lb = h("div", {});
    const fill = () => lb.replaceChildren(...sortMenu(menu).filter(m => m.nom.toLowerCase().includes(mf)).map(m => h("div", { class: "card item" },
      h("div", { class: "i" }, h("b", {}, m.nom), h("div", { class: "mut" }, m.cat), h("div", { class: "prix" }, FCFA(m.prix))),
      h("button", { class: "btn sm dark", onclick: () => { const v = parseInt(prompt("Nouveau prix en FCFA", m.prix), 10); if (v > 0) wrap(updateDoc(doc(db, "menu", m.id), { prix: v })); } }, "Prix"),
      h("button", { class: "btn sm " + (m.dispo ? "green" : "grey"), onclick: () => wrap(updateDoc(doc(db, "menu", m.id), { dispo: !m.dispo })) }, m.dispo ? "Actif" : "Off"),
      h("button", { class: "btn sm red", onclick: () => confirm("Supprimer " + m.nom + " ?") && wrap(deleteDoc(doc(db, "menu", m.id))) }, "🗑"))));
    const f = h("input", { class: "inp", placeholder: "Chercher un plat…", value: mf, oninput: () => { mf = f.value.toLowerCase(); fill(); } });
    fill();
    return h("div", {}, h("button", { class: "btn dark", onclick: importSeed }, "Importer le menu " + BRAND),
      h("datalist", { id: "cats" }, CATS.map(c => h("option", { value: c }))),
      h("h2", {}, "Ajouter un plat"), nom, prix, cat, dsc, ph,
      h("button", { class: "btn", onclick: () => {
        const p = parseInt(prix.value, 10);
        if (nom.value.trim().length < 2 || !(p > 0) || !cat.value.trim() || /[<>]/.test(nom.value + cat.value + dsc.value)) return toast("Nom, prix (>0) et catégorie obligatoires, sans < ou >.");
        wrap(setDoc(doc(collection(db, "menu")), { nom: nom.value.trim(), prix: p, cat: cat.value.trim(), photo: ph.value.trim(), dispo: true, desc: dsc.value.trim() }));
      } }, "Ajouter"),
      h("h2", {}, "Menu (" + menu.length + ")"), f, lb);
  }
  function tablesTab() {
    const num = h("input", { class: "inp", type: "number", min: 1, max: 99, placeholder: "Numéro de table (1 à 99)" });
    return h("div", {}, h("h2", {}, "Créer un QR Code"), num,
      h("button", { class: "btn", onclick: async () => {
        const n = parseInt(num.value, 10); if (!(n >= 1 && n <= 99)) return toast("Entrez un numéro entre 1 et 99.");
        const id = "Table-" + n;
        try { await setDoc(doc(db, "tables", id), { nom: "Table " + n }); qrDialog(id); } catch (e) { toast(err(e)); }
      } }, "Créer la table et son QR Code"),
      h("button", { class: "btn dark", onclick: async () => { const b = writeBatch(db); for (let i = 1; i <= 20; i++) b.set(doc(db, "tables", "Table-" + i), { nom: "Table " + i }); try { await b.commit(); toast("Tables 1 à 20 créées."); } catch (e) { toast(err(e)); } } }, "Créer Tables 1 à 20"),
      h("h2", {}, "Tables existantes"),
      ...tables.map(t => h("div", { class: "card item" }, h("b", { class: "i" }, nice(t)),
        h("button", { class: "btn sm", onclick: () => qrDialog(t) }, "QR Code"),
        h("button", { class: "btn sm red", onclick: () => confirm("Supprimer " + nice(t) + " ?") && deleteDoc(doc(db, "tables", t)).catch(e => toast(err(e))) }, "🗑"))));
  }
  show(header("Patron", logoutBtn()), out);
  listen(query(collection(db, "finance"), where("createdAt", ">=", Timestamp.fromDate(w0))), s => { fin = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "dash") draw(); });
  listen(query(collection(db, "orders"), where("createdAt", ">=", Timestamp.fromDate(w0))), s => { ord = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "dash") draw(); });
  listen(collection(db, "menu"), s => { menu = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "menu") draw(); });
  listen(collection(db, "tables"), s => { tables = s.docs.map(d => d.id).sort((a, b) => parseInt(a.slice(6)) - parseInt(b.slice(6))); if (tab === "tables") draw(); });
  draw();
}

// ================= DÉMARRAGE =================
setInterval(() => { const t = +localStorage.getItem("loginAt"); if (t && Date.now() - t > 12 * 3600e3 && auth.currentUser && !auth.currentUser.isAnonymous) { localStorage.removeItem("loginAt"); signOut(auth); toast("Session expirée (12 h). Reconnectez-vous."); } }, 60000);
onAuthStateChanged(auth, async user => {
  try {
    const t = +localStorage.getItem("loginAt");
    if (user && !user.isAnonymous && t && Date.now() - t > 12 * 3600e3) { localStorage.removeItem("loginAt"); return signOut(auth); }
    if (user && !user.isAnonymous) return route(user);
    if (TABLE) { if (!user) await signInAnonymously(auth); return clientHome(); }
    if (P.has("admin") || P.has("staff")) return login();
    if (!user) await signInAnonymously(auth);
    visitorHome();
  } catch (e) { toast(err(e)); }
});
