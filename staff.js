// Gestion du personnel : connexion (email ou WhatsApp), création de comptes, changement de mot de passe.
// Les mots de passe sont gardés (hachés) par Firebase Authentication, jamais dans Firestore.
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updatePassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { auth, CFG } from "./firebase-config.js";

export const ROLES = { admin: "Patron", serveur: "Serveur", cuisinier: "Cuisinier" };
export const digits = s => (s || "").replace(/\D/g, "");
const phoneEmail = w => digits(w) + "@staff.restosmart.bj";   // identifiant technique pour se connecter avec le numéro WhatsApp
export const toEmail = id => (id || "").includes("@") ? id.trim() : phoneEmail(id);

export const signInStaff = (id, pw) => signInWithEmailAndPassword(auth, toEmail(id), pw);
export const changeMyPassword = pw => updatePassword(auth.currentUser, pw);

// Crée le compte SANS déconnecter le patron (on utilise une 2e instance Firebase temporaire)
export async function createStaff({ email, whatsapp, password }) {
  const login = email && email.trim() ? email.trim() : phoneEmail(whatsapp);
  const sec = initializeApp(CFG, "staff-" + Date.now());
  try {
    const a = getAuth(sec), c = await createUserWithEmailAndPassword(a, login, password);
    const uid = c.user.uid; await signOut(a);
    return { uid, login };
  } finally { deleteApp(sec); }
}
