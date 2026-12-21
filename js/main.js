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
    const visible = (D.products || []).filter((p) => p.hidden !== true);
    if (visible.length === 0) {
      grid.innerHTML = `<div class="doc-card" style="grid-column:1/-1; text-align:center;">${
        isAr() ? "لا توجد منتجات متاحة حاليًا." : "No products available right now."
      }</div>`;
      return;
    }
    grid.innerHTML = visible.map(buildProductCardHTML).join("");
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

    function populateColorFilter(visibleProducts) {
      if (!colorEl) return;
      const prevVal = colorEl.value || "all";
      const seen = new Map();

      visibleProducts.forEach((p) => {
        const key = String(p.colorKey || "").trim().toLowerCase();
        if (!key || seen.has(key)) return;
        const label = isAr() ? (p.colorAr || key) : (p.colorEn || key);
        seen.set(key, label);
      });

      colorEl.innerHTML = "";
      const allOpt = document.createElement("option");
      allOpt.value = "all";
      allOpt.textContent = isAr() ? "كل الألوان / All Colours" : "All Colours";
      colorEl.appendChild(allOpt);

      seen.forEach((label, key) => {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = label;
        colorEl.appendChild(opt);
      });

      colorEl.value = seen.has(prevVal) ? prevVal : "all";
    }

    function renderShop() {
      const visibleProducts = (D.products || []).filter((p) => p.hidden !== true);
      populateColorFilter(visibleProducts);

      const q = (searchEl ? searchEl.value : "").trim().toLowerCase();
      const color = colorEl ? colorEl.value : "all";
      const size = sizeEl ? sizeEl.value : "all";
      const sort = sortEl ? sortEl.value : "featured";

      let list = visibleProducts.filter((p) => {
        const matchQ =
          !q ||
          p.nameAr.toLowerCase().includes(q) ||
          p.nameEn.toLowerCase().includes(q) ||
          p.batch.toLowerCase().includes(q);
        const matchColor = color === "all" || String(p.colorKey || "").toLowerCase() === color;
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

    window.addEventListener("amport:statechange", renderShop);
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
      let p = S.getProduct(activeId);
      if (!p) {
        const firstVisible = (D.products || []).find((x) => x.hidden !== true);
        if (!firstVisible) return;
        p = firstVisible;
        activeId = p.id;
      }
      const ar = isAr();

      // Dynamically sync colour/product switcher if products list changed in Firestore
      const swatchRow = root.querySelector(".swatch-row");
      if (swatchRow) {
        const visibleProducts = (D.products || []).filter((x) => x.hidden !== true);
        if (visibleProducts.length > 0) {
          swatchRow.innerHTML = "";
          visibleProducts.forEach((vp) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "swatch-btn" + (vp.id === activeId ? " is-active" : "");
            btn.setAttribute("data-pdp-product-id", vp.id);
            const dot = document.createElement("span");
            dot.className = "swatch-dot is-" + vp.colorKey;
            const lbl = document.createElement("span");
            lbl.textContent = ar ? (vp.colorAr || vp.colorKey) : (vp.colorEn || vp.colorKey);
            btn.appendChild(dot);
            btn.appendChild(lbl);
            btn.addEventListener("click", () => {
              activeId = vp.id;
              qty = 1;
              renderPDP();
            });
            swatchRow.appendChild(btn);
          });
        }
      }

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

    window.addEventListener("amport:products-loaded", () => {
      if (paramId && S.getProduct(paramId)) {
        activeId = paramId;
      } else if (paramColor) {
        const match = (D.products || []).find((x) => x.colorKey === paramColor && x.hidden !== true);
        if (match) activeId = match.id;
      }
      renderPDP();
    });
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

    if (govSelect) populateGovs();
    renderSummary();
    updatePayHint("cod");
    prefillCheckoutFromUser();
  }

  function prefillCheckoutFromUser() {
    const user = S.getUser();
    if (!user) return;
    const form = document.querySelector("[data-checkout-form]");
    if (!form) return;
    const nameInput = form.querySelector("[name='name']");
    const emailInput = form.querySelector("[name='email']");
    if (nameInput && !nameInput.value.trim() && user.name) nameInput.value = user.name;
    if (emailInput && !emailInput.value.trim() && user.email) emailInput.value = user.email;
  }

  // --------------------------------------------------------------------------
  // 7. Google Identity Services & Customer Account Menu
  // --------------------------------------------------------------------------
  let gsiInitialized = false;
  let accountMenuOpen = false;
  let accountOutsideBound = false;

  window.handleCredentialResponse = function (response) {
    if (!response || !response.credential) return;
    const payload = S.parseJwt(response.credential);
    if (!payload) return;
    payload.provider = "google";
    accountMenuOpen = false;
    S.setUser(payload);
    prefillCheckoutFromUser();
    showToast(isAr() ? `أهلاً، ${payload.name}` : `Welcome, ${payload.name}`);
  };

  function getUserInitial(user) {
    const raw = String((user && (user.name || user.email)) || "").trim();
    if (!raw) return "U";
    return raw.charAt(0).toUpperCase();
  }

  function buildSignedInNode(user, compact) {
    const wrap = document.createElement("div");
    wrap.className = "user-pill";

    if (user.picture && /^https:\/\//i.test(user.picture)) {
      const img = document.createElement("img");
      img.className = "user-avatar";
      img.src = user.picture;
      img.alt = user.name || "User";
      img.referrerPolicy = "no-referrer";
      wrap.appendChild(img);
    }

    const span = document.createElement("span");
    span.className = "user-greeting";
    const firstName = String(user.name || "").split(" ")[0] || user.email || "Member";
    span.textContent = isAr()
      ? `أهلاً، ${compact ? firstName : user.name || firstName}`
      : `Hi, ${compact ? firstName : user.name || firstName}`;
    wrap.appendChild(span);

    const outBtn = document.createElement("button");
    outBtn.type = "button";
    outBtn.className = "user-logout-btn";
    outBtn.textContent = isAr() ? "خروج" : "Sign out";
    outBtn.addEventListener("click", () => {
      S.logoutUser();
      showToast(isAr() ? "تم تسجيل الخروج" : "Signed out");
    });
    wrap.appendChild(outBtn);

    return wrap;
  }

  function renderGoogleButtonInto(mountEl, widthPx) {
    if (window.google && window.google.accounts && window.google.accounts.id) {
      if (!gsiInitialized && CFG.GOOGLE_CLIENT_ID) {
        window.google.accounts.id.initialize({
          client_id: CFG.GOOGLE_CLIENT_ID,
          callback: window.handleCredentialResponse,
          auto_prompt: false
        });
        gsiInitialized = true;
      }
      mountEl.innerHTML = "";
      window.google.accounts.id.renderButton(mountEl, {
        type: "standard",
        shape: "rectangular",
        theme: "filled_black",
        text: "signin_with",
        size: "large",
        width: widthPx || 280,
        locale: isAr() ? "ar" : "en"
      });
      return true;
    }
    return false;
  }

  function ensureAccountBackdrop() {
    let bd = document.getElementById("amport-account-backdrop");
    if (bd) return bd;
    bd = document.createElement("div");
    bd.id = "amport-account-backdrop";
    bd.className = "account-backdrop";
    bd.addEventListener("click", () => closeAccountMenu(false));
    document.body.appendChild(bd);
    return bd;
  }

  function syncAccountOpenState(returnFocus) {
    const header = document.querySelector(".site-header");
    const trigger = document.querySelector(".account-trigger-btn");
    const panel = document.getElementById("amport-account-panel");
    const bd = ensureAccountBackdrop();

    if (header) header.classList.toggle("has-account-open", accountMenuOpen);
    if (trigger) trigger.setAttribute("aria-expanded", String(accountMenuOpen));
    if (panel) panel.classList.toggle("is-open", accountMenuOpen);
    bd.classList.toggle("is-open", accountMenuOpen);

    if (accountMenuOpen && panel) {
      const firstFocusable = panel.querySelector("button, a, input");
      if (firstFocusable) setTimeout(() => firstFocusable.focus(), 10);
    } else if (!accountMenuOpen && returnFocus && trigger) {
      trigger.focus();
    }
  }

  function closeAccountMenu(returnFocus) {
    if (!accountMenuOpen) return;
    accountMenuOpen = false;
    syncAccountOpenState(returnFocus);
  }

  function bindGlobalAccountListeners() {
    if (accountOutsideBound) return;
    accountOutsideBound = true;

    document.addEventListener("click", (e) => {
      if (!accountMenuOpen) return;
      const slot = document.querySelector("[data-auth-slot='header']");
      if (slot && !slot.contains(e.target)) {
        closeAccountMenu(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && accountMenuOpen) {
        e.preventDefault();
        closeAccountMenu(true);
      }
    });
  }

  function createUserIconSvg() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "square");
    svg.setAttribute("stroke-linejoin", "miter");
    svg.setAttribute("aria-hidden", "true");

    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "8");
    circle.setAttribute("r", "4");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M4 20c0-4 3.6-7 8-7s8 3 8 7");

    svg.appendChild(circle);
    svg.appendChild(path);
    return svg;
  }

  function renderHeaderAccountWidget(slot, user) {
    const ar = isAr();

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "account-trigger-btn";
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", String(accountMenuOpen));
    trigger.setAttribute("aria-controls", "amport-account-panel");
    trigger.setAttribute(
      "aria-label",
      user ? (ar ? `حسابك: ${user.name || user.email}` : `Account: ${user.name || user.email}`) : ar ? "حسابك" : "Account"
    );

    if (user) {
      const initialSpan = document.createElement("span");
      initialSpan.className = "account-initial";
      initialSpan.textContent = getUserInitial(user);
      trigger.appendChild(initialSpan);
    } else {
      trigger.appendChild(createUserIconSvg());
    }

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      accountMenuOpen = !accountMenuOpen;
      syncAccountOpenState(false);
    });

    const panel = document.createElement("div");
    panel.id = "amport-account-panel";
    panel.className = "account-panel" + (accountMenuOpen ? " is-open" : "");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-labelledby", "amport-account-title");

    // Header row inside panel
    const head = document.createElement("div");
    head.className = "account-panel-head";

    const title = document.createElement("h2");
    title.id = "amport-account-title";
    title.className = "account-panel-title";
    title.textContent = ar ? "حسابك" : "ACCOUNT";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "account-close-btn";
    closeBtn.setAttribute("aria-label", ar ? "إغلاق" : "Close");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", () => closeAccountMenu(true));

    head.appendChild(title);
    head.appendChild(closeBtn);
    panel.appendChild(head);

    let needsRetry = false;

    if (user) {
      const meta = document.createElement("div");
      meta.className = "account-user-meta";
      meta.textContent = user.email ? `${user.name || ""} · ${user.email}` : user.name || "";
      panel.appendChild(meta);

      const menu = document.createElement("div");
      menu.className = "account-menu-list";

      const ordersLink = document.createElement("a");
      ordersLink.className = "account-menu-link";
      ordersLink.href = "track.html";
      ordersLink.innerHTML = `<span>${ar ? "طلباتي" : "My Orders"}</span><span>←</span>`;

      const wishLink = document.createElement("a");
      wishLink.className = "account-menu-link";
      wishLink.href = "wishlist.html";
      wishLink.innerHTML = `<span>${ar ? "المفضلة" : "Wishlist"}</span><span>♡</span>`;

      const logoutBtn = document.createElement("button");
      logoutBtn.type = "button";
      logoutBtn.className = "account-menu-btn";
      logoutBtn.innerHTML = `<span>${ar ? "تسجيل الخروج" : "Sign out"}</span><span>✕</span>`;
      logoutBtn.addEventListener("click", () => {
        accountMenuOpen = false;
        S.logoutUser();
        syncAccountOpenState(true);
        showToast(ar ? "تم تسجيل الخروج" : "Signed out");
      });

      menu.appendChild(ordersLink);
      menu.appendChild(wishLink);
      menu.appendChild(logoutBtn);
      panel.appendChild(menu);
    } else {
      const gsiMount = document.createElement("div");
      gsiMount.id = "user-profile";
      gsiMount.className = "account-gsi-wrap";
      panel.appendChild(gsiMount);

      if (!renderGoogleButtonInto(gsiMount, 280)) {
        needsRetry = true;
        const loading = document.createElement("span");
        loading.style.fontSize = "0.78rem";
        loading.style.color = "var(--grey)";
        loading.textContent = ar ? "جاري تحميل تسجيل دخول Google..." : "Loading Google Sign-In...";
        gsiMount.appendChild(loading);
      }

      const divider = document.createElement("div");
      divider.className = "account-divider";
      divider.textContent = ar ? "أو" : "OR";
      panel.appendChild(divider);

      const form = document.createElement("form");
      form.className = "account-email-form";

      const emailInput = document.createElement("input");
      emailInput.type = "email";
      emailInput.required = true;
      emailInput.className = "field-input";
      emailInput.autocomplete = "email";
      emailInput.placeholder = ar ? "البريد الإلكتروني" : "Email address";

      const passInput = document.createElement("input");
      passInput.type = "password";
      passInput.required = true;
      passInput.minLength = 6;
      passInput.className = "field-input";
      passInput.autocomplete = "current-password";
      passInput.placeholder = ar ? "كلمة المرور (6 أحرف على الأقل)" : "Password (min 6 chars)";

      const submitBtn = document.createElement("button");
      submitBtn.type = "submit";
      submitBtn.className = "btn btn-primary btn-sm";
      submitBtn.textContent = ar ? "تسجيل الدخول" : "Sign in";

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const email = emailInput.value.trim();
        const pass = passInput.value;
        if (!email || pass.length < 6) {
          showToast(ar ? "أدخل بريد صحيح وكلمة مرور 6 أحرف على الأقل" : "Enter valid email and 6+ char password");
          return;
        }
        const displayName = email.split("@")[0];
        accountMenuOpen = false;
        S.setUser({
          sub: "email:" + email,
          name: displayName,
          email: email,
          picture: "",
          provider: "email"
        });
        prefillCheckoutFromUser();
        showToast(ar ? `أهلاً، ${displayName}` : `Welcome, ${displayName}`);
      });

      form.appendChild(emailInput);
      form.appendChild(passInput);
      form.appendChild(submitBtn);
      panel.appendChild(form);

      const note = document.createElement("p");
      note.className = "account-guest-note";
      note.textContent = ar ? "الشراء متاح كضيف بدون حساب" : "Guest checkout is available without an account";
      panel.appendChild(note);
    }

    slot.appendChild(trigger);
    slot.appendChild(panel);
    ensureAccountBackdrop();
    bindGlobalAccountListeners();
    return needsRetry;
  }

  function renderAuthSlots() {
    const slots = document.querySelectorAll("[data-auth-slot]");
    if (slots.length === 0) return;

    const user = S.getUser();
    let needsGsiRetry = false;

    slots.forEach((slot) => {
      const kind = slot.getAttribute("data-auth-slot");
      slot.innerHTML = "";

      if (kind === "header") {
        if (renderHeaderAccountWidget(slot, user)) needsGsiRetry = true;
        return;
      }

      if (kind === "mobile") {
        return;
      }

      if (user) {
        if (kind === "checkout") {
          const info = document.createElement("span");
          info.style.fontSize = "0.84rem";
          info.style.color = "var(--grey)";
          info.textContent = isAr()
            ? `تم ربط بيانات الطلب بحسابك (${user.email}):`
            : `Signed in (${user.email}):`;
          slot.appendChild(info);
        }
        slot.appendChild(buildSignedInNode(user, false));
      } else if (kind === "checkout") {
        const label = document.createElement("span");
        label.style.fontSize = "0.84rem";
        label.style.color = "var(--grey)";
        label.textContent = isAr()
          ? "سجّل الدخول بجوجل لملء الاسم والإيميل تلقائيًا (أو كمل كضيف):"
          : "Sign in with Google to auto-fill name & email (or continue as guest):";
        slot.appendChild(label);

        const mount = document.createElement("div");
        mount.className = "gsi-btn-mount";
        mount.id = "user-profile-checkout";
        slot.appendChild(mount);

        if (!renderGoogleButtonInto(mount, 280)) {
          needsGsiRetry = true;
          const fallback = document.createElement("span");
          fallback.style.fontSize = "0.75rem";
          fallback.style.color = "var(--grey)";
          fallback.textContent = isAr() ? "جاري تحميل دخول Google..." : "Loading Google Sign-In...";
          mount.appendChild(fallback);
        }
      }
    });

    if (needsGsiRetry && !renderAuthSlots._retrying) {
      renderAuthSlots._retrying = true;
      let attempts = 0;
      const timer = setInterval(() => {
        attempts++;
        if (window.google && window.google.accounts && window.google.accounts.id) {
          clearInterval(timer);
          renderAuthSlots._retrying = false;
          renderAuthSlots();
        } else if (attempts >= 25) {
          clearInterval(timer);
          renderAuthSlots._retrying = false;
        }
      }, 250);
    }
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
  // 8. Customer Community Carousel (assets/community/community.json)
  // --------------------------------------------------------------------------
  function setupCommunityControls(section, track) {
    if (section.dataset.carouselBound === "1") return;
    section.dataset.carouselBound = "1";

    const prevBtn = section.querySelector("[data-community-prev]");
    const nextBtn = section.querySelector("[data-community-next]");
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function getStepPx() {
      const firstCard = track.querySelector(".community-card");
      return firstCard ? firstCard.getBoundingClientRect().width + 16 : 300;
    }

    function scrollCarousel(forward) {
      const dirMul = document.documentElement.dir === "rtl" ? -1 : 1;
      const delta = getStepPx() * (forward ? 1 : -1) * dirMul;
      track.scrollBy({
        left: delta,
        behavior: reduceMotion ? "auto" : "smooth"
      });
    }

    if (prevBtn) prevBtn.addEventListener("click", () => scrollCarousel(false));
    if (nextBtn) nextBtn.addEventListener("click", () => scrollCarousel(true));

    if (!reduceMotion && track.children.length > 1) {
      let paused = false;
      const pause = () => { paused = true; };
      const resume = () => { paused = false; };

      section.addEventListener("mouseenter", pause);
      section.addEventListener("mouseleave", resume);
      track.addEventListener("touchstart", pause, { passive: true });
      track.addEventListener("touchend", resume, { passive: true });
      section.addEventListener("focusin", pause);
      section.addEventListener("focusout", resume);

      setInterval(() => {
        if (paused || section.hidden || track.children.length <= 1) return;
        const maxScroll = track.scrollWidth - track.clientWidth;
        if (maxScroll <= 4) return;
        if (Math.abs(track.scrollLeft) >= maxScroll - 8) {
          track.scrollTo({ left: 0, behavior: "smooth" });
        } else {
          scrollCarousel(true);
        }
      }, 4800);
    }
  }

  function initCommunityGallery() {
    const section = document.getElementById("community-gallery");
    const track = document.querySelector("[data-community-track]");
    if (!section || !track) return;

    fetch("assets/community/community.json", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((items) => {
        if (!Array.isArray(items)) {
          section.hidden = true;
          track.innerHTML = "";
          return;
        }

        const consented = items.filter(
          (it) =>
            it &&
            it.consent === true &&
            typeof it.image === "string" &&
            it.image.trim() !== "" &&
            typeof it.handle === "string" &&
            it.handle.trim() !== ""
        );

        if (consented.length === 0) {
          section.hidden = true;
          track.innerHTML = "";
          return;
        }

        track.innerHTML = "";
        consented.forEach((item) => {
          const card = document.createElement("article");
          card.className = "community-card";

          const photoBox = document.createElement("div");
          photoBox.className = "community-photo-box";

          const img = document.createElement("img");
          img.src = item.image;
          img.width = 400;
          img.height = 500;
          img.loading = "lazy";
          img.decoding = "async";
          img.alt = `عميل يرتدي هودي AMPORT ${item.handle}`;
          photoBox.appendChild(img);

          const meta = document.createElement("div");
          meta.className = "community-card-meta";

          const handle = document.createElement("span");
          handle.className = "community-handle";
          handle.textContent = item.handle.startsWith("@") ? item.handle : "@" + item.handle;
          meta.appendChild(handle);

          if (typeof item.postUrl === "string" && /^https?:\/\//i.test(item.postUrl.trim())) {
            const link = document.createElement("a");
            link.className = "community-post-link";
            link.href = item.postUrl.trim();
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "IG ↗";
            link.setAttribute("aria-label", `منشور إنستجرام ${handle.textContent}`);
            meta.appendChild(link);
          }

          card.appendChild(photoBox);
          card.appendChild(meta);
          track.appendChild(card);
        });

        section.hidden = false;
        setupCommunityControls(section, track);
      })
      .catch(() => {
        // When opened directly via file://, browsers block fetch() due to CORS:
        // keep pre-rendered consented cards visible if present.
        if (window.location.protocol === "file:" && track.children.length > 0) {
          section.hidden = false;
          setupCommunityControls(section, track);
        } else {
          section.hidden = true;
        }
      });
  }

  // --------------------------------------------------------------------------
  // Boot
  // --------------------------------------------------------------------------
  window.addEventListener("amport:statechange", () => {
    S.applyLang();
    updateHeaderBadges();
    renderCartDrawer();
    renderHomeProducts();
    renderAuthSlots();
  });

  initGlobalUI();
  renderHomeProducts();
  initShopPage();
  initProductPage();
  initCartPage();
  initWishlistPage();
  initCheckoutPage();
  initTrackPage();
  renderAuthSlots();
  initCommunityGallery();
})();
