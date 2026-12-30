// AMPORT Store State Engine: Cart, Wishlist, Currency (EGP/USD), Language (AR/EN), Coupons & Orders
window.AMPORT_STORE = (function () {
  const KEYS = {
    CART: "amport_cart_v1",
    WISH: "amport_wish_v1",
    LANG: "amport_lang_v1",
    CURR: "amport_curr_v1",
    COUPON: "amport_coupon_v1",
    ORDERS: "amport_orders_v1",
    NOTIFY: "amport_notify_v1",
    NEWS: "amport_newsletter_v1",
    USER: "amport_user_v1"
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function getLang() {
    const l = localStorage.getItem(KEYS.LANG);
    return l === "en" ? "en" : "ar";
  }

  function setLang(lang) {
    localStorage.setItem(KEYS.LANG, lang === "en" ? "en" : "ar");
    applyLang();
    window.dispatchEvent(new CustomEvent("amport:statechange"));
  }

  function getCurrency() {
    const c = localStorage.getItem(KEYS.CURR);
    return c === "USD" ? "USD" : "EGP";
  }

  function setCurrency(curr) {
    localStorage.setItem(KEYS.CURR, curr === "USD" ? "USD" : "EGP");
    window.dispatchEvent(new CustomEvent("amport:statechange"));
  }

  function formatPrice(egpVal, usdVal) {
    const curr = getCurrency();
    if (curr === "USD") {
      return "$" + Number(usdVal).toFixed(0) + " USD";
    }
    return Number(egpVal).toLocaleString("en-US") + " EGP";
  }

  function formatUnitFromCurr(val) {
    const curr = getCurrency();
    if (curr === "USD") return "$" + Number(val).toFixed(2) + " USD";
    return Number(val).toLocaleString("en-US") + " EGP";
  }

  function applyLang() {
    const lang = getLang();
    const dict = (window.AMPORT_I18N && window.AMPORT_I18N[lang]) || {};
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (dict[key]) el.textContent = dict[key];
    });

    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.textContent = lang === "ar" ? "EN" : "عربي";
    });
    document.querySelectorAll("[data-curr-toggle]").forEach((btn) => {
      btn.textContent = getCurrency();
    });
  }

  // Cart Operations
  function getCart() {
    return readJSON(KEYS.CART, []);
  }

  function saveCart(items) {
    writeJSON(KEYS.CART, items);
    window.dispatchEvent(new CustomEvent("amport:statechange"));
  }

  function getProduct(id) {
    return (window.AMPORT_DATA.products || []).find((p) => p.id === id);
  }

  function addToCart(productId, size, qty = 1) {
    const prod = getProduct(productId);
    if (!prod) return { ok: false, reason: "not_found" };
    const variation = prod.variations[size];
    if (!variation || variation.stock <= 0) {
      return { ok: false, reason: "out_of_stock" };
    }

    const cart = getCart();
    const existing = cart.find((i) => i.productId === productId && i.size === size);
    const desiredQty = (existing ? existing.qty : 0) + qty;
    if (desiredQty > variation.stock) {
      return { ok: false, reason: "exceeds_stock", max: variation.stock };
    }

    if (existing) {
      existing.qty = desiredQty;
    } else {
      cart.push({
        productId,
        size,
        sku: variation.sku,
        qty
      });
    }
    saveCart(cart);
    return { ok: true };
  }

  function updateCartQty(productId, size, delta) {
    const prod = getProduct(productId);
    const cart = getCart();
    const idx = cart.findIndex((i) => i.productId === productId && i.size === size);
    if (idx === -1) return;

    const next = cart[idx].qty + delta;
    if (next <= 0) {
      cart.splice(idx, 1);
    } else {
      const maxStock = prod && prod.variations[size] ? prod.variations[size].stock : 99;
      cart[idx].qty = Math.min(next, maxStock);
    }
    saveCart(cart);
  }

  function removeFromCart(productId, size) {
    const cart = getCart().filter((i) => !(i.productId === productId && i.size === size));
    saveCart(cart);
  }

  function clearCart() {
    saveCart([]);
    localStorage.removeItem(KEYS.COUPON);
    try {
      localStorage.removeItem("amport_draft_id_v1");
      sessionStorage.removeItem("amport_draft_consent_v1");
    } catch {}
  }

  function getSessionKey() {
    const k = "amport_session_key_v1";
    let val = localStorage.getItem(k);
    if (!val) {
      val = "sess_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(k, val);
    }
    return val;
  }

  function getDraftId() {
    return localStorage.getItem("amport_draft_id_v1") || "";
  }

  function setDraftId(id) {
    if (id) localStorage.setItem("amport_draft_id_v1", String(id));
  }

  function restoreRecoveredCart(data) {
    if (!data || !Array.isArray(data.items) || data.items.length === 0) return false;
    const sanitized = [];
    data.items.forEach((it) => {
      const prod = getProduct(it.productId);
      const sz = String(it.size || "M");
      if (!prod) {
        sanitized.push({
          productId: String(it.productId),
          size: sz,
          sku: String(it.sku || `${it.productId}-${sz}`),
          qty: Math.max(1, Number(it.qty) || 1)
        });
        return;
      }
      const v = prod.variations && prod.variations[sz];
      const maxStock = v ? Number(v.stock) : 0;
      if (maxStock <= 0) return;
      sanitized.push({
        productId: prod.id,
        size: sz,
        sku: v.sku || `${prod.id.toUpperCase()}-${sz}`,
        qty: Math.min(Math.max(1, Number(it.qty) || 1), maxStock)
      });
    });

    if (sanitized.length === 0) return false;
    if (data.currency === "USD" || data.currency === "EGP") {
      localStorage.setItem(KEYS.CURR, data.currency);
    }
    if (data.couponCode) {
      localStorage.setItem(KEYS.COUPON, String(data.couponCode).trim().toUpperCase());
    }
    if (data.draftId) setDraftId(data.draftId);
    saveCart(sanitized);
    return true;
  }

  // Wishlist Operations
  function getWishlist() {
    return readJSON(KEYS.WISH, []);
  }

  function toggleWishlist(productId) {
    const list = getWishlist();
    const idx = list.indexOf(productId);
    let added = false;
    if (idx === -1) {
      list.push(productId);
      added = true;
    } else {
      list.splice(idx, 1);
    }
    writeJSON(KEYS.WISH, list);
    window.dispatchEvent(new CustomEvent("amport:statechange"));
    return added;
  }

  function isWished(productId) {
    return getWishlist().includes(productId);
  }

  // Coupons
  function getActiveCouponCode() {
    return localStorage.getItem(KEYS.COUPON) || "";
  }

  function applyCoupon(codeRaw) {
    const code = String(codeRaw || "").trim().toUpperCase();
    if (!code) {
      localStorage.removeItem(KEYS.COUPON);
      window.dispatchEvent(new CustomEvent("amport:statechange"));
      return { ok: true, cleared: true };
    }
    const c = (window.AMPORT_DATA.coupons || {})[code];
    if (!c) return { ok: false, reason: "invalid" };
    if (c.expires && new Date(c.expires) < new Date()) {
      return { ok: false, reason: "expired" };
    }
    localStorage.setItem(KEYS.COUPON, code);
    window.dispatchEvent(new CustomEvent("amport:statechange"));
    return { ok: true, coupon: c, code };
  }

  function calculateTotals(govCode) {
    const curr = getCurrency();
    const cart = getCart();
    let subtotal = 0;

    const detailed = cart.map((item) => {
      const p = getProduct(item.productId);
      if (!p) return null;
      const unit = curr === "USD" ? p.priceUSD : p.priceEGP;
      const line = unit * item.qty;
      subtotal += line;
      return { ...item, product: p, unit, line };
    }).filter(Boolean);

    const code = getActiveCouponCode();
    const coupon = code ? window.AMPORT_DATA.coupons[code] : null;
    let discount = 0;
    if (coupon && subtotal > 0) {
      if (coupon.type === "percent") {
        discount = Math.round((subtotal * coupon.value) / 100);
      } else if (coupon.type === "fixed_egp") {
        discount = curr === "USD" ? Math.round(coupon.value / 40) : coupon.value;
      }
      discount = Math.min(discount, subtotal);
    }

    let shipping = 0;
    let govObj = null;
    if (govCode) {
      govObj = (window.AMPORT_DATA.governorates || []).find((g) => g.code === govCode);
      if (govObj) {
        shipping = curr === "USD" ? govObj.feeUSD : govObj.feeEGP;
      }
    }

    const total = Math.max(0, subtotal - discount + shipping);
    return { curr, detailed, subtotal, discount, couponCode: code, shipping, govObj, total };
  }

  // WhatsApp Prefilled Message Builders
  function buildProductWhatsAppUrl(productId, size, qty) {
    const prod = getProduct(productId);
    if (!prod) return window.AMPORT_CONFIG.WHATSAPP_LINK;
    const curr = getCurrency();
    const price = curr === "USD" ? `$${prod.priceUSD} USD` : `${prod.priceEGP} EGP`;
    const sku = prod.variations[size] ? prod.variations[size].sku : prod.id;
    const pageUrl = window.location.origin + "/product.html?id=" + encodeURIComponent(prod.id);
    const msg = [
      "أهلاً AMPORT، عايز أطلب القطعة دي:",
      `• المنتج: ${prod.nameAr}`,
      `• اللون: ${prod.colorAr}`,
      `• المقاس: ${size} (SKU: ${sku})`,
      `• الكمية: ${qty}`,
      `• السعر المعلن: ${price}`,
      `• الرابط: ${pageUrl}`
    ].join("\n");

    return `https://wa.me/${window.AMPORT_CONFIG.WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;
  }

  function buildOrderWhatsAppUrl(order) {
    const itemsLines = order.items.map(
      (it, idx) =>
        `${idx + 1}) ${it.nameAr} | اللون: ${it.colorAr} | المقاس: ${it.size} | SKU: ${it.sku} | الكمية: ${it.qty} | الإجمالي: ${it.lineFormatted}`
    );

    const msg = [
      `طلب جديد من متجر AMPORT`,
      `رقم الطلب: ${order.id}`,
      `المصدر: Website -> WhatsApp`,
      `------------------`,
      `الاسم: ${order.customer.name}`,
      `الموبايل: ${order.customer.phone}`,
      order.customer.email ? `الإيميل: ${order.customer.email}` : null,
      `المحافظة: ${order.customer.govAr} (${order.customer.govEn})`,
      `المدينة/المنطقة: ${order.customer.city}`,
      `العنوان بالتفصيل: ${order.customer.address}`,
      order.customer.notes ? `ملاحظات: ${order.customer.notes}` : null,
      `------------------`,
      `المنتجات:`,
      ...itemsLines,
      `------------------`,
      `وسيلة الدفع: ${order.paymentLabel}`,
      order.couponCode ? `كود الخصم: ${order.couponCode} (-${order.discountFormatted})` : null,
      `الشحن (${order.eta}): ${order.shippingFormatted}`,
      `الإجمالي النهائي المطلوب (${order.currency}): ${order.totalFormatted}`
    ]
      .filter(Boolean)
      .join("\n");

    return `https://wa.me/${window.AMPORT_CONFIG.WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;
  }

  function saveOrder(order) {
    const orders = readJSON(KEYS.ORDERS, []);
    orders.unshift(order);
    writeJSON(KEYS.ORDERS, orders);
    return order;
  }

  function findOrder(orderId, phoneLast4) {
    const orders = readJSON(KEYS.ORDERS, []);
    return orders.find(
      (o) =>
        o.id.toUpperCase() === String(orderId || "").trim().toUpperCase() &&
        (!phoneLast4 || o.customer.phone.endsWith(String(phoneLast4).trim()))
    );
  }

  function getOrders() {
    return readJSON(KEYS.ORDERS, []);
  }

  function saveNotifyRequest(emailOrPhone, productId, size) {
    const list = readJSON(KEYS.NOTIFY, []);
    list.push({ contact: emailOrPhone, productId, size, at: new Date().toISOString() });
    writeJSON(KEYS.NOTIFY, list);
  }

  function saveNewsletter(email) {
    const list = readJSON(KEYS.NEWS, []);
    list.push({ email, at: new Date().toISOString() });
    writeJSON(KEYS.NEWS, list);
  }

  // Google Sign-In User Session
  function parseJwt(token) {
    try {
      const base64Url = String(token || "").split(".")[1];
      if (!base64Url) return null;
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        window
          .atob(base64)
          .split("")
          .map(function (c) {
            return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
          })
          .join("")
      );
      return JSON.parse(jsonPayload);
    } catch {
      return null;
    }
  }

  function getUser() {
    return readJSON(KEYS.USER, null);
  }

  function setUser(user) {
    if (!user) {
      localStorage.removeItem(KEYS.USER);
    } else {
      writeJSON(KEYS.USER, {
        sub: user.sub || "",
        name: user.name || "",
        email: user.email || "",
        picture: user.picture || "",
        provider: user.provider || "google"
      });
    }
    window.dispatchEvent(new CustomEvent("amport:statechange"));
  }

  function logoutUser() {
    localStorage.removeItem(KEYS.USER);
    if (window.google && window.google.accounts && window.google.accounts.id) {
      try {
        window.google.accounts.id.disableAutoSelect();
      } catch {}
    }
    window.dispatchEvent(new CustomEvent("amport:statechange"));
  }

  return {
    getLang,
    setLang,
    applyLang,
    getCurrency,
    setCurrency,
    formatPrice,
    formatUnitFromCurr,
    getCart,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    getWishlist,
    toggleWishlist,
    isWished,
    getActiveCouponCode,
    applyCoupon,
    calculateTotals,
    buildProductWhatsAppUrl,
    buildOrderWhatsAppUrl,
    saveOrder,
    findOrder,
    getOrders,
    saveNotifyRequest,
    saveNewsletter,
    parseJwt,
    getUser,
    setUser,
    logoutUser,
    getSessionKey,
    getDraftId,
    setDraftId,
    restoreRecoveredCart,
    getProduct
  };
})();
