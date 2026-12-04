// ⚠️ À REMPLACER PAR VOS CLÉS : Console Firebase > Paramètres du projet > Vos applications > Configuration.
// Ces clés web ne sont pas secrètes : la vraie protection, ce sont les règles Firestore (firestore.rules).
// Ne mettez JAMAIS de clé admin / compte de service ici.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const app = initializeApp({
  apiKey: "VOTRE_API_KEY",
  authDomain: "VOTRE_PROJET.firebaseapp.com",
  projectId: "VOTRE_PROJET",
  appId: "VOTRE_APP_ID"
});
export const auth = getAuth(app);
export const db = getFirestore(app);
