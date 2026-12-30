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

  function escapeHtml(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeAssetSrc(src) {
    const s = String(src || "").trim();
    return /^(assets\/|https:\/\/)/i.test(s) ? s : "assets/hoodie-black-front.jpg";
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
      listEl.innerHTML = `<p style="color:var(--muted); text-align:center; padding:32px 0;">${
        isAr() ? "سلة المشتريات فاضية حاليًا." : "Your shopping bag is empty."
      }</p>`;
    } else {
      listEl.innerHTML = totals.detailed
        .map(
          (it) => `
          <div class="cart-item-row">
            <div class="cart-item-thumb">
              <img src="${escapeHtml(safeAssetSrc(it.product.images.front))}" alt="${escapeHtml(it.product.nameEn)}" loading="lazy" decoding="async" />
            </div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; justify-content:space-between; gap:8px; align-items:flex-start;">
                <strong style="font-size:0.86rem; color:var(--black);">${escapeHtml(
                  isAr() ? it.product.nameAr : it.product.nameEn
                )}</strong>
                <button type="button" data-remove-cart="${escapeHtml(it.productId)}|${escapeHtml(it.size)}" style="color:var(--muted); font-size:0.8rem;">✕</button>
              </div>
              <div style="font-size:0.78rem; color:var(--muted);">
                ${isAr() ? "المقاس" : "Size"}: <strong style="color:var(--black);">${escapeHtml(it.size)}</strong> · SKU: ${escapeHtml(it.sku)}
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between; margin-top:4px;">
                <div class="qty-stepper" style="height:32px;">
                  <button type="button" data-qty-delta="${escapeHtml(it.productId)}|${escapeHtml(it.size)}|-1" style="width:28px; height:30px;">−</button>
                  <span style="min-width:26px; font-size:0.82rem;">${Number(it.qty)}</span>
                  <button type="button" data-qty-delta="${escapeHtml(it.productId)}|${escapeHtml(it.size)}|1" style="width:28px; height:30px;">+</button>
                </div>
                <strong style="font-size:0.88rem; color:var(--black);">${escapeHtml(S.formatUnitFromCurr(it.line))}</strong>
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
  // 2. Render Product Cards (Minimalist White/Grey 4-Col Video Style)
  // --------------------------------------------------------------------------
  let homeActiveFilter = "all";

  function buildProductCardHTML(p) {
    const ar = isAr();
    const totalStock = Object.values(p.variations).reduce((a, v) => a + v.stock, 0);
    const wished = S.isWished(p.id);
    const price = S.formatPrice(p.priceEGP, p.priceUSD);

    return `
      <article class="product-card" data-product-card="${escapeHtml(p.id)}">
        <div class="studio-card-media">
          <span class="card-tag-tl">${totalStock > 0 ? (ar ? "تصميم مبدئي" : "PROTOTYPE") : ar ? "نفد" : "SOLD OUT"}</span>
          <div class="card-corner-actions">
            <button type="button" class="card-mini-btn ${wished ? "is-wished" : ""}" data-wish-btn="${escapeHtml(p.id)}" aria-label="Wishlist" title="${ar ? "المفضلة" : "Wishlist"}">${wished ? "♥" : "♡"}</button>
            <button type="button" class="card-mini-btn" data-quick-add="${escapeHtml(p.id)}" aria-label="Quick Add" title="${ar ? "أضف للسلة" : "Quick Add"}">+</button>
          </div>
          <a href="product.html?id=${encodeURIComponent(p.id)}" style="display:flex; width:100%; height:100%; align-items:center; justify-content:center;">
            <img data-card-img="${escapeHtml(p.id)}" src="${escapeHtml(safeAssetSrc(p.images.front))}" alt="${escapeHtml(ar ? p.nameAr : p.nameEn)}" loading="lazy" decoding="async" />
          </a>
          <button type="button" class="card-flip-pill" data-flip-img="${escapeHtml(p.id)}" data-view="front">
            ${ar ? "الضهر ↺" : "BACK ↺"}
          </button>
        </div>
        <div class="product-card-body">
          <a href="product.html?id=${encodeURIComponent(p.id)}" class="product-card-title">${escapeHtml(ar ? p.nameAr : p.nameEn)}</a>
          <div class="product-card-bottom">
            <span class="product-price">${escapeHtml(price)}</span>
            <span class="product-card-sub">${escapeHtml(ar ? p.colorAr : p.colorEn)}</span>
          </div>
        </div>
      </article>
    `;
  }

  function buildLookbookTileHTML() {
    const ar = isAr();
    return `
      <article class="product-card">
        <a href="product.html?id=amp-b01-black" class="studio-card-media is-cover">
          <span class="card-tag-tl">LOOKBOOK</span>
          <img src="assets/look-back.jpg" alt="AMPORT WORN EVERYWHERE Lookbook" loading="lazy" />
        </a>
        <div class="product-card-body">
          <a href="product.html?id=amp-b01-black" class="product-card-title">${
            ar ? "إطلالة WORN EVERYWHERE — Batch 001" : "WORN EVERYWHERE — BATCH 001 LOOK"
          }</a>
          <div class="product-card-bottom">
            <span class="product-price">${ar ? "استكشف" : "EXPLORE"}</span>
            <span class="product-card-sub">EST. IN FAYOUM</span>
          </div>
        </div>
      </article>
    `;
  }

  function bindProductGridEvents(container) {
    container.querySelectorAll("[data-flip-img]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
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
            ? isAr() ? "الضهر ↺" : "BACK ↺"
            : isAr() ? "الأمام ↺" : "FRONT ↺";
      });
    });

    container.querySelectorAll("[data-wish-btn]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const pid = btn.getAttribute("data-wish-btn");
        const added = S.toggleWishlist(pid);
        showToast(
          added
            ? isAr() ? "تمت الإضافة للمفضلة ♥" : "Added to Wishlist ♥"
            : isAr() ? "تمت الإزالة من المفضلة" : "Removed from Wishlist"
        );
      });
    });

    container.querySelectorAll("[data-quick-add]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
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
    const allVisible = (D.products || []).filter((p) => p.hidden !== true);
    const filtered =
      homeActiveFilter === "all"
        ? allVisible
        : allVisible.filter((p) => String(p.colorKey || "").toLowerCase() === homeActiveFilter);

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="doc-card" style="grid-column:1/-1; text-align:center;">${
        isAr() ? "لا توجد منتجات متاحة حاليًا." : "No products available right now."
      }</div>`;
      return;
    }

    let html = filtered.map(buildProductCardHTML).join("");
    if (homeActiveFilter === "all" && filtered.length === 3) {
      html += buildLookbookTileHTML();
    }
    grid.innerHTML = html;
    bindProductGridEvents(grid);
  }

  function initHomeFilters() {
    const pills = document.querySelectorAll("[data-home-filter]");
    if (pills.length === 0) return;
    pills.forEach((btn) => {
      btn.addEventListener("click", () => {
        homeActiveFilter = btn.getAttribute("data-home-filter") || "all";
        pills.forEach((x) => x.classList.toggle("is-active", x === btn));
        renderHomeProducts();
      });
    });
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
      const stageEl = root.querySelector("[data-pdp-stage]");
      if (stageEl) stageEl.classList.toggle("is-look", activeView === "look" && p.colorKey === "black");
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
          stockEl.style.color = "#C92A2A";
        } else if (variation.stock <= 3) {
          stockEl.textContent = ar ? `تنبيه: متبقي ${variation.stock} قطع فقط` : `Low Stock: ${variation.stock} left`;
          stockEl.style.color = "#9C6B00";
        } else {
          stockEl.textContent = ar ? `متاح (${variation.stock} قطعة — مخزون تجريبي)` : `In Stock (${variation.stock} sample units)`;
          stockEl.style.color = "#1B7A3D";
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

    window.addEventListener("amport:select-size", (ev) => {
      const sz = ev && ev.detail && ev.detail.size;
      if (sz && ["S", "M", "L", "XL"].includes(sz)) {
        activeSize = sz;
        qty = 1;
        renderPDP();
      }
    });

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

    const banner = root.querySelector("[data-cart-recovery-banner]");
    const params = new URLSearchParams(window.location.search);
    const recoverToken = params.get("recover");

    if (recoverToken) {
      try {
        window.history.replaceState({}, "", window.location.pathname);
      } catch {}

      fetch(`/api/abandoned-carts/recover?token=${encodeURIComponent(recoverToken)}`)
        .then((r) => r.json().then((d) => ({ ok: r.ok, status: r.status, data: d })))
        .then((res) => {
          const ar = isAr();
          if (res.ok && res.data && res.data.ok) {
            const restored = S.restoreRecoveredCart(res.data);
            if (banner) {
              banner.hidden = false;
              banner.textContent = restored
                ? (ar
                    ? "تم استرجاع سلّتك المحفوظة بنجاح! راجع المقاسات والكمية وأكمل طلبك الآن."
                    : "Your saved cart has been restored! Review your items and complete checkout.")
                : (ar
                    ? "بعض القطع لم تعد متوفرة في المخزون حالياً."
                    : "Saved items are currently out of stock.");
            }
          } else if (banner) {
            banner.hidden = false;
            banner.textContent =
              res.status === 409
                ? (ar ? "تم إكمال هذا الطلب بالفعل." : "This order has already been completed.")
                : (ar ? "انتهت صلاحية رابط الاسترجاع أو الرابط غير صالح." : "This recovery link is invalid or expired.");
          }
        })
        .catch(() => {});
    }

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
            <div class="cart-item-thumb"><img src="${escapeHtml(safeAssetSrc(it.product.images.front))}" alt="${escapeHtml(it.product.nameEn)}" loading="lazy" decoding="async" /></div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                <div>
                  <strong style="color:var(--black);">${escapeHtml(ar ? it.product.nameAr : it.product.nameEn)}</strong>
                  <div style="font-size:0.82rem; color:var(--muted);">${escapeHtml(ar ? it.product.colorAr : it.product.colorEn)} · ${ar ? "المقاس" : "Size"}: ${escapeHtml(it.size)} · ${escapeHtml(it.sku)}</div>
                </div>
                <button type="button" data-cp-rm="${escapeHtml(it.productId)}|${escapeHtml(it.size)}" style="color:var(--muted);">✕</button>
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between;">
                <div class="qty-stepper">
                  <button type="button" data-cp-qty="${escapeHtml(it.productId)}|${escapeHtml(it.size)}|-1">−</button>
                  <span>${Number(it.qty)}</span>
                  <button type="button" data-cp-qty="${escapeHtml(it.productId)}|${escapeHtml(it.size)}|1">+</button>
                </div>
                <strong style="font-size:1rem; color:var(--black);">${escapeHtml(S.formatUnitFromCurr(it.line))}</strong>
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
      const ar = isAr();
      const totals = S.calculateTotals(govSelect.value);
      const listEl = document.querySelector("[data-co-items]");
      const subEl = document.querySelector("[data-co-sub]");
      const discEl = document.querySelector("[data-co-disc]");
      const shipEl = document.querySelector("[data-co-ship]");
      const totEl = document.querySelector("[data-co-total]");
      const currBadge = document.querySelector("[data-co-curr-badge]");

      if (currBadge) currBadge.textContent = totals.curr;

      if (totals.detailed.length === 0) {
        listEl.innerHTML = `<p style="color:var(--muted);">${
          isAr() ? "السلة فاضية — أضف منتج أولاً من المتجر." : "Your bag is empty — add an item from the shop first."
        }</p>`;
      } else {
        listEl.innerHTML = totals.detailed
          .map(
            (it) => `<div style="display:flex; justify-content:space-between; gap:10px; font-size:0.88rem; padding-bottom:8px; border-bottom:1px solid var(--line);">
              <span>${escapeHtml(ar ? it.product.nameAr : it.product.nameEn)} (${escapeHtml(it.size)}) × ${Number(it.qty)}</span>
              <strong>${escapeHtml(S.formatUnitFromCurr(it.line))}</strong>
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
        draftId: S.getDraftId(),
        sessionKey: S.getSessionKey(),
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
        subtotalFormatted: S.formatUnitFromCurr(totals.subtotal),
        discountFormatted: S.formatUnitFromCurr(totals.discount),
        shippingFormatted: S.formatUnitFromCurr(totals.shipping),
        eta: totals.govObj.etaAr,
        totalFormatted: S.formatUnitFromCurr(totals.total)
      };

      orderSubmitted = true;
      fetch("/api/orders", {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(order)
      }).catch(() => {});

      S.saveOrder(order);
      const waUrl = S.buildOrderWhatsAppUrl(order);
      S.clearCart();

      // Show confirmation + direct WhatsApp send button
      const container = document.querySelector("[data-checkout-container]");
      if (container) {
        container.innerHTML = `
          <div class="form-card" style="max-width:720px; margin-inline:auto; border-color:var(--black);">
            <span class="mono-kicker">ORDER CREATED // ${escapeHtml(order.id)}</span>
            <h2 class="en-display" style="font-size:2.6rem; margin:6px 0; color:var(--black);">ORDER READY FOR WHATSAPP</h2>
            <p style="color:var(--black); margin:0;">
              ${ar ? `تم تسجيل طلبك برقم <strong>${escapeHtml(order.id)}</strong> بنجاح! اضغط على الزر بالأسفل لإرسال تفاصيل الطلب كاملة على واتساب AMPORT (${escapeHtml(CFG.BUSINESS_PHONE)}) لتأكيده فورًا.` : `Order <strong>${escapeHtml(order.id)}</strong> saved! Click below to send all order details directly to AMPORT WhatsApp (${escapeHtml(CFG.BUSINESS_PHONE)}).`}
            </p>
            <div class="notice-box">
              <div><strong>${ar ? "العميل:" : "Customer:"}</strong> ${escapeHtml(order.customer.name)} (${escapeHtml(order.customer.phone)})</div>
              <div><strong>${ar ? "العنوان:" : "Address:"}</strong> ${escapeHtml(order.customer.govAr)} — ${escapeHtml(order.customer.city)} — ${escapeHtml(order.customer.address)}</div>
              <div><strong>${ar ? "الدفع:" : "Payment:"}</strong> ${escapeHtml(order.paymentLabel)}</div>
              <div><strong>${ar ? "الإجمالي:" : "Total:"}</strong> ${escapeHtml(order.totalFormatted)}</div>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:12px;">
              <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="flex:1 1 240px;">
                ${ar ? "إرسال الطلب على واتساب الآن" : "SEND ORDER ON WHATSAPP NOW"}
              </a>
              <a href="track.html?order=${encodeURIComponent(order.id)}" class="btn btn-outline" style="flex:1 1 180px;">
                ${ar ? "تتبّع الطلب" : "TRACK ORDER"}
              </a>
            </div>
            <p style="font-size:0.82rem; color:var(--muted); margin:0;">
              ${ar ? "رابط واتساب البديل:" : "Backup WhatsApp link:"} <a href="${escapeHtml(CFG.WHATSAPP_LINK)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">${escapeHtml(CFG.WHATSAPP_LINK)}</a>
            </p>
          </div>
        `;
      }

      // Attempt opening WhatsApp directly
      window.open(waUrl, "_blank", "noopener,noreferrer");
    });

    window.addEventListener("amport:statechange", () => {
      populateGovs();
      renderSummary();
    });

    if (govSelect) populateGovs();
    renderSummary();
    updatePayHint("cod");
    prefillCheckoutFromUser();

    // Abandoned Cart Opt-In Consent + Web Push Subscription + Draft Sync
    const recoveryCheck = form.querySelector("[name='cartRecoveryConsent']");
    const pushBtn = form.querySelector("[data-push-enable-btn]");
    const pushStatus = form.querySelector("[data-push-status]");
    const nameInput = form.querySelector("[name='name']");
    const phoneInput = form.querySelector("[name='phone']");
    let orderSubmitted = false;
    let cachedPushSubId = localStorage.getItem("amport_push_sub_id_v1") || "";
    let draftTimer = null;

    function b64UrlToUint8(b64) {
      const pad = "=".repeat((4 - (b64.length % 4)) % 4);
      const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
      const arr = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
      return arr;
    }

    async function subscribeWebPush(askPermission) {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (pushStatus) pushStatus.textContent = isAr() ? "المتصفح لا يدعم إشعارات Push — الحفظ متاح والتذكير عبر واتساب متاح من الإدارة." : "Browser does not support Web Push — cart is still saved with consent.";
        return cachedPushSubId;
      }

      if (Notification.permission === "denied") {
        if (pushStatus) pushStatus.textContent = isAr() ? "الإشعارات محجوبة من المتصفح — تم حفظ الموافقة على السلة فقط." : "Notifications blocked in browser — cart saved with consent.";
        if (pushBtn) pushBtn.hidden = true;
        return "";
      }

      if (Notification.permission === "default") {
        if (!askPermission) {
          if (pushBtn) pushBtn.hidden = false;
          if (pushStatus) pushStatus.textContent = isAr() ? "اضغط لتفعيل إشعار التذكير بعد ساعة." : "Click to enable 1-hour reminder notification.";
          return cachedPushSubId;
        }
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          if (pushStatus) pushStatus.textContent = isAr() ? "لم يتم تفعيل الإشعار — يمكنك تفعيله من الزر." : "Notification not enabled.";
          if (pushBtn) pushBtn.hidden = false;
          return "";
        }
      }

      try {
        const keyRes = await fetch("/api/push/public-key").then((r) => r.json());
        if (!keyRes || !keyRes.ok || !keyRes.publicKey) {
          return cachedPushSubId;
        }
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: b64UrlToUint8(keyRes.publicKey)
          });
        }
        const subRes = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subscription: sub.toJSON() })
        }).then((r) => r.json());

        if (subRes && subRes.ok && subRes.subId) {
          cachedPushSubId = subRes.subId;
          localStorage.setItem("amport_push_sub_id_v1", cachedPushSubId);
          if (pushBtn) pushBtn.hidden = true;
          if (pushStatus) pushStatus.textContent = isAr() ? "✓ تم تفعيل إشعار التذكير بعد ساعة بنجاح" : "✓ 1-hour reminder notification enabled";
        }
      } catch {
        if (pushStatus) pushStatus.textContent = isAr() ? "تم حفظ موافقتك على السلة (إشعار المتصفح يتفعل على HTTPS)." : "Cart consent saved (Web Push requires HTTPS).";
      }
      return cachedPushSubId;
    }

    function syncAbandonedDraft(keepalive = false) {
      if (orderSubmitted || !recoveryCheck || !recoveryCheck.checked) return;
      const items = S.getCart();
      if (!items.length) return;
      const nm = nameInput ? nameInput.value.trim() : "";
      const ph = phoneInput ? phoneInput.value.trim() : "";
      const egPhoneRegex = /^(\+?20)?0?1[0125][0-9]{8}$/;
      if (nm.length < 2 || !egPhoneRegex.test(ph.replace(/[\s-]/g, ""))) return;

      try {
        sessionStorage.setItem(
          "amport_draft_consent_v1",
          JSON.stringify({ name: nm, phone: ph, consent: true })
        );
      } catch {}

      const totals = S.calculateTotals(govSelect ? govSelect.value : "FYM");
      const curr = S.getCurrency();
      const payload = {
        consent: true,
        sessionKey: S.getSessionKey(),
        name: nm,
        phone: ph,
        items,
        couponCode: totals.couponCode || "",
        currency: curr,
        totalEgp: curr === "EGP" ? totals.total : Math.round(totals.total * 40),
        totalUsd: curr === "USD" ? totals.total : Math.round(totals.total / 40),
        pushSubId: cachedPushSubId || null
      };

      fetch("/api/abandoned-carts", {
        method: "POST",
        keepalive,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then((r) => r.json())
        .then((res) => {
          if (res && res.ok && res.draftId) S.setDraftId(res.draftId);
        })
        .catch(() => {});
    }

    function scheduleDraftSync() {
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => syncAbandonedDraft(false), 750);
    }

    if (recoveryCheck) {
      recoveryCheck.addEventListener("change", async () => {
        if (recoveryCheck.checked) {
          await subscribeWebPush(true);
          syncAbandonedDraft(false);
        } else {
          try { sessionStorage.removeItem("amport_draft_consent_v1"); } catch {}
          if (pushBtn) pushBtn.hidden = true;
          if (pushStatus) pushStatus.textContent = "";
        }
      });
    }
    if (pushBtn) {
      pushBtn.addEventListener("click", async () => {
        await subscribeWebPush(true);
        syncAbandonedDraft(false);
      });
    }
    if (nameInput) nameInput.addEventListener("input", scheduleDraftSync);
    if (phoneInput) phoneInput.addEventListener("input", scheduleDraftSync);
    if (phoneInput) phoneInput.addEventListener("blur", () => syncAbandonedDraft(false));
    window.addEventListener("pagehide", () => syncAbandonedDraft(true));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") syncAbandonedDraft(true);
    });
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
        loading.style.color = "#A0A0A0";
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
          info.style.color = "var(--muted)";
          info.textContent = isAr()
            ? `تم ربط بيانات الطلب بحسابك (${user.email}):`
            : `Signed in (${user.email}):`;
          slot.appendChild(info);
        }
        slot.appendChild(buildSignedInNode(user, false));
      } else if (kind === "checkout") {
        const label = document.createElement("span");
        label.style.fontSize = "0.84rem";
        label.style.color = "var(--muted)";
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
          fallback.style.color = "var(--muted)";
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
        <div class="doc-card" style="border-color:var(--black);">
          <span class="mono-kicker">ORDER // ${escapeHtml(order.id)}</span>
          <h2 style="margin-top:8px;">${isAr() ? "الحالة الحالية:" : "Current Status:"} ${escapeHtml(order.status)}</h2>
          <p><strong>${isAr() ? "العميل:" : "Customer:"}</strong> ${escapeHtml(order.customer.name)} · ${escapeHtml(order.customer.phone)}</p>
          <p><strong>${isAr() ? "العنوان:" : "Delivery:"}</strong> ${escapeHtml(order.customer.govAr)} — ${escapeHtml(order.customer.city)}</p>
          <p><strong>${isAr() ? "الإجمالي:" : "Total:"}</strong> ${escapeHtml(order.totalFormatted)} (${escapeHtml(order.paymentLabel)})</p>
          <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="margin-top:10px;">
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
                <strong>${escapeHtml(o.id)}</strong>
                <span class="product-price" style="font-size:0.85rem;">${escapeHtml(o.status)}</span>
              </div>
              <p style="margin:6px 0 0;">${escapeHtml(o.totalFormatted)} · ${escapeHtml(o.customer.govAr)}</p>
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
  // 9. Enter Curtain (Slides Up to Reveal Pure White Storefront)
  // --------------------------------------------------------------------------
  function initEnterCurtain() {
    const curtain = document.getElementById("enter-curtain");
    if (!curtain) return;

    const enterBtn = curtain.querySelector("[data-enter-store]");
    const replayBtns = document.querySelectorAll("[data-replay-cover]");
    const alreadyEntered =
      Boolean(window.location.hash) || sessionStorage.getItem("amport_entered_v1") === "1";

    function enterStore(immediate) {
      if (immediate) {
        curtain.style.transition = "none";
      }
      curtain.classList.add("is-entered");
      document.body.style.overflow = "";
      try {
        sessionStorage.setItem("amport_entered_v1", "1");
      } catch {}
      if (immediate) {
        requestAnimationFrame(() => {
          curtain.style.transition = "";
        });
      }
    }

    function showCover() {
      curtain.classList.remove("is-entered");
      document.body.style.overflow = "hidden";
      window.scrollTo({ top: 0, behavior: "auto" });
    }

    if (alreadyEntered) {
      enterStore(true);
    } else {
      document.body.style.overflow = "hidden";
    }

    if (enterBtn) {
      enterBtn.addEventListener("click", () => enterStore(false));
    }

    replayBtns.forEach((b) => {
      b.addEventListener("click", showCover);
    });
  }

  // --------------------------------------------------------------------------
  // 10. Interactive "Know Your Size" Calculator (Height + Weight + Fit -> Highlighted Chart)
  // --------------------------------------------------------------------------
  function recommendSize(heightCm, weightKg, fitMode) {
    // Weighted body frame index calibrated so 178 cm / 75 kg = Size M
    let score = 0;
    if (heightCm < 168) score += 0;
    else if (heightCm < 179) score += 1;
    else if (heightCm < 187) score += 2;
    else score += 3;

    let wScore = 0;
    if (weightKg < 64) wScore = 0;
    else if (weightKg < 80) wScore = 1;
    else if (weightKg < 94) wScore = 2;
    else wScore = 3;

    let combined = Math.max(score, wScore);
    if (score === 0 && wScore === 1) combined = 1;
    if (fitMode === "regular" && combined > 0 && heightCm < 176 && weightKg < 72) {
      combined = Math.max(0, combined - 1);
    }
    if (fitMode === "oversized" && weightKg >= 78 && heightCm >= 178 && combined === 1) {
      combined = 2;
    }

    return ["S", "M", "L", "XL"][Math.min(3, Math.max(0, combined))];
  }

  function initSizeCalculators() {
    const containers = document.querySelectorAll("[data-size-calculator]");
    const modal = document.getElementById("size-guide-modal");
    const openBtns = document.querySelectorAll("[data-open-size-modal]");
    const closeBtns = document.querySelectorAll("[data-close-size-modal]");

    if (modal) {
      openBtns.forEach((btn) => {
        btn.addEventListener("click", (e) => {
          // If on product.html and clicking anchor, still open modal cleanly
          if (btn.tagName === "A") e.preventDefault();
          modal.classList.add("is-open");
          const firstInput = modal.querySelector("input[name='height']");
          if (firstInput) setTimeout(() => firstInput.focus(), 40);
        });
      });

      closeBtns.forEach((btn) => {
        btn.addEventListener("click", () => modal.classList.remove("is-open"));
      });

      modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.remove("is-open");
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.classList.contains("is-open")) {
          modal.classList.remove("is-open");
        }
      });
    }

    if (containers.length === 0) return;

    function renderCalculator(box) {
      const ar = isAr();
      const chart = D.sizeGuide || [];
      let fitMode = box.dataset.fitMode || "oversized";
      let recommended = box.dataset.recSize || "";
      const hasPdp = Boolean(document.querySelector("[data-pdp-root]"));

      box.innerHTML = `
        <div class="size-guide-grid">
          <form class="kys-form" style="display:flex; flex-direction:column; gap:14px;">
            <div class="form-group">
              <label class="form-label">${ar ? "الطول (سم) — Height (cm)" : "Height (cm)"}</label>
              <input type="number" name="height" class="field-input" min="130" max="225" required placeholder="178" value="${box.dataset.lastHeight || ""}" style="direction:ltr;" />
            </div>
            <div class="form-group">
              <label class="form-label">${ar ? "الوزن (كجم) — Weight (kg)" : "Weight (kg)"}</label>
              <input type="number" name="weight" class="field-input" min="35" max="175" required placeholder="75" value="${box.dataset.lastWeight || ""}" style="direction:ltr;" />
            </div>
            <div class="form-group">
              <span class="form-label">${ar ? "تفضيل القصة — Fit Preference" : "Fit Preference"}</span>
              <div class="size-fit-toggle">
                <button type="button" class="fit-option-btn ${fitMode === "oversized" ? "is-active" : ""}" data-fit="oversized">
                  ${ar ? "أوفرسايزد / Oversized" : "Oversized Boxy"}
                </button>
                <button type="button" class="fit-option-btn ${fitMode === "regular" ? "is-active" : ""}" data-fit="regular">
                  ${ar ? "مظبوط أكثر / Fitted" : "Regular / Fitted"}
                </button>
              </div>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">
              ${ar ? "احسب مقاسي — FIND MY SIZE" : "FIND MY SIZE"}
            </button>
            <div data-kys-result></div>
            <p style="margin:2px 0 0; font-size:0.82rem; color:var(--muted);">
              ${ar ? "لسه محتار في مقاسك؟" : "Still unsure about your size?"}
              <a href="${CFG.WHATSAPP_LINK}" target="_blank" rel="noopener noreferrer" data-kys-wa style="color:var(--black); font-weight:700; text-decoration:underline;">
                ${ar ? "اسألنا على واتساب" : "Ask us on WhatsApp"}
              </a>
            </p>
          </form>

          <div>
            <h3 style="margin:0 0 8px; font-size:0.95rem; font-weight:700;">
              ${ar ? "جدول المقاسات (سم) — Size chart (cm)" : "Size chart (cm)"}
            </h3>
            <table class="size-table">
              <thead>
                <tr>
                  <th>${ar ? "المقاس" : "Size"}</th>
                  <th>${ar ? "الطول" : "Length"}</th>
                  <th>${ar ? "العرض" : "Width"}</th>
                  <th>${ar ? "الكم" : "Sleeve"}</th>
                </tr>
              </thead>
              <tbody>
                ${chart
                  .map(
                    (r) => `
                  <tr data-size-row="${r.size}" class="${recommended === r.size ? "is-recommended-row" : ""}">
                    <td><strong>${r.size}</strong></td>
                    <td>${r.length}</td>
                    <td>${r.chest}</td>
                    <td>${r.sleeve}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;

      const form = box.querySelector(".kys-form");
      const resultEl = box.querySelector("[data-kys-result]");
      const waLink = box.querySelector("[data-kys-wa]");

      function showResult(sz, h, w) {
        box.dataset.recSize = sz;
        box.querySelectorAll("[data-size-row]").forEach((tr) => {
          tr.classList.toggle("is-recommended-row", tr.getAttribute("data-size-row") === sz);
        });

        const waMsg = `أهلاً AMPORT، طولي ${h} سم ووزني ${w} كجم، وحاسبة الموقع رشحتلي مقاس ${sz}. ممكن تأكدولي المقاس المناسب؟`;
        if (waLink) {
          waLink.href = `https://wa.me/${CFG.WHATSAPP_PHONE}?text=${encodeURIComponent(waMsg)}`;
        }

        resultEl.innerHTML = `
          <div class="size-result-card">
            <span class="size-result-badge">${sz}</span>
            <div style="flex:1;">
              <strong style="display:block; font-size:0.96rem; color:var(--black);">
                ${ar ? `مقاسك المقترح: مقاس ${sz}` : `Your recommended size: Size ${sz}`}
              </strong>
              <span style="display:block; font-size:0.78rem; color:var(--muted);">
                ${ar ? `بناءً على طولك (${h} سم) ووزنك (${w} كجم)` : `Based on ${h} cm height and ${w} kg weight`}
              </span>
            </div>
            ${
              hasPdp
                ? `<button type="button" class="btn btn-primary btn-sm" data-apply-rec="${sz}">${
                    ar ? `اختيار ${sz}` : `Select ${sz}`
                  }</button>`
                : `<a href="product.html" class="btn btn-primary btn-sm">${ar ? "اذهب للمنتج" : "Shop Now"}</a>`
            }
          </div>
        `;

        const applyBtn = resultEl.querySelector("[data-apply-rec]");
        if (applyBtn) {
          applyBtn.addEventListener("click", () => {
            window.dispatchEvent(new CustomEvent("amport:select-size", { detail: { size: sz } }));
            if (modal) modal.classList.remove("is-open");
            showToast(ar ? `تم اختيار مقاس ${sz}` : `Selected Size ${sz}`);
          });
        }
      }

      if (recommended && box.dataset.lastHeight && box.dataset.lastWeight) {
        showResult(recommended, box.dataset.lastHeight, box.dataset.lastWeight);
      }

      box.querySelectorAll("[data-fit]").forEach((fb) => {
        fb.addEventListener("click", () => {
          fitMode = fb.getAttribute("data-fit");
          box.dataset.fitMode = fitMode;
          box.querySelectorAll("[data-fit]").forEach((x) => x.classList.toggle("is-active", x === fb));
          const hVal = Number(form.elements.height.value);
          const wVal = Number(form.elements.weight.value);
          if (hVal >= 130 && wVal >= 35) {
            showResult(recommendSize(hVal, wVal, fitMode), hVal, wVal);
          }
        });
      });

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const h = Number(form.elements.height.value);
        const w = Number(form.elements.weight.value);
        if (!Number.isFinite(h) || !Number.isFinite(w) || h < 130 || w < 35) {
          showToast(ar ? "أدخل طول ووزن صحيحين" : "Enter valid height and weight");
          return;
        }
        box.dataset.lastHeight = String(h);
        box.dataset.lastWeight = String(w);
        const sz = recommendSize(h, w, fitMode);
        showResult(sz, h, w);
      });
    }

    containers.forEach(renderCalculator);
    window.addEventListener("amport:statechange", () => {
      containers.forEach(renderCalculator);
    });
  }

  // --------------------------------------------------------------------------
  // 11. Editorial Winter Snow Canvas (All Pages, Rich Contrast on White & Dark)
  // --------------------------------------------------------------------------
  function initWinterSnow() {
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    // Ensure every public storefront page gets the full-viewport ambient snowfall
    if (!document.querySelector("canvas[data-snow-layer='ambient']")) {
      const ambientCanvas = document.createElement("canvas");
      ambientCanvas.className = "snow-canvas snow-canvas--ambient";
      ambientCanvas.setAttribute("data-snow-layer", "ambient");
      ambientCanvas.setAttribute("aria-hidden", "true");
      document.body.prepend(ambientCanvas);
    }

    const canvases = document.querySelectorAll("canvas[data-snow-layer]");
    if (canvases.length === 0) return;

    // Pre-render lightweight snow sprites once (soft frost orbs + delicate 6-arm snow crystals)
    function makeOrbSprite(kind) {
      const c = document.createElement("canvas");
      c.width = 32;
      c.height = 32;
      const g = c.getContext("2d");
      if (!g) return c;
      const cx = 16;
      const cy = 16;

      if (kind === "ambient") {
        const grad = g.createRadialGradient(cx, cy, 0.5, cx, cy, 13.5);
        grad.addColorStop(0.0, "rgba(130, 140, 154, 0.95)");
        grad.addColorStop(0.45, "rgba(155, 164, 176, 0.85)");
        grad.addColorStop(0.76, "rgba(175, 184, 196, 0.38)");
        grad.addColorStop(1.0, "rgba(175, 184, 196, 0)");
        g.fillStyle = grad;
      } else {
        const grad = g.createRadialGradient(cx, cy, 0.5, cx, cy, 13.5);
        grad.addColorStop(0.0, "rgba(255, 255, 255, 0.98)");
        grad.addColorStop(0.42, "rgba(255, 255, 255, 0.82)");
        grad.addColorStop(0.75, "rgba(255, 255, 255, 0.28)");
        grad.addColorStop(1.0, "rgba(255, 255, 255, 0)");
        g.fillStyle = grad;
      }
      g.beginPath();
      g.arc(cx, cy, 13.5, 0, Math.PI * 2);
      g.fill();
      return c;
    }

    function makeCrystalSprite(kind, variant) {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const g = c.getContext("2d");
      if (!g) return c;

      const strokeCol = kind === "ambient" ? "rgba(116, 126, 140, 0.95)" : "rgba(255, 255, 255, 0.96)";
      const glowCol = kind === "ambient" ? "rgba(155, 165, 180, 0.32)" : "rgba(255, 255, 255, 0.35)";

      g.translate(32, 32);
      g.lineCap = "round";
      g.lineJoin = "round";

      // Subtle icy softness underneath the crystal arms
      const halo = g.createRadialGradient(0, 0, 1, 0, 0, 26);
      halo.addColorStop(0, glowCol);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = halo;
      g.beginPath();
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = strokeCol;

      for (let arm = 0; arm < 6; arm++) {
        g.save();
        g.rotate((arm * Math.PI) / 3);

        // Main 6-point spine
        g.lineWidth = variant === 0 ? 2.4 : 2.1;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -24);
        g.stroke();

        // Outer delicate chevron branches
        g.lineWidth = 1.9;
        g.beginPath();
        g.moveTo(0, -14);
        g.lineTo(-6.2, -19.5);
        g.moveTo(0, -14);
        g.lineTo(6.2, -19.5);

        if (variant === 0) {
          // Inner secondary crystal branches for detailed snowflake variety
          g.moveTo(0, -7.5);
          g.lineTo(-4.2, -11.5);
          g.moveTo(0, -7.5);
          g.lineTo(4.2, -11.5);
        } else {
          // Diamond-like small side ticks near tip
          g.moveTo(0, -19.5);
          g.lineTo(-3.2, -22.5);
          g.moveTo(0, -19.5);
          g.lineTo(3.2, -22.5);
        }
        g.stroke();
        g.restore();
      }

      // Tiny crisp center star core
      g.fillStyle = strokeCol;
      g.beginPath();
      g.arc(0, 0, 2.2, 0, Math.PI * 2);
      g.fill();

      return c;
    }

    const sprites = {
      ambient: {
        orb: makeOrbSprite("ambient"),
        crystals: [makeCrystalSprite("ambient", 0), makeCrystalSprite("ambient", 1)]
      },
      dark: {
        orb: makeOrbSprite("dark"),
        crystals: [makeCrystalSprite("dark", 0), makeCrystalSprite("dark", 1)]
      }
    };

    const systems = [];

    canvases.forEach((canvas) => {
      const mode = canvas.getAttribute("data-snow-layer");
      const themeSprites = mode === "ambient" ? sprites.ambient : sprites.dark;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      let width = 0;
      let height = 0;
      let flakes = [];
      let inView = true;

      if (mode !== "ambient" && "IntersectionObserver" in window && canvas.parentElement) {
        const io = new IntersectionObserver(
          (entries) => {
            inView = entries[0] ? entries[0].isIntersecting : true;
          },
          { threshold: 0.01 }
        );
        io.observe(canvas.parentElement);
      }

      function isActive() {
        if (mode !== "ambient" && canvas.parentElement && canvas.parentElement.classList.contains("is-entered")) {
          return false;
        }
        return inView;
      }

      function resize() {
        const rect = canvas.parentElement
          ? canvas.parentElement.getBoundingClientRect()
          : { width: window.innerWidth, height: window.innerHeight };
        width = mode === "ambient" ? window.innerWidth : Math.max(300, Math.round(rect.width));
        height = mode === "ambient" ? window.innerHeight : Math.max(300, Math.round(rect.height));

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const density =
          mode === "ambient"
            ? Math.min(54, Math.max(26, Math.floor((width * height) / 26000)))
            : Math.min(48, Math.max(22, Math.floor((width * height) / 28000)));
        if (flakes.length === 0 || Math.abs(flakes.length - density) > 8) {
          flakes = Array.from({ length: density }, () => createFlake(true));
        }
      }

      function createFlake(randomY) {
        const depth = Math.random(); // 0 = far/small/slow, 1 = near/larger/faster
        const compact = (width || window.innerWidth) < 640;
        const isCrystal = Math.random() < 0.56; // Mix of real 6-arm snowflake stars and soft frosted orbs
        const crystalIdx = Math.random() < 0.55 ? 0 : 1;
        const size = isCrystal
          ? (compact ? 9 + depth * 8 : 10 + depth * 11)
          : (compact ? 3.5 + depth * 4.5 : 4 + depth * 5.5);

        return {
          x: Math.random() * (width || window.innerWidth),
          y: randomY ? Math.random() * (height || window.innerHeight) : -18,
          isCrystal,
          sprite: isCrystal ? themeSprites.crystals[crystalIdx] : themeSprites.orb,
          size,
          vy: (mode === "ambient" ? 0.45 : 0.5) + depth * 0.92,
          vx: (Math.random() - 0.5) * 0.24,
          swayAmp: 0.28 + depth * 0.58,
          swayPhase: Math.random() * Math.PI * 2,
          swaySpeed: 0.01 + Math.random() * 0.014,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: isCrystal ? (Math.random() - 0.5) * 0.018 : 0,
          alpha: mode === "ambient" ? 0.36 + depth * 0.42 : 0.34 + depth * 0.54
        };
      }

      function step() {
        if (!width || !height || !isActive()) return;
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.swayPhase += f.swaySpeed;
          f.y += f.vy;
          f.x += f.vx + Math.sin(f.swayPhase) * f.swayAmp;
          if (f.rotSpeed) f.rot += f.rotSpeed;

          if (f.y > height + 18) {
            flakes[i] = createFlake(false);
            continue;
          }
          if (f.x > width + 18) f.x = -14;
          else if (f.x < -18) f.x = width + 14;

          ctx.globalAlpha = f.alpha;
          if (f.isCrystal) {
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot);
            ctx.drawImage(f.sprite, -f.size * 0.5, -f.size * 0.5, f.size, f.size);
            ctx.restore();
          } else {
            ctx.drawImage(f.sprite, f.x - f.size * 0.5, f.y - f.size * 0.5, f.size, f.size);
          }
        }
        ctx.globalAlpha = 1;
      }

      resize();
      systems.push({ resize, step });
    });

    let rafId = null;
    function loop() {
      if (!document.hidden) {
        for (let i = 0; i < systems.length; i++) {
          systems[i].step();
        }
      }
      rafId = requestAnimationFrame(loop);
    }

    window.addEventListener("resize", () => {
      for (let i = 0; i < systems.length; i++) systems[i].resize();
    });

    rafId = requestAnimationFrame(loop);
    window.addEventListener("beforeunload", () => {
      if (rafId) cancelAnimationFrame(rafId);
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
    if (typeof syncSessionDraftIfConsented === "function") {
      syncSessionDraftIfConsented();
    }
  });

  let globalDraftTimer = null;
  function syncSessionDraftIfConsented() {
    if (document.querySelector("[data-checkout-form]")) return;
    try {
      const raw = sessionStorage.getItem("amport_draft_consent_v1");
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || !saved.consent || !saved.name || !saved.phone) return;
      const items = S.getCart();
      if (!items.length) return;
      clearTimeout(globalDraftTimer);
      globalDraftTimer = setTimeout(() => {
        const totals = S.calculateTotals("FYM");
        const curr = S.getCurrency();
        fetch("/api/abandoned-carts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            consent: true,
            sessionKey: S.getSessionKey(),
            name: saved.name,
            phone: saved.phone,
            items,
            couponCode: totals.couponCode || "",
            currency: curr,
            totalEgp: curr === "EGP" ? totals.total : Math.round(totals.total * 40),
            totalUsd: curr === "USD" ? totals.total : Math.round(totals.total / 40),
            pushSubId: localStorage.getItem("amport_push_sub_id_v1") || null
          })
        }).catch(() => {});
      }, 650);
    } catch {}
  }

  initEnterCurtain();
  initGlobalUI();
  initHomeFilters();
  renderHomeProducts();
  initShopPage();
  initProductPage();
  initCartPage();
  initWishlistPage();
  initCheckoutPage();
  initTrackPage();
  renderAuthSlots();
  // --------------------------------------------------------------------------
  // Minimal Monochrome Dotted Scroll Rail
  // --------------------------------------------------------------------------
  function initScrollRail() {
    const DOT_COUNT = 12;
    const rail = document.createElement("nav");
    rail.className = "amp-scroll-rail";
    rail.setAttribute("aria-label", "Page scroll indicator");

    const dots = [];
    for (let i = 0; i < DOT_COUNT; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "amp-scroll-dot";
      btn.setAttribute("aria-label", `Scroll ${Math.round((i / (DOT_COUNT - 1)) * 100)}%`);
      btn.addEventListener("click", () => {
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const targetY = Math.round((i / (DOT_COUNT - 1)) * maxScroll);
        window.scrollTo({ top: targetY, behavior: "smooth" });
      });
      rail.appendChild(btn);
      dots.push(btn);
    }
    document.body.appendChild(rail);

    function parseRgbDark(bg) {
      if (!bg || bg === "transparent" || bg === "rgba(0, 0, 0, 0)") return null;
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
      if (alpha < 0.35) return null;
      const lum = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
      return lum < 0.45;
    }

    function isPointOnDark(x, y) {
      const stack = document.elementsFromPoint(x, y);
      for (let i = 0; i < stack.length; i++) {
        const el = stack[i];
        if (el === rail || rail.contains(el)) continue;
        if (el.closest(".site-footer, .hero-editorial, .enter-curtain, .dark-section, .nav-drawer, .cart-drawer")) {
          return true;
        }
        const dark = parseRgbDark(window.getComputedStyle(el).backgroundColor);
        if (dark !== null) return dark;
      }
      return false;
    }

    let rafPending = false;
    function updateRail() {
      rafPending = false;
      const curtain = document.getElementById("enter-curtain");
      const curtainBlocking = curtain && !curtain.classList.contains("is-entered");
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;

      if (curtainBlocking || maxScroll < 80) {
        rail.classList.remove("is-visible");
        return;
      }

      rail.classList.add("is-visible");
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      const activeIdx = Math.round(progress * (DOT_COUNT - 1));
      const probeX = Math.max(8, window.innerWidth - 16);

      dots.forEach((dot, idx) => {
        dot.classList.toggle("is-active", idx === activeIdx);
        const rect = dot.getBoundingClientRect();
        const cy = rect.top + rect.height / 2;
        if (cy >= 0 && cy <= window.innerHeight) {
          dot.classList.toggle("is-on-dark", isPointOnDark(probeX, cy));
        }
      });
    }

    function scheduleUpdate() {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(updateRail);
      }
    }

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    const curtain = document.getElementById("enter-curtain");
    if (curtain && "MutationObserver" in window) {
      new MutationObserver(scheduleUpdate).observe(curtain, {
        attributes: true,
        attributeFilter: ["class"]
      });
    }

    updateRail();
  }

  initCommunityGallery();
  initSizeCalculators();
  initWinterSnow();
  initScrollRail();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();
