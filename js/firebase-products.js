// Public Firestore "products" loader with automatic fallback to js/store-data.js
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

function normalizeProduct(docId, raw) {
  const data = raw || {};
  const vars = data.variations || {};
  const defaultSizes = ["S", "M", "L", "XL"];
  const normalizedVars = {};

  defaultSizes.forEach((sz) => {
    const v = vars[sz] || {};
    normalizedVars[sz] = {
      sku: String(v.sku || `${docId.toUpperCase()}-${sz}`),
      stock: Number.isFinite(Number(v.stock)) ? Math.max(0, Number(v.stock)) : 0
    };
  });

  // Preserve any extra custom sizes if present
  Object.keys(vars).forEach((sz) => {
    if (!normalizedVars[sz] && vars[sz]) {
      normalizedVars[sz] = {
        sku: String(vars[sz].sku || `${docId.toUpperCase()}-${sz}`),
        stock: Number.isFinite(Number(vars[sz].stock)) ? Math.max(0, Number(vars[sz].stock)) : 0
      };
    }
  });

  const frontImg = (data.images && data.images.front) || data.frontImage || "assets/hoodie-black-front.jpg";
  const backImg = (data.images && data.images.back) || data.backImage || frontImg;
  const detailImg = (data.images && data.images.detail) || frontImg;

  return {
    id: docId,
    slug: String(data.slug || docId),
    batch: String(data.batch || "BATCH 001"),
    category: String(data.category || "hoodies"),
    categoryAr: String(data.categoryAr || "هوديز"),
    categoryEn: String(data.categoryEn || "Hoodies"),
    featured: data.featured !== false,
    isDrop: data.isDrop !== false,
    isNew: data.isNew !== false,
    hidden: data.hidden === true,
    sortOrder: Number.isFinite(Number(data.sortOrder)) ? Number(data.sortOrder) : 999,
    nameAr: String(data.nameAr || data.nameEn || docId),
    nameEn: String(data.nameEn || data.nameAr || docId),
    colorKey: String(data.colorKey || "black"),
    colorAr: String(data.colorAr || data.colorKey || ""),
    colorEn: String(data.colorEn || data.colorKey || ""),
    priceEGP: Number.isFinite(Number(data.priceEGP)) ? Number(data.priceEGP) : 1000,
    priceUSD: Number.isFinite(Number(data.priceUSD)) ? Number(data.priceUSD) : 25,
    isPrototype: data.isPrototype !== false,
    images: {
      front: frontImg,
      back: backImg,
      detail: detailImg
    },
    shortAr: String(data.shortAr || ""),
    shortEn: String(data.shortEn || ""),
    fabricAr: String(data.fabricAr || "خامة تقيلة مناسبة للشارع والطقس البارد."),
    fabricEn: String(data.fabricEn || "Heavyweight brushed cotton-blend fleece."),
    careAr: String(data.careAr || "يُغسل مقلوبًا بماء بارد، بدون مبيض، ولا يُكوى على التطريز مباشرة."),
    careEn: String(data.careEn || "Machine wash cold inside out. Do not bleach. Do not iron directly over embroidery."),
    variations: normalizedVars
  };
}

const CACHE_KEY = "amport_fs_products_cache_v1";
const CACHE_TTL_MS = 60 * 1000;

function applyCachedProductsIfFresh() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items) || Date.now() - parsed.ts > CACHE_TTL_MS) return false;
    window.AMPORT_DATA.products = parsed.items;
    window.AMPORT_DATA.source = "firestore-cache";
    window.dispatchEvent(new CustomEvent("amport:products-loaded", { detail: { source: "firestore-cache", count: parsed.items.length } }));
    window.dispatchEvent(new CustomEvent("amport:statechange"));
    return true;
  } catch {
    return false;
  }
}

async function loadProductsFromFirestore() {
  if (!window.AMPORT_DATA) return;

  applyCachedProductsIfFresh();

  try {
    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    const db = getFirestore(app);
    const snapshot = await getDocs(collection(db, "products"));

    if (snapshot.empty) {
      // Keep fallback products from js/store-data.js when Firestore has no docs yet
      window.AMPORT_DATA.source = "fallback";
      try { sessionStorage.removeItem(CACHE_KEY); } catch {}
      return;
    }

    const loaded = [];
    snapshot.forEach((docSnap) => {
      const item = normalizeProduct(docSnap.id, docSnap.data());
      if (!item.hidden) {
        loaded.push(item);
      }
    });

    loaded.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), items: loaded }));
    } catch {}

    window.AMPORT_DATA.products = loaded;
    window.AMPORT_DATA.source = "firestore";
    window.dispatchEvent(new CustomEvent("amport:products-loaded", { detail: { source: "firestore", count: loaded.length } }));
    window.dispatchEvent(new CustomEvent("amport:statechange"));
  } catch (err) {
    // Silent fallback to js/store-data.js
    if (!window.AMPORT_DATA.source) {
      window.AMPORT_DATA.source = "fallback";
    }
  }
}

loadProductsFromFirestore();
