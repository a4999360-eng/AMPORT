// Owner-Only Firestore Product Manager (admin.html)
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  doc,
  setDoc,
  updateDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const OWNER_UID = "Pk6WrtcPMVZXt9Tu0lbt3G0UdZE2";

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

const SIZES = ["S", "M", "L", "XL"];
const loginCard = document.getElementById("admin-login-card");
const deniedCard = document.getElementById("admin-denied-card");
const deniedUidEl = document.getElementById("admin-denied-uid");
const deniedSignOutBtn = document.getElementById("admin-denied-signout-btn");
const workspace = document.getElementById("admin-workspace");
const signInBtn = document.getElementById("admin-signin-btn");
const signOutBtn = document.getElementById("admin-signout-btn");
const authStatus = document.getElementById("admin-auth-status");
const uidEl = document.getElementById("admin-uid-value");
const copyUidBtn = document.getElementById("admin-copy-uid-btn");
const signedNameEl = document.getElementById("admin-signed-name");
const alertBox = document.getElementById("admin-alert-box");
const listEl = document.getElementById("admin-products-list");
const form = document.getElementById("admin-product-form");
const formModeEl = document.getElementById("admin-form-mode");
const resetFormBtn = document.getElementById("admin-reset-form-btn");
const seedBtn = document.getElementById("admin-seed-btn");
const reloadBtn = document.getElementById("admin-reload-btn");
const rulesCodeEl = document.getElementById("admin-rules-code");
const copyRulesBtn = document.getElementById("admin-copy-rules-btn");

let currentProducts = [];
let editingId = null;

function showAlert(msg, isError = false) {
  alertBox.hidden = false;
  alertBox.textContent = msg;
  alertBox.style.borderColor = isError ? "#C92A2A" : "var(--black)";
}

function clearAlert() {
  alertBox.hidden = true;
  alertBox.textContent = "";
}

function escapeHtml(val) {
  return String(val == null ? "" : val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function friendlyFirestoreError(err) {
  const code = (err && err.code) || "";
  if (code === "permission-denied") {
    return "تم رفض الصلاحية من Firestore (permission-denied). انسخ القواعد بالأسفل مع الـ UID بتاعك وضعها في Firebase Console → Firestore → Rules ثم اضغط Publish.";
  }
  return `خطأ: ${(err && err.message) || code || "تعذّر الاتصال بـ Firestore"}`;
}

function isOwnerSignedIn() {
  return Boolean(auth.currentUser && auth.currentUser.uid === OWNER_UID);
}

function updateRulesSnippet() {
  const rulesText = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /products/{productId} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == "${OWNER_UID}";
    }
  }
}`;
  rulesCodeEl.textContent = rulesText;
}

function sanitizeAssetPath(val) {
  const s = String(val || "").trim().replace(/^\/+/, "");
  return s.startsWith("assets/") ? s : "assets/" + s;
}

function populateForm(p) {
  editingId = p.id;
  formModeEl.textContent = `EDIT PRODUCT // ${p.id}`;
  resetFormBtn.hidden = false;

  form.elements.id.value = p.id;
  form.elements.id.readOnly = true;
  form.elements.batch.value = p.batch || "BATCH 001";
  form.elements.nameAr.value = p.nameAr || "";
  form.elements.nameEn.value = p.nameEn || "";
  form.elements.colorKey.value = p.colorKey || "";
  form.elements.sortOrder.value = p.sortOrder || 1;
  form.elements.colorAr.value = p.colorAr || "";
  form.elements.colorEn.value = p.colorEn || "";
  form.elements.priceEGP.value = p.priceEGP || 1000;
  form.elements.priceUSD.value = p.priceUSD || 25;
  form.elements.frontImage.value = (p.images && p.images.front) || "assets/hoodie-black-front.jpg";
  form.elements.backImage.value = (p.images && p.images.back) || "assets/hoodie-black-back.jpg";
  form.elements.shortAr.value = p.shortAr || "";
  form.elements.shortEn.value = p.shortEn || "";
  form.elements.hidden.checked = p.hidden === true;

  SIZES.forEach((sz) => {
    const v = (p.variations && p.variations[sz]) || {};
    form.elements[`stock_${sz}`].value = Number.isFinite(Number(v.stock)) ? Number(v.stock) : 0;
    form.elements[`sku_${sz}`].value = v.sku || `${p.id.toUpperCase()}-${sz}`;
  });

  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetForm() {
  editingId = null;
  formModeEl.textContent = "ADD NEW PRODUCT";
  resetFormBtn.hidden = true;
  form.reset();
  form.elements.id.readOnly = false;
  form.elements.batch.value = "BATCH 001";
  form.elements.priceEGP.value = 1000;
  form.elements.priceUSD.value = 25;
  form.elements.sortOrder.value = currentProducts.length + 1;
  form.elements.frontImage.value = "assets/hoodie-black-front.jpg";
  form.elements.backImage.value = "assets/hoodie-black-back.jpg";
  SIZES.forEach((sz) => {
    form.elements[`stock_${sz}`].value = 5;
    form.elements[`sku_${sz}`].value = "";
  });
}

