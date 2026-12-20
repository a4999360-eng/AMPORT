/* ==========================================================================
   AMPORT Storefront Controller
   ========================================================================== */
(function () {
  const S = window.AMPORT_STORE;
  const D = window.AMPORT_DATA;
  const CFG = window.AMPORT_CONFIG;

  function showToast(msg) {
    let t = document.getElementById("amport-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "amport-toast";
      t.className = "toast-msg";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove("is-show"), 2600);
  }

  function isAr() {
    return S.getLang() === "ar";
  }

  // --------------------------------------------------------------------------
  // 1. Global Header Controls (Language, Currency, Mobile Drawer, Cart Drawer)
  // --------------------------------------------------------------------------
  function updateHeaderBadges() {
    const cartCount = S.getCart().reduce((acc, i) => acc + i.qty, 0);
    const wishCount = S.getWishlist().length;

    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.textContent = String(cartCount);
    });
    document.querySelectorAll("[data-wish-count]").forEach((el) => {
      el.textContent = String(wishCount);
    });
  }

  function renderCartDrawer() {
    const listEl = document.querySelector("[data-drawer-items]");
    const subtotalEl = document.querySelector("[data-drawer-subtotal]");
    if (!listEl) return;

    const totals = S.calculateTotals();
    if (totals.detailed.length === 0) {
      listEl.innerHTML = `<p style="color:var(--grey); text-align:center; padding:32px 0;">${
        isAr() ? "سلة المشتريات فاضية حاليًا." : "Your shopping bag is empty."
      }</p>`;
    } else {
      listEl.innerHTML = totals.detailed
        .map(
          (it) => `
          <div class="cart-item-row">
            <div class="cart-item-thumb">
              <img src="${it.product.images.front}" alt="${it.product.nameEn}" />
            </div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; justify-content:space-between; gap:8px; align-items:flex-start;">
                <strong style="font-size:0.86rem; color:var(--pure-white);">${
                  isAr() ? it.product.nameAr : it.product.nameEn
                }</strong>
                <button type="button" data-remove-cart="${it.productId}|${it.size}" style="color:var(--grey); font-size:0.8rem;">✕</button>
              </div>
              <div style="font-size:0.78rem; color:var(--grey);">
                ${isAr() ? "المقاس" : "Size"}: <strong style="color:var(--pure-white);">${it.size}</strong> · SKU: ${it.sku}
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between; margin-top:4px;">
                <div class="qty-stepper" style="height:32px;">
                  <button type="button" data-qty-delta="${it.productId}|${it.size}|-1" style="width:28px; height:30px;">−</button>
                  <span style="min-width:26px; font-size:0.82rem;">${it.qty}</span>
                  <button type="button" data-qty-delta="${it.productId}|${it.size}|1" style="width:28px; height:30px;">+</button>
                </div>
                <strong style="font-size:0.88rem; color:var(--pure-white);">${S.formatUnitFromCurr(it.line)}</strong>
              </div>
            </div>
          </div>`
        )
        .join("");
    }

    if (subtotalEl) {
      subtotalEl.textContent = S.formatUnitFromCurr(totals.subtotal);
    }

    listEl.querySelectorAll("[data-qty-delta]").forEach((b) => {
      b.addEventListener("click", () => {
        const [pid, sz, d] = b.getAttribute("data-qty-delta").split("|");
        S.updateCartQty(pid, sz, Number(d));
      });
    });

    listEl.querySelectorAll("[data-remove-cart]").forEach((b) => {
      b.addEventListener("click", () => {
        const [pid, sz] = b.getAttribute("data-remove-cart").split("|");
        S.removeFromCart(pid, sz);
      });
    });
  }

  function initGlobalUI() {
    S.applyLang();
    updateHeaderBadges();
    renderCartDrawer();

    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.setLang(S.getLang() === "ar" ? "en" : "ar");
      });
    });

    document.querySelectorAll("[data-curr-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.setCurrency(S.getCurrency() === "EGP" ? "USD" : "EGP");
      });
    });

    // Mobile nav drawer
    const menuBtn = document.querySelector("[data-menu-toggle]");
    const mobileDrawer = document.querySelector("[data-mobile-drawer]");
    const closeMenuBtn = document.querySelector("[data-menu-close]");
    if (menuBtn && mobileDrawer) {
      const setOpen = (open) => {
        mobileDrawer.classList.toggle("is-open", open);
        menuBtn.setAttribute("aria-expanded", String(open));
        document.body.style.overflow = open ? "hidden" : "";
      };
      menuBtn.addEventListener("click", () => setOpen(true));
      if (closeMenuBtn) closeMenuBtn.addEventListener("click", () => setOpen(false));
      mobileDrawer.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => setOpen(false));
      });
    }

    // Cart slide-over drawer
    const cartBackdrop = document.querySelector("[data-cart-backdrop]");
    document.querySelectorAll("[data-open-cart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (cartBackdrop) {
          renderCartDrawer();
          cartBackdrop.classList.add("is-open");
        } else {
          window.location.href = "cart.html";
        }
      });
    });
    if (cartBackdrop) {
      cartBackdrop.querySelectorAll("[data-close-cart]").forEach((btn) => {
        btn.addEventListener("click", () => cartBackdrop.classList.remove("is-open"));
      });
      cartBackdrop.addEventListener("click", (e) => {
        if (e.target === cartBackdrop) cartBackdrop.classList.remove("is-open");
      });
    }

    // Newsletter form
    document.querySelectorAll("[data-newsletter-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const email = form.querySelector("input[type='email']").value.trim();
        const consent = form.querySelector("input[type='checkbox']").checked;
        if (!email || !consent) {
          showToast(isAr() ? "من فضلك أدخل الإيميل ووافق على السياسة" : "Enter email and accept consent");
          return;
        }
        S.saveNewsletter(email);
        form.reset();
        showToast(isAr() ? "تم اشتراكك في تنبيهات AMPORT" : "Subscribed to AMPORT drop alerts");
      });
    });

    // FAQ accordion
    document.querySelectorAll("[data-faq-trigger]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = btn.closest(".faq-item");
        if (!item) return;
        const open = item.classList.toggle("is-open");
        const icon = btn.querySelector(".faq-icon");
        if (icon) icon.textContent = open ? "−" : "+";
      });
    });
  }

  // --------------------------------------------------------------------------
  // 2. Render Product Cards (Used on Home & Shop)
  // --------------------------------------------------------------------------
  function buildProductCardHTML(p) {
    const ar = isAr();
    const totalStock = Object.values(p.variations).reduce((a, v) => a + v.stock, 0);
    const wished = S.isWished(p.id);
    const price = S.formatPrice(p.priceEGP, p.priceUSD);

    return `
      <article class="product-card" data-product-card="${p.id}">
        <div class="product-plate" style="border:none; border-bottom:1px solid var(--line);">
          <div class="plate-stage">
            <span class="proto-badge">${ar ? "تصميم مبدئي" : "PROTOTYPE"}</span>
            <span class="stock-badge">${totalStock > 0 ? p.batch : ar ? "نفد" : "SOLD OUT"}</span>
            <img data-card-img="${p.id}" src="${p.images.front}" alt="${ar ? p.nameAr : p.nameEn}" />
          </div>
          <div class="plate-bar">
            <span class="plate-title">${p.batch} // ${p.colorKey.toUpperCase()}</span>
            <button type="button" data-flip-img="${p.id}" data-view="front" style="font-size:0.78rem; font-weight:700; border:1px solid var(--black); padding:3px 9px;">
              ${ar ? "عرض الضهر" : "BACK VIEW"}
            </button>
          </div>
        </div>
        <div class="product-card-body">
          <div class="product-card-head">
            <h3 class="product-card-title">${ar ? p.nameAr : p.nameEn}</h3>
            <span class="product-price">${price}</span>
          </div>
          <div class="product-card-meta">
            <span>${ar ? p.colorAr : p.colorEn}</span>
            <span>S · M · L · XL</span>
          </div>
          <div class="card-quick-row">
            <a href="product.html?id=${encodeURIComponent(p.id)}" class="btn btn-primary">${ar ? "اختر المقاس واطلب" : "SELECT SIZE"}</a>
            <button type="button" class="btn btn-burgundy" data-quick-add="${p.id}" style="flex:0.85;">
              ${ar ? "أضف للسلة" : "+ BAG"}
            </button>
            <button type="button" class="wish-toggle-btn ${wished ? "is-wished" : ""}" data-wish-btn="${p.id}" aria-label="Wishlist">
              ${wished ? "♥" : "♡"}
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function bindProductGridEvents(container) {
    container.querySelectorAll("[data-flip-img]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-flip-img");
        const p = S.getProduct(pid);
        const img = container.querySelector(`[data-card-img="${pid}"]`);
        if (!p || !img) return;
        const cur = btn.getAttribute("data-view");
        const next = cur === "front" ? "back" : "front";
        img.src = p.images[next];
        btn.setAttribute("data-view", next);
        btn.textContent =
          next === "front"
            ? isAr()
              ? "عرض الضهر"
              : "BACK VIEW"
            : isAr()
            ? "عرض الأمام"
            : "FRONT VIEW";
      });
    });

    container.querySelectorAll("[data-wish-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-wish-btn");
        const added = S.toggleWishlist(pid);
        showToast(
          added
            ? isAr()
              ? "تمت الإضافة للمفضلة ♥"
              : "Added to Wishlist ♥"
            : isAr()
            ? "تمت الإزالة من المفضلة"
            : "Removed from Wishlist"
        );
      });
    });

    container.querySelectorAll("[data-quick-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-quick-add");
        const res = S.addToCart(pid, "M", 1);
        if (res.ok) {
          showToast(isAr() ? "تمت إضافة مقاس M للسلة" : "Added Size M to bag");
          const cb = document.querySelector("[data-cart-backdrop]");
          if (cb) {
            renderCartDrawer();
            cb.classList.add("is-open");
          }
        } else {
          window.location.href = "product.html?id=" + encodeURIComponent(pid);
        }
      });
    });
  }

  function renderHomeProducts() {
    const grid = document.querySelector("[data-home-products]");
    if (!grid) return;
    grid.innerHTML = D.products.map(buildProductCardHTML).join("");
    bindProductGridEvents(grid);
  }

  // --------------------------------------------------------------------------
  // 3. Shop Page (Search, Filters, Sorting)
  // --------------------------------------------------------------------------
  function initShopPage() {
    const grid = document.querySelector("[data-shop-grid]");
    if (!grid) return;

    const searchEl = document.querySelector("[data-filter-search]");
    const colorEl = document.querySelector("[data-filter-color]");
    const sizeEl = document.querySelector("[data-filter-size]");
    const sortEl = document.querySelector("[data-filter-sort]");

    function renderShop() {
      const q = (searchEl ? searchEl.value : "").trim().toLowerCase();
      const color = colorEl ? colorEl.value : "all";
      const size = sizeEl ? sizeEl.value : "all";
      const sort = sortEl ? sortEl.value : "featured";

      let list = D.products.filter((p) => {
        const matchQ =
          !q ||
          p.nameAr.toLowerCase().includes(q) ||
          p.nameEn.toLowerCase().includes(q) ||
          p.batch.toLowerCase().includes(q);
        const matchColor = color === "all" || p.colorKey === color;
        const matchSize = size === "all" || (p.variations[size] && p.variations[size].stock > 0);
        return matchQ && matchColor && matchSize;
      });

      if (sort === "price-asc") list.sort((a, b) => a.priceEGP - b.priceEGP);
      if (sort === "price-desc") list.sort((a, b) => b.priceEGP - a.priceEGP);

      if (list.length === 0) {
        grid.innerHTML = `<div class="doc-card" style="grid-column:1/-1; text-align:center;">${
          isAr() ? "مفيش منتجات مطابقة للبحث الحالي." : "No products match your current filters."
        }</div>`;
        return;
      }

      grid.innerHTML = list.map(buildProductCardHTML).join("");
      bindProductGridEvents(grid);
    }

    [searchEl, colorEl, sizeEl, sortEl].forEach((el) => {
      if (el) el.addEventListener("input", renderShop);
      if (el) el.addEventListener("change", renderShop);
    });

    renderShop();
  }

  // --------------------------------------------------------------------------
  // 4. Product Detail Page
  // --------------------------------------------------------------------------
  function initProductPage() {
    const root = document.querySelector("[data-pdp-root]");
    if (!root) return;

    const params = new URLSearchParams(window.location.search);
    const paramId = params.get("id");
    const paramColor = params.get("color");

    let activeId = "amp-b01-black";
    if (paramId && S.getProduct(paramId)) activeId = paramId;
    else if (paramColor === "grey") activeId = "amp-b01-grey";
    else if (paramColor === "burgundy") activeId = "amp-b01-burgundy";

    let activeView = "front";
    let activeSize = "M";
    let qty = 1;

    const mainImg = root.querySelector("[data-pdp-main-img]");
    const thumbFront = root.querySelector("[data-pdp-thumb='front']");
    const thumbBack = root.querySelector("[data-pdp-thumb='back']");
    const thumbLook = root.querySelector("[data-pdp-thumb='look']");
    const titleEl = root.querySelector("[data-pdp-title]");
    const priceEl = root.querySelector("[data-pdp-price]");
    const shortEl = root.querySelector("[data-pdp-short]");
    const skuEl = root.querySelector("[data-pdp-sku]");
    const stockEl = root.querySelector("[data-pdp-stock]");
    const qtyEl = root.querySelector("[data-pdp-qty]");
    const addBtn = root.querySelector("[data-pdp-add]");
    const waBtn = root.querySelector("[data-pdp-wa]");
    const wishBtn = root.querySelector("[data-pdp-wish]");
    const notifyBox = root.querySelector("[data-pdp-notify-box]");
    const fabricEl = root.querySelector("[data-pdp-fabric]");
    const careEl = root.querySelector("[data-pdp-care]");
    const sizeRowsEl = root.querySelector("[data-pdp-size-rows]");
    const relatedEl = root.querySelector("[data-pdp-related]");
    const stickyPriceEl = document.querySelector("[data-sticky-price]");
    const stickyAddBtn = document.querySelector("[data-sticky-add]");

    function renderPDP() {
      const p = S.getProduct(activeId);
      if (!p) return;
      const ar = isAr();

      if (titleEl) titleEl.textContent = ar ? p.nameAr : p.nameEn;
      const formattedPrice = S.formatPrice(p.priceEGP, p.priceUSD);
      if (priceEl) priceEl.textContent = formattedPrice;
      if (stickyPriceEl) stickyPriceEl.textContent = formattedPrice;
      if (shortEl) shortEl.textContent = ar ? p.shortAr : p.shortEn;
      if (fabricEl) fabricEl.textContent = ar ? p.fabricAr : p.fabricEn;
      if (careEl) careEl.textContent = ar ? p.careAr : p.careEn;

      const lookImg = p.colorKey === "black" ? "assets/look-back.jpg" : p.images.back;
      if (mainImg) {
        mainImg.src = activeView === "look" ? lookImg : p.images[activeView];
      }
      if (thumbFront) {
        thumbFront.querySelector("img").src = p.images.front;
        thumbFront.classList.toggle("is-active", activeView === "front");
      }
      if (thumbBack) {
        thumbBack.querySelector("img").src = p.images.back;
        thumbBack.classList.toggle("is-active", activeView === "back");
      }
      if (thumbLook) {
        thumbLook.querySelector("img").src = lookImg;
        thumbLook.classList.toggle("is-active", activeView === "look");
      }

      root.querySelectorAll("[data-pdp-color]").forEach((b) => {
        b.classList.toggle("is-active", b.getAttribute("data-pdp-color") === p.colorKey);
      });

      // Variations & stock per size
      const variation = p.variations[activeSize] || { sku: "N/A", stock: 0 };
      root.querySelectorAll("[data-pdp-size]").forEach((sb) => {
        const sz = sb.getAttribute("data-pdp-size");
        const v = p.variations[sz];
        sb.classList.toggle("is-selected", sz === activeSize);
        sb.classList.toggle("is-oos", !v || v.stock <= 0);
        const statusSpan = sb.querySelector(".size-status");
        if (statusSpan) {
          if (!v || v.stock <= 0) statusSpan.textContent = ar ? "نفد" : "Sold Out";
          else if (v.stock <= 3) statusSpan.textContent = ar ? `باقي ${v.stock}` : `${v.stock} left`;
          else statusSpan.textContent = ar ? "متاح" : "In Stock";
        }
      });

      if (skuEl) skuEl.textContent = `SKU: ${variation.sku}`;
      if (stockEl) {
        if (variation.stock <= 0) {
          stockEl.textContent = ar ? "الحالة: نفدت الكمية لهذا المقاس" : "Status: Out of Stock";
          stockEl.style.color = "#FF6B6B";
        } else if (variation.stock <= 3) {
          stockEl.textContent = ar ? `تنبيه: متبقي ${variation.stock} قطع فقط` : `Low Stock: ${variation.stock} left`;
          stockEl.style.color = "#F3C668";
        } else {
          stockEl.textContent = ar ? `متاح (${variation.stock} قطعة — مخزون تجريبي)` : `In Stock (${variation.stock} sample units)`;
          stockEl.style.color = "#8CE99A";
        }
      }

      if (qtyEl) qtyEl.textContent = String(qty);
      const isOOS = variation.stock <= 0;
      if (addBtn) {
        addBtn.disabled = isOOS;
        addBtn.textContent = isOOS
          ? ar ? "نفدت الكمية" : "SOLD OUT"
          : ar ? "أضف للسلة" : "ADD TO BAG";
      }
      if (stickyAddBtn) {
        stickyAddBtn.disabled = isOOS;
        stickyAddBtn.textContent = isOOS ? (ar ? "نفد" : "SOLD OUT") : (ar ? "أضف للسلة" : "ADD TO BAG");
      }
      if (notifyBox) notifyBox.style.display = isOOS ? "block" : "none";

      if (waBtn) waBtn.href = S.buildProductWhatsAppUrl(activeId, activeSize, qty);
      if (wishBtn) {
        const w = S.isWished(activeId);
        wishBtn.classList.toggle("is-wished", w);
        wishBtn.innerHTML = w ? "♥" : "♡";
      }

      if (sizeRowsEl) {
        sizeRowsEl.innerHTML = D.sizeGuide
          .map(
            (r) =>
              `<tr><td><strong>${r.size}</strong></td><td>${r.chest}</td><td>${r.length}</td><td>${r.sleeve}</td></tr>`
          )
          .join("");
      }

      if (relatedEl) {
        const others = D.products.filter((x) => x.id !== activeId);
        relatedEl.innerHTML = others.map(buildProductCardHTML).join("");
        bindProductGridEvents(relatedEl);
      }
    }

    root.querySelectorAll("[data-pdp-color]").forEach((b) => {
      b.addEventListener("click", () => {
        const c = b.getAttribute("data-pdp-color");
        if (c === "grey") activeId = "amp-b01-grey";
        else if (c === "burgundy") activeId = "amp-b01-burgundy";
        else activeId = "amp-b01-black";
        qty = 1;
        renderPDP();
      });
    });

    [thumbFront, thumbBack, thumbLook].forEach((tb) => {
      if (!tb) return;
      tb.addEventListener("click", () => {
        activeView = tb.getAttribute("data-pdp-thumb");
        renderPDP();
      });
    });

    root.querySelectorAll("[data-pdp-size]").forEach((sb) => {
      sb.addEventListener("click", () => {
        activeSize = sb.getAttribute("data-pdp-size");
        qty = 1;
        renderPDP();
      });
    });

    const minusBtn = root.querySelector("[data-pdp-qty-minus]");
    const plusBtn = root.querySelector("[data-pdp-qty-plus]");
    if (minusBtn) minusBtn.addEventListener("click", () => { qty = Math.max(1, qty - 1); renderPDP(); });
    if (plusBtn) plusBtn.addEventListener("click", () => {
      const p = S.getProduct(activeId);
      const max = p && p.variations[activeSize] ? Math.max(1, p.variations[activeSize].stock) : 10;
      qty = Math.min(max, qty + 1);
      renderPDP();
    });

    function handleAdd() {
      const res = S.addToCart(activeId, activeSize, qty);
      if (res.ok) {
        showToast(isAr() ? "تمت الإضافة إلى سلة المشتريات" : "Added to your shopping bag");
        const cb = document.querySelector("[data-cart-backdrop]");
        if (cb) { renderCartDrawer(); cb.classList.add("is-open"); }
      } else {
        showToast(isAr() ? "الكمية المطلوبة غير متاحة حاليًا" : "Requested quantity unavailable");
      }
    }

    if (addBtn) addBtn.addEventListener("click", handleAdd);
    if (stickyAddBtn) stickyAddBtn.addEventListener("click", handleAdd);

    if (wishBtn) {
      wishBtn.addEventListener("click", () => {
        const added = S.toggleWishlist(activeId);
        renderPDP();
        showToast(added ? (isAr() ? "تم الحفظ في المفضلة ♥" : "Saved to Wishlist ♥") : (isAr() ? "تمت الإزالة من المفضلة" : "Removed from Wishlist"));
      });
    }

    // Tabs
    root.querySelectorAll("[data-tab-btn]").forEach((tb) => {
      tb.addEventListener("click", () => {
        const target = tb.getAttribute("data-tab-btn");
        root.querySelectorAll("[data-tab-btn]").forEach((x) => x.classList.toggle("is-active", x === tb));
        root.querySelectorAll("[data-tab-panel]").forEach((p) =>
          p.classList.toggle("is-active", p.getAttribute("data-tab-panel") === target)
        );
      });
    });

    // Image Zoom Modal
    const zoomModal = document.getElementById("zoom-modal");
    const zoomImg = document.getElementById("zoom-modal-img");
    if (mainImg && zoomModal && zoomImg) {
      mainImg.addEventListener("click", () => {
        zoomImg.src = mainImg.src;
        zoomModal.classList.add("is-open");
      });
      zoomModal.addEventListener("click", () => zoomModal.classList.remove("is-open"));
    }

    // Notify Me form
    const notifyForm = root.querySelector("[data-notify-form]");
    if (notifyForm) {
      notifyForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const contact = notifyForm.querySelector("input").value.trim();
        if (!contact) return;
        S.saveNotifyRequest(contact, activeId, activeSize);
        notifyForm.reset();
        showToast(isAr() ? "سجلناك — هنبلغك أول ما المقاس يرجع!" : "Saved — we'll notify you when restocked!");
      });
    }

    window.addEventListener("amport:statechange", renderPDP);
    renderPDP();
  }

  // --------------------------------------------------------------------------
  // 5. Cart Page & Wishlist Page
  // --------------------------------------------------------------------------
  function initCartPage() {
    const root = document.querySelector("[data-cart-page]");
    if (!root) return;

    function render() {
      const totals = S.calculateTotals();
      const itemsBox = root.querySelector("[data-cart-page-items]");
      const subEl = root.querySelector("[data-cp-subtotal]");
      const discEl = root.querySelector("[data-cp-discount]");
      const totalEl = root.querySelector("[data-cp-total]");
      const ar = isAr();

      if (totals.detailed.length === 0) {
        itemsBox.innerHTML = `
          <div class="doc-card" style="text-align:center;">
            <p>${ar ? "السلة فاضية حاليًا." : "Your shopping bag is empty."}</p>
            <a href="shop.html" class="btn btn-primary" style="margin-top:12px;">${ar ? "تصفح المتجر" : "BROWSE SHOP"}</a>
          </div>`;
      } else {
        itemsBox.innerHTML = totals.detailed
          .map(
            (it) => `
          <div class="cart-item-row" style="grid-template-columns:100px 1fr;">
            <div class="cart-item-thumb"><img src="${it.product.images.front}" alt="${it.product.nameEn}" /></div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                <div>
                  <strong style="color:var(--pure-white);">${ar ? it.product.nameAr : it.product.nameEn}</strong>
                  <div style="font-size:0.82rem; color:var(--grey);">${ar ? it.product.colorAr : it.product.colorEn} · ${ar ? "المقاس" : "Size"}: ${it.size} · ${it.sku}</div>
                </div>
                <button type="button" data-cp-rm="${it.productId}|${it.size}" style="color:var(--grey);">✕</button>
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between;">
                <div class="qty-stepper">
                  <button type="button" data-cp-qty="${it.productId}|${it.size}|-1">−</button>
                  <span>${it.qty}</span>
                  <button type="button" data-cp-qty="${it.productId}|${it.size}|1">+</button>
                </div>
                <strong style="font-size:1rem; color:var(--pure-white);">${S.formatUnitFromCurr(it.line)}</strong>
              </div>
            </div>
          </div>`
          )
          .join("");
      }

      if (subEl) subEl.textContent = S.formatUnitFromCurr(totals.subtotal);
      if (discEl) discEl.textContent = totals.discount > 0 ? "-" + S.formatUnitFromCurr(totals.discount) : "0";
      if (totalEl) totalEl.textContent = S.formatUnitFromCurr(totals.total);

      itemsBox.querySelectorAll("[data-cp-qty]").forEach((b) => {
        b.addEventListener("click", () => {
          const [pid, sz, d] = b.getAttribute("data-cp-qty").split("|");
          S.updateCartQty(pid, sz, Number(d));
        });
      });
      itemsBox.querySelectorAll("[data-cp-rm]").forEach((b) => {
        b.addEventListener("click", () => {
          const [pid, sz] = b.getAttribute("data-cp-rm").split("|");
          S.removeFromCart(pid, sz);
        });
      });
    }

    const couponForm = root.querySelector("[data-coupon-form]");
    if (couponForm) {
      couponForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const code = couponForm.querySelector("input").value;
        const res = S.applyCoupon(code);
        if (res.ok && !res.cleared) {
          showToast(isAr() ? `تم تطبيق الكوبون ${res.code}` : `Coupon ${res.code} applied`);
        } else if (!res.ok) {
          showToast(isAr() ? "الكوبون غير صالح أو منتهي" : "Invalid or expired coupon");
        }
      });
    }

    window.addEventListener("amport:statechange", render);
    render();
  }

  function initWishlistPage() {
    const grid = document.querySelector("[data-wishlist-grid]");
    if (!grid) return;

    function render() {
      const ids = S.getWishlist();
      const items = ids.map((id) => S.getProduct(id)).filter(Boolean);
      if (items.length === 0) {
        grid.innerHTML = `<div class="doc-card" style="grid-column:1/-1; text-align:center;">
          <p>${isAr() ? "قائمة المفضلة فاضية حاليًا." : "Your wishlist is currently empty."}</p>
          <a href="shop.html" class="btn btn-primary" style="margin-top:12px;">${isAr() ? "استكشف المنتجات" : "EXPLORE SHOP"}</a>
        </div>`;
        return;
      }
      grid.innerHTML = items.map(buildProductCardHTML).join("");
      bindProductGridEvents(grid);
    }

    window.addEventListener("amport:statechange", render);
    render();
  }

  // --------------------------------------------------------------------------
  // 6. Checkout Page -> Validation + All 27 Govs + Payment + WhatsApp Dispatch
  // --------------------------------------------------------------------------
  function initCheckoutPage() {
    const form = document.querySelector("[data-checkout-form]");
    if (!form) return;

    const govSelect = form.querySelector("[name='gov']");
    const etaBox = document.querySelector("[data-co-eta]");
    const payCards = form.querySelectorAll("[data-pay-card]");
    const payHint = document.querySelector("[data-pay-hint]");

    function populateGovs() {
      const current = govSelect.value || "FYM";
      govSelect.innerHTML = D.governorates
        .map((g) => {
          const fee = S.getCurrency() === "USD" ? `$${g.feeUSD} USD` : `${g.feeEGP} EGP`;
          const label = isAr() ? `${g.ar} (${fee})` : `${g.en} (${fee})`;
          return `<option value="${g.code}">${label}</option>`;
        })
        .join("");
      govSelect.value = current;
    }

    function renderSummary() {
      const totals = S.calculateTotals(govSelect.value);
      const listEl = document.querySelector("[data-co-items]");
      const subEl = document.querySelector("[data-co-sub]");
      const discEl = document.querySelector("[data-co-disc]");
      const shipEl = document.querySelector("[data-co-ship]");
      const totEl = document.querySelector("[data-co-total]");
      const currBadge = document.querySelector("[data-co-curr-badge]");

      if (currBadge) currBadge.textContent = totals.curr;

      if (totals.detailed.length === 0) {
        listEl.innerHTML = `<p style="color:var(--grey);">${
          isAr() ? "السلة فاضية — أضف منتج أولاً من المتجر." : "Your bag is empty — add an item from the shop first."
        }</p>`;
      } else {
        listEl.innerHTML = totals.detailed
          .map(
            (it) => `<div style="display:flex; justify-content:space-between; gap:10px; font-size:0.88rem; padding-bottom:8px; border-bottom:1px solid var(--line);">
              <span>${isAr() ? it.product.nameAr : it.product.nameEn} (${it.size}) × ${it.qty}</span>
              <strong>${S.formatUnitFromCurr(it.line)}</strong>
            </div>`
          )
          .join("");
      }

      if (etaBox && totals.govObj) {
        etaBox.textContent = isAr()
          ? `مدة التوصيل المتوقعة: ${totals.govObj.etaAr}`
          : `Estimated delivery: ${totals.govObj.etaEn}`;
      }
      if (subEl) subEl.textContent = S.formatUnitFromCurr(totals.subtotal);
      if (discEl) discEl.textContent = totals.discount > 0 ? "-" + S.formatUnitFromCurr(totals.discount) : "0";
      if (shipEl) shipEl.textContent = S.formatUnitFromCurr(totals.shipping);
      if (totEl) totEl.textContent = S.formatUnitFromCurr(totals.total);
    }

    function updatePayHint(method) {
      if (!payHint) return;
      const ar = isAr();
      if (method === "cod") {
        payHint.textContent = ar
          ? "الدفع كاش عند استلام الطلب من المندوب."
          : "Pay in cash when your order arrives.";
      } else if (method === "instapay") {
        payHint.textContent = ar
          ? `التحويل عبر InstaPay بتأكيد يدوي على الواتساب (${CFG.WHATSAPP_PHONE}) — لا يتم طلب أو تخزين أي بيانات بنكية على الموقع.`
          : `Transfer via InstaPay with manual confirmation on WhatsApp (${CFG.WHATSAPP_PHONE}) — no bank credentials stored.`;
      } else if (method === "wallet") {
        payHint.textContent = ar
          ? `التحويل على المحفظة الإلكترونية (${CFG.WALLET_NUMBER}) وإرسال سكرين شوت على الواتساب للتأكيد اليدوي.`
          : `Transfer to Mobile Wallet (${CFG.WALLET_NUMBER}) and confirm manually via WhatsApp.`;
      } else {
        payHint.textContent = ar
          ? "بوابة الدفع بالبطاقات (Paymob) قيد التفعيل ولن يتم حفظ أي بيانات كارت على الموقع."
          : "Paymob card gateway placeholder — not accepting live cards yet; zero card data is ever stored.";
      }
    }

    payCards.forEach((card) => {
      card.addEventListener("click", () => {
        const radio = card.querySelector("input[type='radio']");
        if (radio) radio.checked = true;
        payCards.forEach((c) => c.classList.toggle("is-selected", c === card));
        updatePayHint(radio.value);
      });
    });

    govSelect.addEventListener("change", renderSummary);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const ar = isAr();
      const totals = S.calculateTotals(govSelect.value);
      if (totals.detailed.length === 0) {
        showToast(ar ? "السلة فاضية! أضف منتج أولاً" : "Your bag is empty!");
        return;
      }

      const name = form.querySelector("[name='name']").value.trim();
      const phone = form.querySelector("[name='phone']").value.trim();
      const email = form.querySelector("[name='email']").value.trim();
      const city = form.querySelector("[name='city']").value.trim();
      const address = form.querySelector("[name='address']").value.trim();
      const notes = form.querySelector("[name='notes']").value.trim();
      const consent = form.querySelector("[name='consent']").checked;
      const payMethod = (form.querySelector("[name='payment']:checked") || {}).value || "cod";

      // Validated Egyptian mobile number
      const egPhoneRegex = /^(\+?20)?0?1[0125][0-9]{8}$/;
      if (!egPhoneRegex.test(phone.replace(/[\s-]/g, ""))) {
        showToast(ar ? "من فضلك أدخل رقم موبايل مصري صحيح (010/011/012/015)" : "Enter a valid Egyptian mobile number");
        form.querySelector("[name='phone']").focus();
        return;
      }

      if (!name || !city || !address || !consent) {
        showToast(ar ? "من فضلك أكمل البيانات المطلوبة ووافق على السياسات" : "Complete required fields and policy consent");
        return;
      }

      if (payMethod === "paymob") {
        showToast(ar ? "الدفع بالبطاقات قريبًا — اختر عند الاستلام أو InstaPay / محفظة" : "Card gateway coming soon — select COD, InstaPay or Wallet");
        return;
      }

      const payLabels = {
        cod: "الدفع عند الاستلام (COD)",
        instapay: "InstaPay (تأكيد يدوي)",
        wallet: "محفظة إلكترونية (تأكيد يدوي)"
      };

      const orderId = "AMP-" + String(Math.floor(1000 + Math.random() * 9000));
      const order = {
        id: orderId,
        createdAt: new Date().toISOString(),
        status: "New",
        source: "Website",
        currency: totals.curr,
        customer: {
          name,
          phone,
          email,
          govCode: totals.govObj.code,
          govAr: totals.govObj.ar,
          govEn: totals.govObj.en,
          city,
          address,
          notes
        },
        items: totals.detailed.map((it) => ({
          productId: it.productId,
          nameAr: it.product.nameAr,
          colorAr: it.product.colorAr,
          size: it.size,
          sku: it.sku,
          qty: it.qty,
          lineFormatted: S.formatUnitFromCurr(it.line)
        })),
        paymentMethod: payMethod,
        paymentLabel: payLabels[payMethod] || payMethod,
        couponCode: totals.couponCode,
        discountFormatted: S.formatUnitFromCurr(totals.discount),
        shippingFormatted: S.formatUnitFromCurr(totals.shipping),
        eta: totals.govObj.etaAr,
        totalFormatted: S.formatUnitFromCurr(totals.total)
      };

      S.saveOrder(order);
      const waUrl = S.buildOrderWhatsAppUrl(order);
      S.clearCart();

      // Show confirmation + direct WhatsApp send button
      const container = document.querySelector("[data-checkout-container]");
      if (container) {
        container.innerHTML = `
          <div class="form-card" style="max-width:720px; margin-inline:auto; border-color:var(--burgundy-bright);">
            <span class="mono-kicker">ORDER CREATED // ${order.id}</span>
            <h2 class="en-display" style="font-size:2.6rem; margin:6px 0;">ORDER READY FOR WHATSAPP</h2>
            <p style="color:var(--white); margin:0;">
              ${ar ? `تم تسجيل طلبك برقم <strong>${order.id}</strong> بنجاح! اضغط على الزر بالأسفل لإرسال تفاصيل الطلب كاملة على واتساب AMPORT (${CFG.BUSINESS_PHONE}) لتأكيده فورًا.` : `Order <strong>${order.id}</strong> saved! Click below to send all order details directly to AMPORT WhatsApp (${CFG.BUSINESS_PHONE}).`}
            </p>
            <div class="notice-box">
              <div><strong>${ar ? "العميل:" : "Customer:"}</strong> ${order.customer.name} (${order.customer.phone})</div>
              <div><strong>${ar ? "العنوان:" : "Address:"}</strong> ${order.customer.govAr} — ${order.customer.city} — ${order.customer.address}</div>
              <div><strong>${ar ? "الدفع:" : "Payment:"}</strong> ${order.paymentLabel}</div>
              <div><strong>${ar ? "الإجمالي:" : "Total:"}</strong> ${order.totalFormatted}</div>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:12px;">
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-burgundy" style="flex:1 1 240px;">
                ${ar ? "إرسال الطلب على واتساب الآن" : "SEND ORDER ON WHATSAPP NOW"}
              </a>
              <a href="track.html?order=${encodeURIComponent(order.id)}" class="btn btn-outline" style="flex:1 1 180px;">
                ${ar ? "تتبّع الطلب" : "TRACK ORDER"}
              </a>
            </div>
            <p style="font-size:0.82rem; color:var(--grey); margin:0;">
              ${ar ? "رابط واتساب البديل:" : "Backup WhatsApp link:"} <a href="${CFG.WHATSAPP_LINK}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">${CFG.WHATSAPP_LINK}</a>
            </p>
          </div>
        `;
      }

      // Attempt opening WhatsApp directly
      window.open(waUrl, "_blank", "noopener");
    });

    window.addEventListener("amport:statechange", () => {
      populateGovs();
      renderSummary();
    });

    populateGovs();
    renderSummary();
    updatePayHint("cod");
  }

  // --------------------------------------------------------------------------
  // 7. Track Order & Local Order History
  // --------------------------------------------------------------------------
  function initTrackPage() {
    const form = document.querySelector("[data-track-form]");
    const out = document.querySelector("[data-track-result]");
    const historyBox = document.querySelector("[data-order-history]");
    if (!form || !out) return;

    const params = new URLSearchParams(window.location.search);
    if (params.get("order")) {
      form.querySelector("[name='orderId']").value = params.get("order");
      const found = S.findOrder(params.get("order"), "");
      if (found) renderResult(found);
    }

    function renderResult(order) {
      if (!order) {
        out.innerHTML = `<div class="notice-box">${
          isAr() ? "لم يتم العثور على طلب بهذه البيانات على هذا الجهاز." : "No matching order found on this device."
        }</div>`;
        return;
      }
      const waUrl = S.buildOrderWhatsAppUrl(order);
      out.innerHTML = `
        <div class="doc-card" style="border-color:var(--burgundy-bright);">
          <span class="mono-kicker">ORDER // ${order.id}</span>
          <h2 style="margin-top:8px;">${isAr() ? "الحالة الحالية:" : "Current Status:"} ${order.status}</h2>
          <p><strong>${isAr() ? "العميل:" : "Customer:"}</strong> ${order.customer.name} · ${order.customer.phone}</p>
          <p><strong>${isAr() ? "العنوان:" : "Delivery:"}</strong> ${order.customer.govAr} — ${order.customer.city}</p>
          <p><strong>${isAr() ? "الإجمالي:" : "Total:"}</strong> ${order.totalFormatted} (${order.paymentLabel})</p>
          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-burgundy btn-sm" style="margin-top:10px;">
            ${isAr() ? "إعادة إرسال للواتساب" : "RESEND TO WHATSAPP"}
          </a>
        </div>`;
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = form.querySelector("[name='orderId']").value;
      const last4 = form.querySelector("[name='last4']").value;
      renderResult(S.findOrder(id, last4));
    });

    if (historyBox) {
      const orders = S.getOrders();
      if (orders.length > 0) {
        historyBox.innerHTML = orders
          .map(
            (o) => `<div class="doc-card">
              <div style="display:flex; justify-content:space-between; gap:10px;">
                <strong>${o.id}</strong>
                <span class="product-price" style="font-size:0.85rem;">${o.status}</span>
              </div>
              <p style="margin:6px 0 0;">${o.totalFormatted} · ${o.customer.govAr}</p>
            </div>`
          )
          .join("");
      }
    }
  }

  // --------------------------------------------------------------------------
  // Boot
  // --------------------------------------------------------------------------
  window.addEventListener("amport:statechange", () => {
    S.applyLang();
    updateHeaderBadges();
    renderCartDrawer();
    renderHomeProducts();
  });

  initGlobalUI();
  renderHomeProducts();
  initShopPage();
  initProductPage();
  initCartPage();
  initWishlistPage();
  initCheckoutPage();
  initTrackPage();
})();
