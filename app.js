import { auth, db } from "./firebase-config.js";
import { signInAnonymously, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { collection, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, writeBatch, serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { SEED, CATS, ACCOMP, INFO, CAT_EMOJI, CAT_IMG, BOISSONS } from "./menu-data.js";
import { signInStaff, createStaff, changeMyPassword, ROLES, digits } from "./staff.js";

const root = document.getElementById("app");
const P = new URLSearchParams(location.search);
const TABLE = P.get("table");
const FCFA = n => new Intl.NumberFormat("fr-FR").format(n) + " FCFA";
const ms = t => t && t.toMillis ? t.toMillis() : Date.now();
const nice = id => id.replace("-", " ");
const baseUrl = () => location.origin + location.pathname.replace(/index\.html$/, "");
const BRAND = INFO.nom;      // nom du restaurant : Saveur Express
const APP = "RestoSmart";    // nom de l'appli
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
function toast(m, bad) { const t = document.getElementById("toast"); t.textContent = m; t.className = bad ? "bad" : ""; t.style.display = "block"; setTimeout(() => t.style.display = "none", bad ? 6000 : 4000); }
function err(e) {
  const c = e.code || "";
  if (c.includes("permission")) return "Action refusée. Vérifiez que le plat est disponible ou attendez quelques secondes.";
  if (c.includes("wrong-password") || c.includes("invalid-credential") || c.includes("user-not-found")) return "Accès refusé.";
  if (c.includes("network")) return "Pas de connexion internet. Réessayez.";
  return "Une erreur est survenue. Réessayez.";
}
const ICONS = { cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' };
// icônes fixes (texte écrit dans le code, jamais des données de clients)
const svgIcon = k => { const d = document.createElement("span"); d.className = "svg"; d.innerHTML = '<svg viewBox="0 0 24 24">' + ICONS[k] + "</svg>"; return d; };
const phoneLink = () => h("a", { class: "ic", href: "tel:" + INFO.tel, "aria-label": "Téléphone" }, svgIcon("phone"));
// En-tête FIXE (il ne défile pas) : 64 px, logo 40 px + nom en bleu à gauche, icônes à droite
const header = (title, right, banner) => h("div", { class: "hw" + (banner ? " hb2" : "") }, h("div", { class: "hdr" },
  h("header", {}, h("div", { class: "hb" }, h("img", { class: "hl", src: "icons/icon-192.png", alt: "", onerror: e => { e.target.style.display = "none"; } }), h("b", {}, title)), h("div", { class: "hr" }, right || "")),
  banner ? h("div", { class: "ban" }, "Spécialités Africaines & Fast Food - Porto-Novo, Dowa") : null));
const logoutBtn = () => h("button", { class: "btn sm dark", onclick: () => { localStorage.removeItem("loginAt"); signOut(auth); } }, "Déconnexion");
const safeImg = u => /^https:\/\//.test(u || "") ? h("img", { src: u, alt: "", loading: "lazy" }) : h("div", { class: "ph" });

// ---------- Menu : tri, images, recherche, navigation par catégorie ----------
function sortMenu(menu) {
  return [...menu].sort((a, b) => {
    const ia = CATS.indexOf(a.cat), ib = CATS.indexOf(b.cat);
    return ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)) || ((a.id.length === 4 ? 0 : 1) - (b.id.length === 4 ? 0 : 1)) || (a.id < b.id ? -1 : 1);
  });
}
const norm = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); // "crepe" trouve "Crêpe"
// Image de secours (aux couleurs de Saveur Express) : utilisée si le plat n'a pas de photo OU si la photo ne charge pas
const emojiTile = cat => h("div", { class: "ph tile" }, h("span", {}, CAT_EMOJI[cat] || "🍽️"), h("small", {}, BRAND));
// Image de secours des plats : tuile orange avec l'emoji de la catégorie (le logo reste réservé à l'accueil et à l'icône)
const tile = emojiTile;
function foodImg(m) {
  const u = m.photo || CAT_IMG[m.cat] || "";
  if (!/^https:\/\//.test(u)) return tile(m.cat);
  const i = h("img", { src: u, alt: m.nom, loading: "lazy" });
  i.addEventListener("error", () => i.replaceWith(tile(m.cat)));
  return i;
}
function menuNodes(menu, cart, cb) {
  const out = []; let last = null;
  for (const m of sortMenu(menu)) {
    if (m.cat !== last) { out.push(h("h2", {}, m.cat)); last = m.cat; }
    out.push(h("div", { class: "card item" + (m.dispo ? "" : " off") }, foodImg(m),
      h("div", { class: "i" }, h("b", {}, m.nom), m.desc ? h("div", { class: "mut" }, m.desc) : null, h("div", { class: "prix" }, FCFA(m.prix)), m.dispo ? null : h("b", {}, "TERMINÉ")),
      cart && m.dispo ? h("div", { class: "qty" },
        ...(cart[m.id] > 0 ? [h("button", { onclick: () => { cart[m.id] = Math.max(0, (cart[m.id] || 0) - 1); cb(); } }, "−"), h("b", {}, cart[m.id])] : []),
        h("button", { onclick: () => { cart[m.id] = Math.min(20, (cart[m.id] || 0) + 1); cb(); } }, "+")) : null));
  }
  return out;
}
function browser(cart, onCart) {
  let menu = [], sel = "", cats = [];
  const q = h("input", { class: "inp", type: "search", placeholder: "Rechercher un plat... ex: Poulet, Pizza, Jus", oninput: () => draw() });
  const chipsBox = h("div", { class: "chips" });
  const list = h("div", {}, h("div", { class: "skel" }), h("div", { class: "skel" }));
  const match = m => {
    const t = norm(q.value.trim());
    return (!sel || (sel === "Boissons" ? BOISSONS.includes(m.cat) : m.cat === sel)) && (!t || norm(m.nom + " " + (m.desc || "") + " " + m.cat).includes(t));
  };
  const draw = () => {
    const res = menu.filter(match), t = q.value.trim();
    list.replaceChildren(...(res.length ? menuNodes(res, cart, () => { draw(); if (onCart) onCart(); })
      : [h("div", { class: "card" }, t ? "Aucun plat trouvé pour '" + t + "'. Essayez 'Poulet' ou 'Pizza'." : "Aucun plat disponible ici.")]));
  };
  const drawChips = () => chipsBox.replaceChildren(...["", "Boissons", ...cats].map(c => h("button", { class: "chip" + (sel === c ? " on" : ""), onclick: () => { sel = c; drawChips(); draw(); } }, c || "Tous")));
  return {
    el: h("div", {}, q, chipsBox, list),
    set(m) {
      menu = m;
      cats = CATS.filter(c => m.some(x => x.cat === c)).concat([...new Set(m.map(x => x.cat))].filter(c => !CATS.includes(c)));
      if (sel && sel !== "Boissons" && !cats.includes(sel)) sel = "";
      drawChips(); draw();
    }
  };
}

// ================= INSTALLATION (PWA) =================
function installBox() {
  const box = h("div", {});
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const draw = () => {
    box.replaceChildren();
    if (standalone()) return;                       // déjà installée : on cache le bouton
    if (window.deferredPrompt) box.append(h("button", { class: "lnk", onclick: async () => {
      const p = window.deferredPrompt; if (!p) return; p.prompt(); try { await p.userChoice; } catch (e) {} window.deferredPrompt = null; draw();
    } }, "Installer l'appli sur votre téléphone"));
    else if (/iphone|ipad|ipod/i.test(navigator.userAgent)) box.append(h("p", { class: "mut sm" }, "Sur iPhone : Cliquez sur Partager > Sur l'écran d'accueil"));
    else if (/android/i.test(navigator.userAgent)) box.append(h("p", { class: "mut sm" }, "Pour installer l'appli : menu ⋮ du navigateur > Installer l'application."));
  };
  draw(); addEventListener("installable", draw);
  return box;
}
addEventListener("offline", () => toast("Pas de connexion, vérifiez votre connexion et réessayez."));

// ================= VISITEUR (sans QR Code) : infos + menu en lecture seule =================
function visitorHome() {
  show(header(BRAND, phoneLink(), true), h("main", {},
    h("button", { class: "btn main", onclick: visitorMenu }, "Voir le menu"),
    h("button", { class: "btn out", onclick: reservationScreen }, "Réserver une table"),
    h("a", { class: "tel", href: "tel:" + INFO.tel }, svgIcon("phone"), "Réserver : " + INFO.telAff),
    h("div", { class: "card" }, h("h2", { class: "ttl" }, svgIcon("clock"), "Horaires"),
      h("div", { class: "row" }, h("span", {}, "Lun - Ven"), h("b", {}, INFO.horaires[0][1].replace(" à ", " - "))),
      h("div", { class: "row" }, h("span", {}, "Sam - Dim"), h("b", {}, INFO.horaires[5][1].replace(" à ", " - "))),
      h("div", { class: "mut sm" }, INFO.adresse)),
    h("p", { class: "mut" }, "Vous êtes au restaurant ? Scannez le QR Code posé sur votre table pour commander."),
    installBox(), h("a", { class: "mut sm", href: "?staff" }, "Accès personnel")));
}
function visitorMenu() {
  const br = browser(null);
  show(header(BRAND, [phoneLink(), h("button", { class: "btn sm dark", onclick: visitorHome }, "Retour")]), h("main", {}, h("h2", {}, "Notre menu"), br.el));
  listen(collection(db, "menu"), s => br.set(s.docs.map(d => ({ id: d.id, ...d.data() }))));
}

// ================= PAIEMENT, CONFIRMATION, RÉSERVATION =================
function busyBox(msg) {
  const m = h("div", { class: "modal center" }, h("div", { class: "spin" }), h("b", { class: "white" }, msg));
  document.body.append(m); return () => m.remove();
}
function successBox(titre, recap, texte, boutons) {
  const m = h("div", { class: "modal full" }, h("div", { class: "okbox" }, h("div", { class: "check" }, "✓"), h("h1", {}, titre),
    h("div", { class: "card recap" }, recap), texte, ...boutons(() => m.remove())));
  document.body.append(m); return m;
}
function confirmScreen(r, code) {
  const hh = r.heure.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  successBox("Commande envoyée ! Merci !", [h("b", {}, r.numero), h("div", {}, nice(r.table)), ...r.lines.map(l => h("div", {}, l.qty + " × " + l.nom)), h("div", { class: "prix" }, "Total : " + FCFA(r.total)), h("div", { class: "mut" }, "Envoyée à " + hh)],
    h("p", { class: "msg" }, "Votre commande est arrivée en cuisine."),
    close => [h("button", { class: "btn", onclick: () => { close(); track(r.table, r.id, code); } }, "Suivre ma commande"), h("button", { class: "btn dark", onclick: () => close() }, "Retourner au menu")]);
}
async function reservationScreen() {
  const nom = h("input", { class: "inp", placeholder: "Votre nom", maxlength: 30 }), wa = h("input", { class: "inp", type: "tel", placeholder: "Votre numéro WhatsApp (ex : 0146506870)" });
  const pers = h("input", { class: "inp", type: "number", min: 1, max: 30, value: 2 }), date = h("input", { class: "inp", type: "date" }), heure = h("input", { class: "inp", type: "time" });
  const tb = h("input", { class: "inp", type: "number", min: 1, max: 99, placeholder: "Table souhaitée (numéro, facultatif)" });
  let busy = false;
  show(header(BRAND, h("button", { class: "btn sm dark", onclick: visitorHome }, "Retour")), h("main", {}, h("h2", {}, "Réserver une table"),
    nom, wa, h("label", { class: "mut" }, "Nombre de personnes"), pers, h("label", { class: "mut" }, "Date"), date, h("label", { class: "mut" }, "Heure"), heure, tb,
    h("button", { class: "btn big", onclick: async () => {
      if (busy) return;
      const w = digits(wa.value), np = parseInt(pers.value, 10), n = parseInt(tb.value, 10);
      if (nom.value.trim().length < 2 || /[<>]/.test(nom.value)) return toast("Écrivez votre nom (2 à 30 lettres).", true);
      if (w.length < 8 || w.length > 15) return toast("Numéro WhatsApp invalide.", true);
      if (!(np >= 1 && np <= 30) || !date.value || !heure.value) return toast("Remplissez le nombre de personnes, la date et l'heure.", true);
      busy = true; const stop = busyBox("Envoi en cours...");
      const code = "RSV-" + genCode().slice(0, 4);
      try {
        const b = writeBatch(db);
        b.set(doc(db, "rlimits", auth.currentUser.uid), { last: serverTimestamp() });
        b.set(doc(db, "reservations", code), { code, uid: auth.currentUser.uid, nom: nom.value.trim(), whatsapp: w, personnes: np, date: date.value, heure: heure.value, table: n >= 1 ? "Table-" + n : "", statut: "en_attente", createdAt: serverTimestamp() });
        await b.commit(); stop(); busy = false;
        successBox("Réservation envoyée !", [h("b", {}, "Code : " + code), h("div", {}, n >= 1 ? nice("Table-" + n) : "Table : au choix du restaurant"), h("div", {}, new Date(date.value).toLocaleDateString("fr-FR") + " à " + heure.value), h("div", {}, np + " personne(s)")],
          h("p", { class: "msg" }, "Le restaurant vous confirmera votre réservation par WhatsApp. Gardez votre code."),
          close => [h("button", { class: "btn", onclick: () => { close(); visitorHome(); } }, "Terminer")]);
      } catch (e) { stop(); busy = false; toast("Échec d'envoi, réessayez.", true); }
    } }, "Réserver")));
}

// ================= CLIENT & SERVEUR : prise de commande =================
function orderScreen(table, staffMode, back, code) {
  let cart = {}, menu = [], sending = false;
  const nameIn = h("input", { class: "inp", placeholder: "Votre nom (ex : Jean)", maxlength: 30 });
  const noteIn = h("input", { class: "inp", placeholder: "Accompagnement / remarque (facultatif)", maxlength: 100 });
  const chips = h("div", { class: "chips" }, ACCOMP.map(a => h("button", { class: "chip", onclick: () => { const v = noteIn.value ? noteIn.value + ", " + a : a; noteIn.value = v.slice(0, 100); } }, a)));
  const bar = h("div", { class: "cartbar" }), cnt = h("span", { class: "cnt" }, "0");
  const total = () => menu.reduce((s, m) => s + (cart[m.id] || 0) * m.prix, 0);
  const upd = () => {
    const n = Object.values(cart).reduce((a, b) => a + b, 0);
    cnt.textContent = n; cnt.style.display = n ? "" : "none";
    const label = sending ? "Envoi en cours..." : n ? "Commander (" + n + " article" + (n > 1 ? "s" : "") + ") · " + FCFA(total()) : "Commander";
    bar.replaceChildren(h("button", sending ? { class: "btn big", disabled: "", onclick: send } : { class: "btn big", onclick: send }, label));
  };
  const br = browser(cart, upd);
  async function send() {
    if (sending) return;                                   // anti double-clic
    const name = nameIn.value.trim(), note = noteIn.value.trim();
    if (name.length < 2 || name.length > 30 || /[<>]/.test(name + note)) return toast("Écrivez votre nom (2 à 30 lettres, sans < ou >).");
    const lines = menu.filter(m => cart[m.id] > 0 && m.dispo);
    if (!lines.length) return toast("Ajoutez au moins un plat.");
    if (lines.length > 7) return toast("Maximum 7 plats différents par commande. Faites une 2e commande dans 1 minute.");
    // ANTI-TRICHE PRIX : on n'envoie QUE l'identifiant du plat et la quantité. Le prix est relu dans la base de
    // données (menu) par les règles Firestore, qui REJETTENT la commande si le total ou un prix ne correspond pas.
    const items = lines.map(m => ({ id: m.id, nom: m.nom, qty: cart[m.id] }));
    const fl = lines.map(m => ({ id: m.id, nom: m.nom, qty: cart[m.id], prix: m.prix }));
    const tot = total();
    sending = true; upd();
    const stop = busyBox("Envoi en cours...");
    const oref = doc(collection(db, "orders"));
    try {
      const b = writeBatch(db);
      b.set(doc(db, "limits", table), staffMode ? { last: serverTimestamp() } : { last: serverTimestamp(), code }); // code du QR + anti-spam
      b.set(oref, { uid: auth.currentUser.uid, table, name, note, items, status: "recue", createdAt: serverTimestamp(), by: staffMode ? "serveur" : "client" });
      b.set(doc(db, "finance", oref.id), { table, total: tot, lines: fl, createdAt: serverTimestamp() });
      await b.commit();
      stop(); sending = false;
      const recap = { id: oref.id, numero: "#SE-" + oref.id.slice(-4).toUpperCase(), table, lines: lines.map(m => ({ nom: m.nom, qty: cart[m.id] })), total: tot, heure: new Date() };
      Object.keys(cart).forEach(k => delete cart[k]);       // panier VIDÉ seulement après confirmation du serveur
      upd(); br.set(menu);
      if (staffMode) { toast("Commande envoyée en cuisine."); back(); }
      else { localStorage.setItem("order_" + table, oref.id); confirmScreen(recap, code); }
    } catch (e) {
      stop(); sending = false; upd();                        // panier CONSERVÉ
      toast("Échec d'envoi, réessayez.", true);
    }
  }
  show(header(BRAND, staffMode ? h("button", { class: "btn sm dark", onclick: back }, "Retour") : [h("button", { class: "ic", "aria-label": "Panier", onclick: () => nameIn.scrollIntoView({ behavior: "smooth", block: "center" }) }, svgIcon("cart"), cnt), phoneLink()]),
    h("main", {}, h("h2", {}, "Vous êtes à la " + nice(table)), nameIn, noteIn, chips, br.el), bar);
  upd();
  listen(collection(db, "menu"), s => { menu = s.docs.map(d => ({ id: d.id, ...d.data() })); br.set(menu); upd(); });
}

function track(table, id, code) {
  const st = h("div", { class: "status" }, "Chargement…");
  const lab = { recue: "✅ Commande reçue", cuisine: "👨‍🍳 En cuisine", prete: "🍽️ Prête, le serveur arrive", servie: "Bon appétit ! 🎉" };
  show(header(BRAND), h("main", {}, h("h2", {}, nice(table)), h("div", { class: "card" }, st),
    h("button", { class: "btn red", onclick: async () => { try { await setDoc(doc(db, "appels", table), { table, code, at: serverTimestamp() }); toast("Le serveur a été prévenu."); } catch (e) { toast(err(e)); } } }, "🔔 Appeler le serveur"),
    h("button", { class: "btn dark", onclick: () => { localStorage.removeItem("order_" + table); orderScreen(table, false, null, code); } }, "Nouvelle commande"), installBox()));
  let asked = false, tm;
  const ask = () => { if (asked || reviewDone(table)) return; asked = true; reviewDialog(table, id); };
  unsubs.push(onSnapshot(doc(db, "orders", id), s => {
    if (!s.exists()) return;
    const d = s.data(); st.textContent = lab[d.status] || "…";
    if (d.status === "servie") ask();                      // avis dès que la commande est servie
    else if (!tm) tm = setTimeout(ask, Math.max(ms(d.createdAt) + 30 * 60000 - Date.now(), 0)); // ou après 30 min
  }, e => toast(err(e))));
  unsubs.push(() => clearTimeout(tm));
}

// ---------- Avis (étoiles) : une seule fois par 24 h et par table ----------
const reviewDone = table => Date.now() - (+localStorage.getItem("avis_" + table) || 0) < 24 * 3600e3;
function reviewDialog(table, orderId) {
  let note = 0;
  const labels = ["", "Mauvais", "Passable", "Correct", "Bien", "Excellent"];
  const com = h("input", { class: "inp", placeholder: "Laissez un commentaire (optionnel)", maxlength: 300 });
  const lab = h("div", { class: "mut" }, "Touchez une étoile (1 = Mauvais, 5 = Excellent)");
  const stars = h("div", { class: "stars" });
  const paint = () => stars.replaceChildren(...[1, 2, 3, 4, 5].map(i => h("button", { class: "star" + (i <= note ? " on" : ""), onclick: () => { note = i; lab.textContent = i + "/5 — " + labels[i]; paint(); } }, "★")));
  paint();
  const close = () => { localStorage.setItem("avis_" + table, Date.now()); m.remove(); };
  const m = h("div", { class: "modal" }, h("div", { class: "card", style: "text-align:center" },
    h("h2", {}, "Merci d'être venu chez " + BRAND + " !"), h("div", {}, "Comment était votre expérience ?"), stars, lab, com,
    h("button", { class: "btn", onclick: async () => {
      if (!note) return toast("Touchez une étoile (1 à 5).");
      if (/[<>]/.test(com.value)) return toast("Le commentaire ne peut pas contenir < ou >.");
      try { await setDoc(doc(db, "avis", orderId), { note, commentaire: com.value.trim(), table, date: serverTimestamp(), uid: auth.currentUser.uid }); toast("Merci pour votre avis !"); close(); } catch (e) { toast(err(e)); }
    } }, "Envoyer mon avis"),
    h("button", { class: "btn grey", onclick: close }, "Plus tard")));
  document.body.append(m);
}

// ---------- Accès client : le code du QR est TOUJOURS revérifié dans Firestore ----------
async function clientHome() {
  const code = (P.get("code") || "").toUpperCase();
  const bad = () => show(h("div", { class: "block" }, h("div", { class: "big" }, "⛔"),
    h("p", {}, "QR Code invalide. Veuillez scanner le vrai QR Code sur votre table ou appelez le serveur."),
    h("a", { class: "btn", href: "tel:" + INFO.tel }, "Appeler le serveur : " + INFO.telAff)));
  if (!/^Table-\d{1,2}$/.test(TABLE || "") || !/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return bad();
  try {
    // Le document "codes/Table-2_A8K2-X9P4" n'existe que si le code est le bon. Impossible de lister les codes.
    if (!(await getDoc(doc(db, "codes", TABLE + "_" + code))).exists()) return bad();
  } catch (e) { toast(err(e)); return bad(); }
  // Table verrouillée : TABLE et code ne changent plus pendant toute la session (les fonctions ci-dessous les reçoivent en paramètre).
  // Si l'URL est modifiée à la main, la page se recharge et cette vérification est refaite.
  const id = localStorage.getItem("order_" + TABLE);
  id ? track(TABLE, id, code) : orderScreen(TABLE, false, null, code);
}

// ================= CONNEXION PERSONNEL =================
function login() {
  const em = h("input", { class: "inp", type: "text", placeholder: "Email ou numéro WhatsApp", autocomplete: "username" });
  const pw = h("input", { class: "inp", type: "password", placeholder: "Mot de passe", autocomplete: "current-password" });
  show(header("Connexion du personnel"), h("main", {}, h("h2", {}, "Accès du personnel"), em, pw,
    h("button", { class: "btn", onclick: async () => {
      if (!em.value.trim() || pw.value.length < 8) return toast("Accès refusé.", true);
      try { await signInStaff(em.value, pw.value); localStorage.setItem("loginAt", Date.now()); } catch (e) { toast(err(e), true); }
    } }, "Se connecter"), h("a", { class: "mut", href: "./" }, "← Retour au site")));
}
function changePwScreen() {
  const a = h("input", { class: "inp", type: "password", placeholder: "Nouveau mot de passe (8 caractères min.)" }), b = h("input", { class: "inp", type: "password", placeholder: "Confirmez le mot de passe" });
  show(header("Nouveau mot de passe", logoutBtn()), h("main", {}, h("div", { class: "card" }, "Première connexion : choisissez votre mot de passe personnel."), a, b,
    h("button", { class: "btn", onclick: async () => {
      if (a.value.length < 8) return toast("8 caractères minimum.", true); if (a.value !== b.value) return toast("Les deux mots de passe sont différents.", true);
      try { await changeMyPassword(a.value); await updateDoc(doc(db, "users", auth.currentUser.uid), { mustChange: false }); toast("Mot de passe changé."); route(auth.currentUser); }
      catch (e) { if ((e.code || "").includes("recent")) { toast("Reconnectez-vous puis réessayez.", true); signOut(auth); } else toast(err(e), true); }
    } }, "Enregistrer")));
}
let watchUser = null;
async function route(user) {
  const s = await getDoc(doc(db, "users", user.uid));
  const u = s.exists() ? s.data() : null;
  if (!u || !ROLES[u.role] || u.actif === false) {
    toast(!u ? "Accès refusé. Aucun document « users » pour ce compte." : !ROLES[u.role] ? "Accès refusé. Le champ « role » est absent ou mal écrit." : "Accès refusé. Compte désactivé.", true);
    localStorage.removeItem("loginAt"); return signOut(auth);
  }
  // désactivation par le patron : la session est coupée immédiatement
  if (watchUser) watchUser();
  watchUser = onSnapshot(doc(db, "users", user.uid), d => { if (!d.exists() || d.data().actif === false) { toast("Accès refusé. Compte désactivé.", true); localStorage.removeItem("loginAt"); signOut(auth); } }, () => {});
  if (u.mustChange === true) return changePwScreen();
  if (u.role === "serveur") return serveur();
  if (u.role === "cuisinier") return cuisine();
  return P.has("table") ? clientHome() : admin();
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

// ================= QR CODE SIGNÉ (fond blanc + marge obligatoire pour être scannable) =================
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O/1/I pour éviter les confusions
function genCode() { const a = new Uint8Array(8); crypto.getRandomValues(a); const s = [...a].map(x => ALPHA[x % 32]).join(""); return s.slice(0, 4) + "-" + s.slice(4); }
const qrUrl = (t, code) => baseUrl() + "?table=" + t + "&code=" + code;
function qrCanvas(t, code) {
  if (typeof QRCode === "undefined") { toast("Le générateur de QR Code n'a pas chargé. Vérifiez internet."); return null; }
  const box = h("div", { style: "position:absolute;left:-9999px" }); document.body.append(box);
  const q = new QRCode(box, { text: qrUrl(t, code), width: 200, height: 200, correctLevel: QRCode.CorrectLevel.M });
  const m = q._oQRCode, n = m.getModuleCount(), cell = 14, pad = cell * 4, size = n * cell + pad * 2;
  const c = document.createElement("canvas"); c.width = size; c.height = size + 130;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#000";
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (m.isDark(r, k)) x.fillRect(pad + k * cell, pad + r * cell, cell, cell);
  x.textAlign = "center"; x.font = "bold 52px Arial"; x.fillText(nice(t), size / 2, size + 25);
  x.font = "28px Arial"; x.fillStyle = "#FF6B00"; x.fillText("Scannez pour commander", size / 2, size + 75);
  x.fillStyle = "#000"; x.font = "bold 26px Arial"; x.fillText(BRAND, size / 2, size + 112);
  box.remove(); return c;
}
function qrDialog(t, code) {
  const c = qrCanvas(t, code); if (!c) return;
  const m = h("div", { class: "modal" }, h("div", { class: "card", style: "text-align:center" },
    h("img", { src: c.toDataURL("image/png"), alt: "QR " + t, style: "width:100%;max-width:340px;background:#fff" }),
    h("div", { class: "mut", style: "word-break:break-all" }, qrUrl(t, code)),
    h("button", { class: "btn", onclick: () => c.toBlob(b => { const a = h("a", { href: URL.createObjectURL(b), download: "QR-" + t + ".png" }); document.body.append(a); a.click(); a.remove(); }) }, "Télécharger le QR Code"),
    h("div", { class: "mut" }, "Si rien ne se télécharge : appuyez longuement sur l'image, puis « Télécharger l'image »."),
    h("a", { class: "btn dark", href: qrUrl(t, code), target: "_blank", rel: "noopener" }, "Tester le lien"),
    h("button", { class: "btn grey", onclick: () => m.remove() }, "Fermer")));
  document.body.append(m);
}
// Crée / remplace le code secret d'une table (l'ancien QR imprimé cesse de fonctionner)
async function setCode(t, old) {
  const code = genCode(), b = writeBatch(db);
  if (old) b.delete(doc(db, "codes", t + "_" + old));
  b.set(doc(db, "codes", t + "_" + code), { table: t });
  b.set(doc(db, "secrets", t), { codeSecret: code });
  b.set(doc(db, "tables", t), { nom: nice(t), numero: t });
  await b.commit(); return code;
}

// ================= PATRON / ADMIN =================
async function importSeed() {
  if (!confirm("Importer le menu complet de " + BRAND + " ? Les plats déjà importés reprendront leurs prix d'origine.")) return;
  const rows = SEED.trim().split("\n").map(l => l.split("|"));
  try {
    for (let i = 0; i < rows.length; i += 30) {
      const b = writeBatch(db);
      rows.slice(i, i + 30).forEach(([cat, nom, prix, desc], j) => b.set(doc(db, "menu", "m" + String(i + j + 1).padStart(3, "0")), { nom, prix: parseInt(prix, 10), cat, photo: CAT_IMG[cat] || "", dispo: true, desc: desc || "" }));
      await b.commit();
    }
    toast("Menu importé : " + rows.length + " plats.");
  } catch (e) { toast(err(e)); }
}

function admin() {
  let tab = "dash", fin = [], ord = [], menu = [], tables = [], avis = [], secrets = {}, mf = "", staff = [], resas = [];
  const out = h("main", {});
  const tabs = h("div", { class: "tabs" });
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const w0 = new Date(d0); w0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7));
  const draw = () => {
    tabs.replaceChildren(...[["dash", "Tableau de bord"], ["menu", "Menu"], ["tables", "Tables / QR"], ["staff", "Personnel"], ["resa", "Réservations"]].map(([k, l]) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; draw(); } }, l)));
    out.replaceChildren(tabs, tab === "dash" ? dash() : tab === "menu" ? menuTab() : tab === "tables" ? tablesTab() : tab === "staff" ? staffTab() : resaTab());
  };
  function dash() {
    const paid = fin;
    const today = paid.filter(f => ms(f.createdAt) >= d0.getTime());
    const sum = a => a.reduce((s, f) => s + f.total, 0);
    const cnt = {}; paid.forEach(f => f.lines.forEach(l => cnt[l.nom] = (cnt[l.nom] || 0) + l.qty));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5), max = top[0] ? top[0][1] : 1;
    const done = ord.filter(o => o.readyAt && ms(o.readyAt) >= d0.getTime());
    const avg = done.length ? Math.round(done.reduce((s, o) => s + (ms(o.readyAt) - ms(o.createdAt)), 0) / done.length / 60000) : 0;
    const clients = new Set(ord.filter(o => ms(o.createdAt) >= d0.getTime()).map(o => o.name.toLowerCase())).size;
    const av = a => a.length ? (a.reduce((s, x) => s + x.note, 0) / a.length).toFixed(1) + "/5 (" + a.length + ")" : "—";
    const avToday = avis.filter(a => ms(a.date) >= d0.getTime());
    const last5 = [...avis].filter(a => a.commentaire).sort((a, b) => ms(b.date) - ms(a.date)).slice(0, 5);
    const resume = `📊 ${BRAND} — ${d0.toLocaleDateString("fr-FR")}\nVentes aujourd'hui : ${FCFA(sum(today))}\nCommandes : ${today.length}\nClients : ${clients}\nPlat le plus vendu (semaine) : ${top[0] ? top[0][0] : "—"}\nAttente moyenne : ${avg} min\nNote du jour : ${av(avToday)}\nCette semaine : ${FCFA(sum(paid))}`;
    return h("div", {}, h("div", { class: "stats" },
      h("div", { class: "card stat" }, "Aujourd'hui", h("b", {}, FCFA(sum(today)))), h("div", { class: "card stat" }, "Cette semaine", h("b", {}, FCFA(sum(paid)))),
      h("div", { class: "card stat" }, "Commandes", h("b", {}, today.length)), h("div", { class: "card stat" }, "Clients", h("b", {}, clients)),
      h("div", { class: "card stat" }, "Attente moyenne", h("b", {}, avg + " min")),
      h("div", { class: "card stat" }, "Note du jour", h("b", {}, av(avToday))), h("div", { class: "card stat" }, "Note de la semaine", h("b", {}, av(avis)))),
      h("h2", {}, "Plats les plus vendus (semaine)"),
      ...top.map(([n, q]) => h("div", {}, h("div", {}, n + " : " + q), h("div", { class: "bar", style: "width:" + Math.round(q / max * 100) + "%" }))),
      h("h2", {}, "Derniers commentaires"),
      ...(last5.length ? last5.map(a => h("div", { class: "card" }, h("b", {}, "★".repeat(a.note) + "  " + nice(a.table)), h("div", {}, a.commentaire))) : [h("div", { class: "card mut" }, "Aucun commentaire cette semaine.")]),
      h("button", { class: "btn", onclick: () => navigator.clipboard.writeText(resume).then(() => toast("Résumé copié, collez-le dans WhatsApp.")) }, "Résumé de la journée"));
  }
  function menuTab() {
    const nom = h("input", { class: "inp", placeholder: "Nom du plat", maxlength: 40 }), prix = h("input", { class: "inp", type: "number", placeholder: "Prix en FCFA" });
    const cat = h("input", { class: "inp", placeholder: "Catégorie (ex : Poulets)", maxlength: 30, list: "cats" }), dsc = h("input", { class: "inp", placeholder: "Description / ingrédients (facultatif)", maxlength: 200 });
    const ph = h("input", { class: "inp", placeholder: "Lien https de l'image (vide = image de la catégorie)" });
    const cSel = h("input", { class: "inp", placeholder: "Catégorie (ex : Pizzas)", list: "cats" }), cUrl = h("input", { class: "inp", placeholder: "Lien https de l'image" });
    const wrap = p => p.catch(e => toast(err(e)));
    const lb = h("div", {});
    const fill = () => lb.replaceChildren(...sortMenu(menu).filter(m => norm(m.nom).includes(mf)).map(m => h("div", { class: "card item" }, foodImg(m),
      h("div", { class: "i" }, h("b", {}, m.nom), h("div", { class: "mut" }, m.cat), h("div", { class: "prix" }, FCFA(m.prix))),
      h("button", { class: "btn sm dark", onclick: () => { const v = parseInt(prompt("Nouveau prix en FCFA", m.prix), 10); if (v > 0) wrap(updateDoc(doc(db, "menu", m.id), { prix: v })); } }, "Prix"),
      h("button", { class: "btn sm dark", onclick: () => { const u = (prompt("Lien https de l'image", m.photo || "") || "").trim(); if (/^https:\/\/.{5,}/.test(u)) wrap(updateDoc(doc(db, "menu", m.id), { photo: u })); else if (u) toast("Le lien doit commencer par https://"); } }, "Image"),
      h("button", { class: "btn sm " + (m.dispo ? "green" : "grey"), onclick: () => wrap(updateDoc(doc(db, "menu", m.id), { dispo: !m.dispo })) }, m.dispo ? "Actif" : "Off"),
      h("button", { class: "btn sm red", onclick: () => confirm("Supprimer " + m.nom + " ?") && wrap(deleteDoc(doc(db, "menu", m.id))) }, "🗑"))));
    const f = h("input", { class: "inp", placeholder: "Chercher un plat…", value: mf, oninput: () => { mf = norm(f.value); fill(); } });
    fill();
    return h("div", {}, h("button", { class: "btn dark", onclick: importSeed }, "Importer le menu " + BRAND),
      h("datalist", { id: "cats" }, CATS.map(c => h("option", { value: c }))),
      h("h2", {}, "Image d'une catégorie entière"), cSel, cUrl,
      h("button", { class: "btn dark", onclick: async () => {
        const c = cSel.value.trim(), u = cUrl.value.trim(), items = menu.filter(m => m.cat === c);
        if (!items.length) return toast("Catégorie introuvable.");
        if (!/^https:\/\/.{5,}/.test(u)) return toast("Collez un lien d'image qui commence par https://");
        try { for (let i = 0; i < items.length; i += 30) { const b = writeBatch(db); items.slice(i, i + 30).forEach(m => b.update(doc(db, "menu", m.id), { photo: u })); await b.commit(); } toast("Image appliquée à " + items.length + " plats."); } catch (e) { toast(err(e)); }
      } }, "Appliquer à toute la catégorie"),
      h("h2", {}, "Ajouter un plat"), nom, prix, cat, dsc, ph,
      h("button", { class: "btn", onclick: () => {
        const p = parseInt(prix.value, 10), u = ph.value.trim();
        if (nom.value.trim().length < 2 || !(p > 0) || !cat.value.trim() || /[<>]/.test(nom.value + cat.value + dsc.value)) return toast("Nom, prix (>0) et catégorie obligatoires, sans < ou >.");
        if (u && !/^https:\/\/.{5,}/.test(u)) return toast("Le lien de l'image doit commencer par https://");
        wrap(setDoc(doc(collection(db, "menu")), { nom: nom.value.trim(), prix: p, cat: cat.value.trim(), photo: u || CAT_IMG[cat.value.trim()] || "", dispo: true, desc: dsc.value.trim() }));
      } }, "Ajouter"),
      h("h2", {}, "Menu (" + menu.length + ")"), f, lb);
  }
  function tablesTab() {
    const num = h("input", { class: "inp", type: "number", min: 1, max: 99, placeholder: "Numéro de table (1 à 99)" });
    const open = async t => { try { qrDialog(t, secrets[t] || await setCode(t)); } catch (e) { toast(err(e)); } };
    return h("div", {}, h("h2", {}, "Créer un QR Code"), num,
      h("button", { class: "btn", onclick: () => { const n = parseInt(num.value, 10); if (!(n >= 1 && n <= 99)) return toast("Entrez un numéro entre 1 et 99."); open("Table-" + n); } }, "Créer la table et son QR Code"),
      h("button", { class: "btn dark", onclick: async () => { try { for (let i = 1; i <= 20; i++) if (!secrets["Table-" + i]) await setCode("Table-" + i); toast("Tables 1 à 20 prêtes."); } catch (e) { toast(err(e)); } } }, "Créer Tables 1 à 20"),
      h("h2", {}, "Tables existantes"),
      ...tables.map(t => h("div", { class: "card" }, h("b", {}, nice(t)), h("div", { class: "mut" }, secrets[t] ? "Code secret : " + secrets[t] : "Pas encore de code secret"),
        h("button", { class: "btn sm", onclick: () => open(t) }, secrets[t] ? "Télécharger le QR Code" : "Activer le QR Code"), " ",
        secrets[t] ? h("button", { class: "btn sm dark", onclick: async () => { if (!confirm("Régénérer le code de " + nice(t) + " ? L'ancien QR Code imprimé ne marchera plus.")) return; try { qrDialog(t, await setCode(t, secrets[t])); } catch (e) { toast(err(e)); } } }, "Régénérer le code secret") : null, " ",
        h("button", { class: "btn sm red", onclick: async () => { if (!confirm("Supprimer " + nice(t) + " ?")) return; const b = writeBatch(db); b.delete(doc(db, "tables", t)); b.delete(doc(db, "secrets", t)); if (secrets[t]) b.delete(doc(db, "codes", t + "_" + secrets[t])); try { await b.commit(); } catch (e) { toast(err(e)); } } }, "🗑"))));
  }
  function staffTab() {
    const nom = h("input", { class: "inp", placeholder: "Nom", maxlength: 30 }), pre = h("input", { class: "inp", placeholder: "Prénom", maxlength: 30 });
    const role = h("select", { class: "inp" }, Object.entries(ROLES).map(([k, v]) => h("option", { value: k }, v)));
    const wa = h("input", { class: "inp", type: "tel", placeholder: "WhatsApp (sert d'identifiant de connexion)" });
    const em = h("input", { class: "inp", type: "email", placeholder: "Email (facultatif)" }), pw = h("input", { class: "inp", type: "text", placeholder: "Mot de passe temporaire (8 caractères min.)" });
    return h("div", {}, h("h2", {}, "Ajouter un membre"), nom, pre, role, wa, em, pw,
      h("button", { class: "btn", onclick: async () => {
        const w = digits(wa.value);
        if (nom.value.trim().length < 2 || pre.value.trim().length < 2 || /[<>]/.test(nom.value + pre.value)) return toast("Nom et prénom obligatoires.", true);
        if (w.length < 8 || w.length > 15) return toast("Numéro WhatsApp invalide.", true);
        if (pw.value.length < 8) return toast("Mot de passe temporaire : 8 caractères minimum.", true);
        try {
          const { uid, login } = await createStaff({ email: em.value, whatsapp: w, password: pw.value });
          await setDoc(doc(db, "users", uid), { role: role.value, nom: nom.value.trim(), prenom: pre.value.trim(), whatsapp: w, email: login, actif: true, mustChange: true, restaurant: BRAND });
          toast("Membre ajouté. Identifiant : " + login + ". Il choisira son mot de passe à sa 1re connexion."); [nom, pre, wa, em, pw].forEach(i => i.value = "");
        } catch (e) { toast((e.code || "").includes("email-already") ? "Ce membre existe déjà." : err(e), true); }
      } }, "+ Ajouter un membre"),
      h("h2", {}, "Personnel (" + staff.length + ")"),
      ...staff.map(u => h("div", { class: "card" }, h("b", {}, ((u.prenom || "") + " " + (u.nom || "")).trim() + " — " + (ROLES[u.role] || "?")),
        h("div", { class: "mut" }, (u.whatsapp || "") + (u.email ? " · " + u.email : "") + (u.actif === false ? " · DÉSACTIVÉ" : "")),
        u.id === auth.currentUser.uid ? null : h("button", { class: "btn sm " + (u.actif === false ? "green" : "red"), onclick: () => updateDoc(doc(db, "users", u.id), { actif: u.actif === false }).catch(e => toast(err(e), true)) }, u.actif === false ? "Réactiver" : "Désactiver"))));
  }
  function resaTab() {
    const list = [...resas].sort((a, b) => (a.date + a.heure) < (b.date + b.heure) ? -1 : 1);
    return h("div", {}, h("h2", {}, "Réservations (" + resas.length + ")"),
      ...list.map(r => h("div", { class: "card" }, h("b", {}, r.code + " · " + r.nom + " · " + r.personnes + " pers."), h("div", {}, new Date(r.date).toLocaleDateString("fr-FR") + " à " + r.heure + (r.table ? " · " + nice(r.table) : "")),
        h("div", { class: "prix" }, { en_attente: "À confirmer", confirmee: "Confirmée ✅", annulee: "Annulée" }[r.statut]),
        h("a", { class: "btn sm dark", href: "https://wa.me/" + r.whatsapp, target: "_blank", rel: "noopener" }, "WhatsApp"), " ",
        r.statut === "confirmee" ? null : h("button", { class: "btn sm green", onclick: () => updateDoc(doc(db, "reservations", r.id), { statut: "confirmee" }).catch(e => toast(err(e), true)) }, "Confirmer"), " ",
        r.statut === "annulee" ? null : h("button", { class: "btn sm red", onclick: () => updateDoc(doc(db, "reservations", r.id), { statut: "annulee" }).catch(e => toast(err(e), true)) }, "Annuler"))));
  }
  show(header("Patron", logoutBtn()), out);
  listen(query(collection(db, "finance"), where("createdAt", ">=", Timestamp.fromDate(w0))), s => { fin = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "dash") draw(); });
  listen(query(collection(db, "orders"), where("createdAt", ">=", Timestamp.fromDate(w0))), s => { ord = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "dash") draw(); });
  listen(query(collection(db, "avis"), where("date", ">=", Timestamp.fromDate(w0))), s => { avis = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "dash") draw(); });
  listen(collection(db, "menu"), s => { menu = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "menu") draw(); });
  listen(collection(db, "tables"), s => { tables = s.docs.map(d => d.id).sort((a, b) => parseInt(a.slice(6)) - parseInt(b.slice(6))); if (tab === "tables") draw(); });
  listen(collection(db, "secrets"), s => { secrets = {}; s.docs.forEach(d => secrets[d.id] = d.data().codeSecret); if (tab === "tables") draw(); });
  listen(collection(db, "users"), s => { staff = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "staff") draw(); });
  listen(collection(db, "reservations"), s => { resas = s.docs.map(d => ({ id: d.id, ...d.data() })); if (tab === "resa") draw(); });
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
    if (P.has("admin") || P.has("staff") || document.body.hasAttribute("data-staff")) return login();
    if (!user) await signInAnonymously(auth);
    visitorHome();
  } catch (e) { toast(err(e)); }
});