function renderProductsList() {
  if (currentProducts.length === 0) {
    listEl.innerHTML = `
      <div class="doc-card" style="text-align:center;">
        <p style="margin:0 0 12px;">مفيش منتجات مسجلة في Firestore collection <code>products</code> لسه (المتجر حاليًا يعرض البيانات الافتراضية).</p>
        <p style="margin:0; font-size:0.86rem;">اضغط على <strong>"رفع منتجات البداية (Batch 001) إلى Firestore"</strong> بالأعلى أو أضف منتجًا جديدًا من النموذج.</p>
      </div>`;
    return;
  }

  listEl.innerHTML = "";
  currentProducts.forEach((p) => {
    const totalStock = SIZES.reduce((sum, sz) => sum + Number((p.variations && p.variations[sz] && p.variations[sz].stock) || 0), 0);
    const card = document.createElement("article");
    card.className = "admin-item-card" + (p.hidden ? " is-hidden-product" : "");

    const top = document.createElement("div");
    top.className = "admin-item-top";

    const thumb = document.createElement("div");
    thumb.className = "admin-item-thumb";
    const img = document.createElement("img");
    img.src = (p.images && p.images.front) || "assets/hoodie-black-front.jpg";
    img.alt = p.nameEn || p.id;
    thumb.appendChild(img);

    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.style.display = "block";
    title.style.fontSize = "1rem";
    title.textContent = `${p.nameAr || p.nameEn} (${p.colorKey || ""})`;

    const meta = document.createElement("div");
    meta.style.fontSize = "0.82rem";
    meta.style.color = "var(--muted)";
    meta.style.marginTop = "4px";
    meta.textContent = `ID: ${p.id} · ${p.priceEGP} EGP / $${p.priceUSD} USD · إجمالي المخزون: ${totalStock} · ${p.hidden ? "مخفي (Hidden)" : "ظاهر بالمتجر"}`;

    info.appendChild(title);
    info.appendChild(meta);
    top.appendChild(thumb);
    top.appendChild(info);
    card.appendChild(top);

    // Inline Quick Stock Editor per Size
    const stockGrid = document.createElement("div");
    stockGrid.className = "admin-stock-grid";
    const stockInputs = {};

    SIZES.forEach((sz) => {
      const cell = document.createElement("div");
      cell.className = "admin-size-cell";
      const lbl = document.createElement("label");
      const szSpan = document.createElement("span");
      szSpan.textContent = sz;
      const skuSpan = document.createElement("span");
      skuSpan.textContent = (p.variations && p.variations[sz] && p.variations[sz].sku) || "";
      lbl.appendChild(szSpan);
      lbl.appendChild(skuSpan);
      const inp = document.createElement("input");
      inp.type = "number";
      inp.min = "0";
      inp.value = Number((p.variations && p.variations[sz] && p.variations[sz].stock) || 0);
      stockInputs[sz] = inp;
      cell.appendChild(lbl);
      cell.appendChild(inp);
      stockGrid.appendChild(cell);
    });
    card.appendChild(stockGrid);

    const actions = document.createElement("div");
    actions.className = "admin-actions-row";

    const saveStockBtn = document.createElement("button");
    saveStockBtn.type = "button";
    saveStockBtn.className = "btn btn-primary btn-sm";
    saveStockBtn.textContent = "حفظ المخزون";
    saveStockBtn.addEventListener("click", async () => {
      if (!isOwnerSignedIn()) return;
      clearAlert();
      const nextVariations = { ...(p.variations || {}) };
      SIZES.forEach((sz) => {
        const cur = nextVariations[sz] || { sku: `${p.id.toUpperCase()}-${sz}`, stock: 0 };
        nextVariations[sz] = {
          sku: cur.sku,
          stock: Math.max(0, parseInt(stockInputs[sz].value || "0", 10))
        };
      });
      try {
        await updateDoc(doc(db, "products", p.id), {
          variations: nextVariations,
          updatedAt: new Date().toISOString()
        });
        showAlert(`تم تحديث مخزون ${p.id} بنجاح.`);
        await loadProducts();
      } catch (err) {
        showAlert(friendlyFirestoreError(err), true);
      }
    });

    const toggleHideBtn = document.createElement("button");
    toggleHideBtn.type = "button";
    toggleHideBtn.className = "btn btn-outline btn-sm";
    toggleHideBtn.textContent = p.hidden ? "إظهار في المتجر" : "إخفاء من المتجر";
    toggleHideBtn.addEventListener("click", async () => {
      if (!isOwnerSignedIn()) return;
      clearAlert();
      try {
        await updateDoc(doc(db, "products", p.id), {
          hidden: !p.hidden,
          updatedAt: new Date().toISOString()
        });
        showAlert(!p.hidden ? `تم إخفاء ${p.id} من المتجر العام.` : `تم إظهار ${p.id} في المتجر.`);
        await loadProducts();
      } catch (err) {
        showAlert(friendlyFirestoreError(err), true);
      }
    });

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-outline btn-sm";
    editBtn.textContent = "تعديل كامل";
    editBtn.addEventListener("click", () => populateForm(p));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-outline btn-sm";
    delBtn.style.borderColor = "#7a1c1c";
    delBtn.textContent = "حذف";
    delBtn.addEventListener("click", async () => {
      if (!isOwnerSignedIn()) return;
      if (!window.confirm(`هل أنت متأكد من حذف المنتج "${p.id}" نهائيًا من Firestore؟`)) return;
      clearAlert();
      try {
        await deleteDoc(doc(db, "products", p.id));
        showAlert(`تم حذف ${p.id}.`);
        if (editingId === p.id) resetForm();
        await loadProducts();
      } catch (err) {
        showAlert(friendlyFirestoreError(err), true);
      }
    });

    actions.appendChild(saveStockBtn);
    actions.appendChild(toggleHideBtn);
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    card.appendChild(actions);

    listEl.appendChild(card);
  });
}

