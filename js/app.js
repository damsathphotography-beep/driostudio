/**
 * DRIO Studio — Hardened Client Application (app.js)
 * Enforces Firebase Auth owner checks (no client-side adminPin fallback),
 * safe HTML escaping, bounded image compression for Spark plan, and
 * proxy-based WhatsApp/webhook dispatch.
 */
(function () {
  'use strict';

  const cfg = window.DRIO_CONFIG || {};
  const OWNER_EMAIL = (cfg.ownerEmail || 'damsathphotography@gmail.com').toLowerCase().trim();

  const state = {
    lang: 'en',
    orderBag: [],
    currentUser: null,
    isOwner: false,
    orders: [],
    activeChatOrderId: null,
    chatUnsubscribe: null,
    ordersUnsubscribe: null
  };

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatLkr(amount) {
    const num = Number(amount) || 0;
    return 'LKR ' + num.toLocaleString('en-LK');
  }

  function initFirebase() {
    if (!window.firebase || !cfg.firebaseConfig || !cfg.firebaseConfig.apiKey) {
      return null;
    }
    if (!firebase.apps.length) {
      firebase.initializeApp(cfg.firebaseConfig);
    }
    return {
      auth: firebase.auth(),
      db: firebase.firestore()
    };
  }

  const fb = initFirebase();

  function evaluateOwnerRole(user) {
    if (!user || !user.email) return false;
    return user.email.toLowerCase().trim() === OWNER_EMAIL;
  }

  function syncRoleUI() {
    const adminEls = document.querySelectorAll('[data-owner-only="true"]');
    adminEls.forEach((el) => {
      el.style.display = state.isOwner ? '' : 'none';
      el.setAttribute('aria-hidden', state.isOwner ? 'false' : 'true');
    });

    const authStatusEl = document.getElementById('authStatusBadge');
    if (authStatusEl) {
      if (!state.currentUser) {
        authStatusEl.textContent = state.lang === 'si' ? 'Guest' : 'Guest';
      } else if (state.isOwner) {
        authStatusEl.textContent = 'Owner Verified';
      } else {
        authStatusEl.textContent = state.currentUser.email || 'Customer';
      }
    }
  }

  function clearSubscriptions() {
    if (typeof state.ordersUnsubscribe === 'function') {
      state.ordersUnsubscribe();
      state.ordersUnsubscribe = null;
    }
    if (typeof state.chatUnsubscribe === 'function') {
      state.chatUnsubscribe();
      state.chatUnsubscribe = null;
    }
    state.orders = [];
    renderOrdersList();
  }

  function subscribeOrders() {
    clearSubscriptions();
    if (!fb || !state.currentUser) {
      return;
    }

    const ordersRef = fb.db.collection('orders');
    const query = state.isOwner
      ? ordersRef.orderBy('createdAt', 'desc').limit(100)
      : ordersRef.where('userId', '==', state.currentUser.uid).limit(50);

    state.ordersUnsubscribe = query.onSnapshot(
      (snap) => {
        state.orders = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        renderOrdersList();
      },
      (err) => {
        console.warn('Orders subscription restricted:', err && err.message ? err.message : err);
        state.orders = [];
        renderOrdersList();
      }
    );
  }

  function renderOrdersList() {
    const container = document.getElementById('ordersListContainer');
    if (!container) return;

    if (!state.currentUser) {
      container.innerHTML =
        '<p class="muted">' +
        escapeHtml(
          state.lang === 'si'
            ? 'ඇණවුම් බැලීමට කරුණාකර Sign In වන්න.'
            : 'Please sign in to view your orders.'
        ) +
        '</p>';
      return;
    }

    if (!state.orders.length) {
      container.innerHTML =
        '<p class="muted">' +
        escapeHtml(state.lang === 'si' ? 'ඇණවුම් හමු නොවීය.' : 'No orders found.') +
        '</p>';
      return;
    }

    container.innerHTML = state.orders
      .map((ord) => {
        const status = escapeHtml(ord.status || 'Pending');
        const total = formatLkr(ord.totalLkr || 0);
        const canManage = state.isOwner;
        const controls = canManage
          ? `<div class="order-owner-actions">
               <button type="button" data-order-status="${escapeHtml(ord.id)}" data-next-status="Confirmed">Confirm</button>
               <button type="button" data-order-status="${escapeHtml(ord.id)}" data-next-status="Dispatched">Dispatch</button>
             </div>`
          : '';
        return `
          <div class="order-card" data-order-id="${escapeHtml(ord.id)}">
            <div class="order-head">
              <strong>#${escapeHtml(ord.orderCode || ord.id)}</strong>
              <span class="status-pill">${status}</span>
            </div>
            <div class="order-meta">${escapeHtml(total)}</div>
            ${controls}
          </div>
        `;
      })
      .join('');
  }

  async function updateOrderStatus(orderId, nextStatus) {
    if (!fb || !state.currentUser || !state.isOwner) {
      alert(state.lang === 'si' ? 'අවසර නැත (Owner පමණි).' : 'Permission denied (Owner only).');
      return;
    }
    try {
      await fb.db.collection('orders').doc(orderId).update({
        status: String(nextStatus),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedBy: state.currentUser.uid
      });
    } catch (err) {
      alert(state.lang === 'si' ? 'Status update අසාර්ථකයි.' : 'Failed to update status.');
      console.error(err);
    }
  }

  function compressImageToDataUrl(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Invalid image file'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, (maxWidth || 900) / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality || 0.72);
          if (dataUrl.length > 550000) {
            reject(new Error('Image exceeds Spark Firestore safe size limit'));
            return;
          }
          resolve(dataUrl);
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function notifyViaProxy(endpoint, payload) {
    if (!endpoint) return { skipped: true };
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      throw new Error('Proxy request failed with status ' + res.status);
    }
    return res.json().catch(() => ({ ok: true }));
  }

  async function submitOrder(customerName, customerPhone, notes, attachmentFile) {
    if (!fb || !state.currentUser) {
      alert(state.lang === 'si' ? 'ඇණවුම් කිරීමට Sign In වන්න.' : 'Please sign in to place an order.');
      return;
    }
    if (!state.orderBag.length) {
      alert(state.lang === 'si' ? 'Order bag එක හිස්ය.' : 'Your order bag is empty.');
      return;
    }

    let attachmentPreview = null;
    if (attachmentFile) {
      try {
        attachmentPreview = await compressImageToDataUrl(attachmentFile, 900, 0.72);
      } catch (err) {
        alert(
          state.lang === 'si'
            ? 'Photo එක විශාල වැඩියි (Spark plan limit). කුඩා JPEG එකක් තෝරන්න.'
            : 'Image is too large for Spark Firestore limit. Choose a smaller JPEG.'
        );
        return;
      }
    }

    const totalLkr = state.orderBag.reduce(
      (sum, item) => sum + (Number(item.priceLkr) || 0) * (Number(item.qty) || 1),
      0
    );

    const orderDoc = {
      userId: state.currentUser.uid,
      customerEmail: state.currentUser.email || '',
      customerName: String(customerName || '').trim(),
      customerPhone: String(customerPhone || '').trim(),
      notes: String(notes || '').trim(),
      items: state.orderBag,
      totalLkr,
      status: 'Pending',
      hasAttachment: Boolean(attachmentPreview),
      attachmentDataUrl: attachmentPreview,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    const ref = await fb.db.collection('orders').add(orderDoc);

    if (cfg.googleSheetWebhookUrl) {
      notifyViaProxy(cfg.googleSheetWebhookUrl, {
        orderId: ref.id,
        totalLkr,
        customerName: orderDoc.customerName,
        customerPhone: orderDoc.customerPhone
      }).catch((e) => console.warn('Sheet webhook skipped/failed:', e.message));
    }

    if (cfg.whatsappProxyUrl) {
      notifyViaProxy(cfg.whatsappProxyUrl, {
        orderId: ref.id,
        to: cfg.whatsappNumber,
        totalLkr
      }).catch((e) => console.warn('WhatsApp proxy skipped/failed:', e.message));
    }

    state.orderBag = [];
    return ref.id;
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const statusBtn = e.target.closest('[data-order-status]');
      if (statusBtn) {
        updateOrderStatus(statusBtn.dataset.orderStatus, statusBtn.dataset.nextStatus);
      }
    });

    const langToggle = document.getElementById('langToggleBtn');
    if (langToggle) {
      langToggle.addEventListener('click', () => {
        state.lang = state.lang === 'en' ? 'si' : 'en';
        syncRoleUI();
        renderOrdersList();
      });
    }
  }

  if (fb && fb.auth) {
    fb.auth.onAuthStateChanged((user) => {
      state.currentUser = user || null;
      state.isOwner = evaluateOwnerRole(user);
      syncRoleUI();
      subscribeOrders();
    });
  } else {
    syncRoleUI();
  }

  bindEvents();

  window.DRIO_APP = {
    getState: () => ({
      lang: state.lang,
      isOwner: state.isOwner,
      signedIn: Boolean(state.currentUser),
      bagCount: state.orderBag.length
    }),
    addToBag: (item) => {
      if (!item || !item.id) return;
      state.orderBag.push({
        id: String(item.id),
        name: String(item.name || ''),
        qty: Math.max(1, Number(item.qty) || 1),
        priceLkr: Math.max(0, Number(item.priceLkr) || 0)
      });
    },
    submitOrder,
    updateOrderStatus
  };
})();
