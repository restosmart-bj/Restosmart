// Config Firebase du projet RestoSmart.
// Ces clés web ne sont pas secrètes : la sécurité vient des règles Firestore (firestore.rules).
// Ne mettez JAMAIS de clé admin / compte de service ici.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyDbiXzmGQiVE6D17EljS0cBuaMnfsN4kpI",
  authDomain: "restosmart-18797.firebaseapp.com",
  projectId: "restosmart-18797",
  storageBucket: "restosmart-18797.firebasestorage.app",
  messagingSenderId: "701342546175",
  appId: "1:701342546175:web:db06aa4428a5aec516f4ca"
});
export const auth = getAuth(app);
export const db = getFirestore(app);