async function loadProducts() {
  if (!isOwnerSignedIn()) return;
  try {
    const snap = await getDocs(collection(db, "products"));
    const rows = [];
    snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
    rows.sort((a, b) => (a.sortOrder || 999) - (b.sortOrder || 999) || a.id.localeCompare(b.id));
    currentProducts = rows;
    renderProductsList();
  } catch (err) {
    const errCard = document.createElement("div");
    errCard.className = "doc-card";
    errCard.textContent = friendlyFirestoreError(err);
    listEl.innerHTML = "";
    listEl.appendChild(errCard);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isOwnerSignedIn()) return;
  clearAlert();

  const rawId = (editingId || form.elements.id.value).trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-");
  if (!rawId) {
    showAlert("أدخل معرّف المنتج باللغة الإنجليزية بدون مسافات.", true);
    return;
  }

  const targetRef = doc(db, "products", rawId);

  try {
    if (!editingId) {
      const existingSnap = await getDoc(targetRef);
      if (existingSnap.exists() || currentProducts.some((p) => p.id === rawId)) {
        showAlert(`معرّف المنتج "${rawId}" موجود بالفعل. اختر معرّفًا جديدًا أو استخدم "تعديل كامل" على المنتج الموجود.`, true);
        return;
      }
    }
  } catch (err) {
    showAlert(friendlyFirestoreError(err), true);
    return;
  }

  const variations = {};
  SIZES.forEach((sz) => {
    const skuInput = form.elements[`sku_${sz}`].value.trim();
    const stockInput = parseInt(form.elements[`stock_${sz}`].value || "0", 10);
    variations[sz] = {
      sku: skuInput || `${rawId.toUpperCase()}-${sz}`,
      stock: Math.max(0, Number.isFinite(stockInput) ? stockInput : 0)
    };
  });

  const frontImg = sanitizeAssetPath(form.elements.frontImage.value);
  const backImg = sanitizeAssetPath(form.elements.backImage.value);

  const payload = {
    slug: rawId,
    batch: form.elements.batch.value.trim() || "BATCH 001",
    category: "hoodies",
    categoryAr: "هوديز",
    categoryEn: "Hoodies",
    featured: true,
    isDrop: true,
    isNew: true,
    hidden: form.elements.hidden.checked,
    sortOrder: Math.max(1, parseInt(form.elements.sortOrder.value || "1", 10)),
    nameAr: form.elements.nameAr.value.trim(),
    nameEn: form.elements.nameEn.value.trim(),
    colorKey: form.elements.colorKey.value.trim().toLowerCase(),
    colorAr: form.elements.colorAr.value.trim(),
    colorEn: form.elements.colorEn.value.trim(),
    priceEGP: Math.max(1, Number(form.elements.priceEGP.value || 1000)),
    priceUSD: Math.max(1, Number(form.elements.priceUSD.value || 25)),
    isPrototype: true,
    images: {
      front: frontImg,
      back: backImg,
      detail: frontImg
    },
    shortAr: form.elements.shortAr.value.trim(),
    shortEn: form.elements.shortEn.value.trim(),
    fabricAr: "خامة تقيلة مناسبة للشارع والطقس البارد (عينة مبدئية قابلة للتحديث).",
    fabricEn: "Heavyweight brushed cotton-blend fleece (sample spec, editable before launch).",
    careAr: "يُغسل مقلوبًا بماء بارد، بدون مبيض، ولا يُكوى على التطريز مباشرة.",
    careEn: "Machine wash cold inside out. Do not bleach. Do not iron directly over embroidery.",
    variations,
    updatedAt: new Date().toISOString()
  };

  try {
    if (editingId) {
      await setDoc(targetRef, payload, { merge: true });
      showAlert(`تم تعديل المنتج ${rawId} بنجاح.`);
    } else {
      await setDoc(targetRef, payload);
      showAlert(`تمت إضافة المنتج ${rawId} بنجاح.`);
    }
    resetForm();
    await loadProducts();
  } catch (err) {
    showAlert(friendlyFirestoreError(err), true);
  }
});

