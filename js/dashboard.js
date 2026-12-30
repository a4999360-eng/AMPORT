// AMPORT Server-Protected Owner Orders & Abandoned Carts Dashboard
(function () {
  const loginCard = document.getElementById("dash-login-card");
  const loginForm = document.getElementById("dash-login-form");
  const loginErr = document.getElementById("dash-login-err");
  const workspace = document.getElementById("dash-workspace");
  const logoutBtn = document.getElementById("dash-logout-btn");
  const refreshBtn = document.getElementById("dash-refresh-btn");
  const alertBox = document.getElementById("dash-alert");
  const alertMetaEl = document.getElementById("dash-alert-meta");
  const enableOwnerPushBtn = document.getElementById("dash-enable-push-btn");
  const testOwnerPushBtn = document.getElementById("dash-test-push-btn");
  const statsEl = document.getElementById("dash-stats");
  const cartsEl = document.getElementById("dash-carts-list");
  const ordersEl = document.getElementById("dash-orders-list");

  function b64UrlToUint8(b64) {
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
  }

  async function enableOwnerPushOnDevice() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      showAlert("المتصفح الحالي لا يدعم إشعارات Push (جرّب Chrome/Edge على أندرويد أو الكمبيوتر، أو ثبّت التطبيق على الآيفون).", true);
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      showAlert("يجب السماح بالإشعارات من المتصفح عشان يوصلك التنبيه الفوري.", true);
      return;
    }
    try {
      const keyRes = await fetch("/api/push/public-key").then((r) => r.json());
      if (!keyRes || !keyRes.ok || !keyRes.publicKey) {
        showAlert("مفتاح الإشعارات غير متوفر على السيرفر.", true);
        return;
      }
      const reg = await navigator.serviceWorker.register("./sw.js");
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: b64UrlToUint8(keyRes.publicKey)
        });
      }
      const res = await fetch("/api/admin/owner-push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        showAlert("✓ تم تفعيل تنبيهات المالك الفورية على هذا الجهاز بنجاح! هيوصلك إشعار عند أي طلب أو سلة جديدة.");
        loadDashboard();
      } else {
        showAlert(data.error || "تعذّر حفظ اشتراك التنبيه.", true);
      }
    } catch {
      showAlert("تعذّر تفعيل إشعارات هذا الجهاز (تأكد من فتح الموقع عبر HTTPS).", true);
    }
  }

  const STATUS_LABELS = {
    pending: "في انتظار ساعة التذكير",
    reminded: "تم إرسال إشعار Push",
    recovered: "فتح لينك الاسترجاع",
    completed: "اكتمل الطلب (ملغي التذكير)",
    expired: "منتهي الصلاحية"
  };

  function showAlert(msg, isErr = false) {
    alertBox.hidden = false;
    alertBox.textContent = msg;
    alertBox.style.borderColor = isErr ? "#C92A2A" : "var(--black)";
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtTime(ms) {
    if (!ms) return "-";
    return new Date(Number(ms)).toLocaleString("ar-EG", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function renderDashboard(data) {
    const carts = data.carts || [];
    const orders = data.orders || [];
    const ownerAlerts = data.ownerAlerts || {};

    if (alertMetaEl) {
      const pushCount = Number(ownerAlerts.pushDevices || 0);
      const emailOk = Boolean(ownerAlerts.emailWebhookConfigured);
      alertMetaEl.innerHTML =
        `أجهزة المالك المفعّلة للتنبيه الفوري: <strong>${pushCount}</strong> · تنبيه الإيميل: <strong>${
          emailOk ? "مفعّل ✓" : "اختياري (غير مربوط بعد)"
        }</strong>`;
    }

    const pendingCount = carts.filter((c) => c.status === "pending").length;
    const remindedCount = carts.filter((c) => c.status === "reminded" || c.status === "recovered").length;

    statsEl.innerHTML = `
      <span class="notice-box" style="margin:0;">إجمالي الطلبات: <strong>${orders.length}</strong></span>
      <span class="notice-box" style="margin:0;">سلات في الانتظار: <strong>${pendingCount}</strong></span>
      <span class="notice-box" style="margin:0;">تم تذكيرهم/استرجاعهم: <strong>${remindedCount}</strong></span>
    `;

    if (carts.length === 0) {
      cartsEl.innerHTML = `<div class="doc-card" style="text-align:center;">
        لا توجد سلات متروكة حاليًا — أي عميل يترك سلته بدون تأكيد يظهر هنا ويصلك تنبيه تلقائيًا بعد <strong>30 دقيقة</strong> من مغادرته.
      </div>`;
    } else {
      cartsEl.innerHTML = carts
        .map((c) => {
          const itemsText = (c.items || [])
            .map((it) => `${esc(it.productId)} (${esc(it.size)}) × ${Number(it.qty)}`)
            .join(" · ");
          const minsLeft = Math.max(0, Math.round((Number(c.remindAt) - Date.now()) / 60000));
          const totalDisp = c.currency === "USD" ? `$${c.totalUsd} USD` : `${c.totalEgp} EGP`;
          return `
            <article class="admin-item-card dash-card-close-row">
              <button type="button" class="dash-card-delete-btn" data-delete-cart="${esc(c.id)}" title="حذف السلة" aria-label="حذف السلة">✕</button>
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; align-items:flex-start;">
                <div>
                  <strong style="font-size:1.05rem;">${esc(c.customerName)}</strong>
                  <span style="margin-inline-start:10px; direction:ltr; display:inline-block; color:var(--muted);">${esc(c.customerPhone)}</span>
                  <div style="font-size:0.84rem; color:var(--muted); margin-top:4px;">
                    ${itemsText} — <strong>${esc(totalDisp)}</strong>
                    ${c.couponCode ? ` · كوبون: ${esc(c.couponCode)}` : ""}
                  </div>
                  <div style="font-size:0.8rem; color:var(--muted); margin-top:4px;">
                    الحالة: <strong>${esc(STATUS_LABELS[c.status] || c.status)}</strong>
                    · إشعار Push: <strong>${c.hasPush ? "مفعّل ✓" : "غير مفعّل"}</strong>
                    ${c.status === "pending" ? ` · متبقي للتذكير التلقائي: ~${minsLeft} دقيقة` : ""}
                    · آخر تحديث: ${esc(fmtTime(c.updatedAt))}
                  </div>
                </div>
                <div class="admin-actions-row">
                  <a href="${esc(c.whatsappUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
                    واتساب يدوي
                  </a>
                  <button type="button" class="btn btn-outline btn-sm" data-copy-link="${esc(c.recoverUrl)}">
                    نسخ رابط الاسترجاع
                  </button>
                  ${
                    c.status === "pending" && c.hasPush
                      ? `<button type="button" class="btn btn-outline btn-sm" data-send-push="${esc(c.id)}">إرسال Push الآن (اختبار)</button>`
                      : ""
                  }
                  ${
                    c.status !== "completed"
                      ? `<button type="button" class="btn btn-outline btn-sm" data-mark-cart="${esc(c.id)}">تم التأكيد</button>`
                      : ""
                  }
                </div>
              </div>
            </article>
          `;
        })
        .join("");

      cartsEl.querySelectorAll("[data-delete-cart]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-delete-cart");
          if (!window.confirm("حذف هذه السلة المتروكة من الصفحة نهائياً؟")) return;
          const res = await fetch("/api/admin/carts/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id })
          });
          if (res.ok) {
            showAlert("تم حذف السلة بنجاح.");
            loadDashboard();
          } else {
            showAlert("تعذّر حذف السلة.", true);
          }
        });
      });

      cartsEl.querySelectorAll("[data-copy-link]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const link = btn.getAttribute("data-copy-link");
          try {
            await navigator.clipboard.writeText(link);
            showAlert("تم نسخ رابط استرجاع السلة الخاص بنجاح.");
          } catch {
            showAlert(link);
          }
        });
      });

      cartsEl.querySelectorAll("[data-mark-cart]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-mark-cart");
          const res = await fetch("/api/admin/carts/mark", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, status: "completed" })
          });
          if (res.ok) {
            showAlert("تم تحديث حالة السلة إلى مكتملة وإلغاء التذكير.");
            loadDashboard();
          }
        });
      });

      cartsEl.querySelectorAll("[data-send-push]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-send-push");
          const res = await fetch("/api/admin/carts/send-push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id })
          });
          const d = await res.json().catch(() => ({}));
          if (res.ok && d.ok) {
            showAlert("تم إرسال إشعار Web Push لهذا العميل بنجاح (مرة واحدة فقط).");
          } else {
            showAlert(d.error || "تعذّر إرسال Push (تأكد من تفعيل الإشعار وHTTPS عند النشر).", true);
          }
          loadDashboard();
        });
      });
    }

    if (orders.length === 0) {
      ordersEl.innerHTML = `<div class="doc-card" style="text-align:center;">لا توجد طلبات مسجلة حتى الآن.</div>`;
    } else {
      const statuses = ["New", "Confirmed", "Processing", "Shipped", "Completed", "Cancelled", "Returned"];
      ordersEl.innerHTML = orders
        .map((o) => {
          const itemsLine = (o.items || [])
            .map((it) => `${esc(it.nameAr || it.productId)} (${esc(it.size)}) × ${Number(it.qty)}`)
            .join(" · ");
          return `
            <article class="admin-item-card dash-card-close-row">
              <button type="button" class="dash-card-delete-btn" data-delete-order="${esc(o.id)}" title="حذف الطلب" aria-label="حذف الطلب">✕</button>
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:12px; align-items:flex-start;">
                <div>
                  <strong style="font-size:1.05rem;">${esc(o.id)} — ${esc(o.customerName)}</strong>
                  <span style="margin-inline-start:8px; direction:ltr; display:inline-block; color:var(--muted);">${esc(o.customerPhone)}</span>
                  <div style="font-size:0.84rem; color:var(--muted); margin-top:4px;">
                    ${esc(o.govAr)} — ${esc(o.city)} — ${esc(o.address)}
                  </div>
                  <div style="font-size:0.84rem; margin-top:4px;">
                    ${itemsLine} · <strong>${esc(o.totalDisplay)}</strong> · الدفع: ${esc(o.paymentMethod)}
                  </div>
                  <div style="font-size:0.78rem; color:var(--muted); margin-top:4px;">${esc(fmtTime(o.createdAt))}</div>
                </div>
                <div>
                  <select class="field-select" data-order-status="${esc(o.id)}" style="min-width:160px;">
                    ${statuses
                      .map((st) => `<option value="${st}" ${o.status === st ? "selected" : ""}>${st}</option>`)
                      .join("")}
                  </select>
                </div>
              </div>
            </article>
          `;
        })
        .join("");

      ordersEl.querySelectorAll("[data-delete-order]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-delete-order");
          if (!window.confirm(`حذف الطلب ${id} من الصفحة نهائياً؟`)) return;
          const res = await fetch("/api/admin/orders/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id })
          });
          if (res.ok) {
            showAlert(`تم حذف الطلب ${id} بنجاح.`);
            loadDashboard();
          } else {
            showAlert("تعذّر حذف الطلب.", true);
          }
        });
      });

      ordersEl.querySelectorAll("[data-order-status]").forEach((sel) => {
        sel.addEventListener("change", async () => {
          const id = sel.getAttribute("data-order-status");
          const status = sel.value;
          const res = await fetch("/api/admin/orders/status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, status })
          });
          if (res.ok) showAlert(`تم تحديث حالة الطلب ${id} إلى ${status}.`);
        });
      });
    }
  }

  async function loadDashboard() {
    try {
      const res = await fetch("/api/admin/dashboard");
      if (res.status === 401) {
        loginCard.hidden = false;
        workspace.hidden = true;
        logoutBtn.hidden = true;
        return;
      }
      const data = await res.json();
      if (res.ok && data.ok) {
        loginCard.hidden = true;
        workspace.hidden = false;
        logoutBtn.hidden = false;
        renderDashboard(data);
      }
    } catch {
      showAlert("تعذّر الاتصال بالسيرفر.", true);
    }
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginErr.hidden = true;
    const password = loginForm.elements.password.value;
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        loginForm.reset();
        await loadDashboard();
      } else {
        loginErr.hidden = false;
        loginErr.textContent = data.error || "كلمة المرور غير صحيحة";
      }
    } catch {
      loginErr.hidden = false;
      loginErr.textContent = "تعذّر الاتصال بالسيرفر.";
    }
  });

  logoutBtn.addEventListener("click", async () => {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    loadDashboard();
  });

  refreshBtn.addEventListener("click", loadDashboard);

  if (enableOwnerPushBtn) {
    enableOwnerPushBtn.addEventListener("click", enableOwnerPushOnDevice);
  }
  if (testOwnerPushBtn) {
    testOwnerPushBtn.addEventListener("click", async () => {
      const res = await fetch("/api/admin/owner-push/test", { method: "POST" });
      if (res.ok) {
        showAlert("تم إرسال تنبيه التجربة للأجهزة المفعّلة (والإيميل لو مربوط).");
      } else {
        showAlert("تعذّر إرسال تنبيه التجربة.", true);
      }
    });
  }

  loadDashboard();
})();
