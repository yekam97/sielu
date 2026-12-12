import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
    apiKey: "AIzaSyCbdRfWrH41JqVs6bzeMykwjoIqumE0Tdg",
    authDomain: "sielu-438b8.firebaseapp.com",
    projectId: "sielu-438b8",
    storageBucket: "sielu-438b8.firebasestorage.app",
    messagingSenderId: "385992075499",
    appId: "1:385992075499:web:49d0570faa2420dba376ae",
    measurementId: "G-HG2RRHP0J0"
};

// Los productos viven en la base de Briolight (colección productos_sielu).
// El proyecto de Sielu queda solo para las estadísticas de visitas.
const catalogoConfig = {
    apiKey: "AIzaSyAuLmivUAQ60MnmBywTJVOLHSqcmGoixIw",
    authDomain: "briolight-77395.firebaseapp.com",
    projectId: "briolight-77395",
    storageBucket: "briolight-77395.firebasestorage.app",
    messagingSenderId: "470324164635",
    appId: "1:470324164635:web:ffed3b2012b0c3ba11e0be",
    measurementId: "G-8E8VWKP1RF"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(initializeApp(catalogoConfig, 'catalogo'));
export const analytics = getAnalytics(app);