resetFormBtn.addEventListener("click", resetForm);
reloadBtn.addEventListener("click", loadProducts);

seedBtn.addEventListener("click", async () => {
  if (!isOwnerSignedIn()) return;
  clearAlert();
  const defaults = (window.AMPORT_DATA && window.AMPORT_DATA.products) || [];
  if (defaults.length === 0) return;

  try {
    let added = 0;
    let skipped = 0;
    for (let i = 0; i < defaults.length; i++) {
      const p = defaults[i];
      const ref = doc(db, "products", p.id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        skipped++;
        continue;
      }
      await setDoc(ref, { ...p, hidden: false, sortOrder: i + 1, updatedAt: new Date().toISOString() });
      added++;
    }
    showAlert(`تم رفع ${added} منتج جديد إلى Firestore${skipped ? ` (تم تخطي ${skipped} موجود مسبقًا لعدم استبداله)` : ""}.`);
    await loadProducts();
  } catch (err) {
    showAlert(friendlyFirestoreError(err), true);
  }
});

signInBtn.addEventListener("click", async () => {
  authStatus.textContent = "جاري فتح نافذة Google...";
  try {
    await signInWithPopup(auth, provider);
    authStatus.textContent = "";
  } catch (err) {
    authStatus.textContent = `تعذّر تسجيل الدخول: ${(err && err.message) || ""}`;
  }
});

signOutBtn.addEventListener("click", async () => {
  await signOut(auth);
});

if (deniedSignOutBtn) {
  deniedSignOutBtn.addEventListener("click", async () => {
    await signOut(auth);
  });
}

copyUidBtn.addEventListener("click", async () => {
  const uid = uidEl.textContent.trim();
  if (!uid) return;
  try {
    await navigator.clipboard.writeText(uid);
    copyUidBtn.textContent = "تم النسخ ✓";
    setTimeout(() => {
      copyUidBtn.textContent = "نسخ UID";
    }, 2000);
  } catch {}
});

copyRulesBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(rulesCodeEl.textContent);
    copyRulesBtn.textContent = "تم النسخ ✓";
    setTimeout(() => {
      copyRulesBtn.textContent = "نسخ القواعد";
    }, 2000);
  } catch {}
});

onAuthStateChanged(auth, async (user) => {
  if (user && user.uid === OWNER_UID) {
    loginCard.hidden = true;
    if (deniedCard) deniedCard.hidden = true;
    workspace.hidden = false;
    signOutBtn.hidden = false;
    uidEl.textContent = user.uid;
    signedNameEl.textContent = `مسجّل الدخول باسم: ${user.displayName || "Owner"}`;
    updateRulesSnippet();
    resetForm();
    await loadProducts();
  } else if (user) {
    loginCard.hidden = true;
    workspace.hidden = true;
    if (deniedCard) deniedCard.hidden = false;
    if (deniedUidEl) deniedUidEl.textContent = `UID: ${user.uid}`;
    signOutBtn.hidden = false;
    uidEl.textContent = "";
    currentProducts = [];
    listEl.innerHTML = "";
    clearAlert();
  } else {
    loginCard.hidden = false;
    if (deniedCard) deniedCard.hidden = true;
    workspace.hidden = true;
    signOutBtn.hidden = true;
    uidEl.textContent = "";
    currentProducts = [];
    clearAlert();
  }
});
