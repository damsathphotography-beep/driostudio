(function () {
  'use strict';

  const LOCAL_ORDERS_KEY = 'drio_local_orders_v1';
  const PATCH_STATE = {
    frameOrderPhotoDataUrl: null,
    frameOrderPhotoName: '',
    rentalIdDataUrl: null
  };

  function readJsonSafe(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonSafe(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function compressImage(file, maxDim, quality) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file'));
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        if (!file.type || !file.type.startsWith('image/')) return resolve(rawUrl);
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, (maxDim || 1280) / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality || 0.82));
        };
        img.onerror = () => resolve(rawUrl);
        img.src = rawUrl;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function setFramePhotoPreview(dataUrl, fileName) {
    PATCH_STATE.frameOrderPhotoDataUrl = dataUrl || null;
    PATCH_STATE.frameOrderPhotoName = fileName || '';

    const badge = document.getElementById('frameUploadBadge');
    const status = document.getElementById('frameOrderPhotoStatus');
    const wrap = document.getElementById('frameOrderPhotoPreviewWrap');
    const img = document.getElementById('frameOrderPhotoPreview');

    if (dataUrl) {
      if (badge) badge.textContent = 'Photo attached ✅';
      if (status) status.textContent = fileName || 'Photo ready';
      if (img) img.src = dataUrl;
      wrap?.classList.remove('hidden');
    } else {
      if (badge) badge.textContent = 'No photo selected';
      if (status) status.textContent = 'Supports JPG, PNG, WEBP';
      if (img) img.src = '';
      wrap?.classList.add('hidden');
    }
  }

  function bindDropzoneOnce(zoneId, inputId, onFile) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    if (!zone || !input || zone.dataset.drioPatchBound === '1') return;
    zone.dataset.drioPatchBound = '1';

    zone.addEventListener('click', (e) => {
      if (e.target !== input) input.click();
    });
    input.addEventListener('change', () => {
      const f = input.files && input.files[0];
      if (f) onFile(f);
    });
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('dragover');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) onFile(f);
    });
  }

  function getGreenApiConfig() {
    const cfg = window.DRIO_CONFIG || {};
    const gCfg = cfg.greenApi || {};
    return {
      idInstance: localStorage.getItem('drio_green_id_v1') || gCfg.idInstance || '',
      apiTokenInstance: localStorage.getItem('drio_green_token_v1') || gCfg.apiTokenInstance || '',
      ownerWhatsapp: String(localStorage.getItem('drio_owner_wa_v1') || gCfg.ownerWhatsapp || '94775818552').replace(/[^0-9]/g, ''),
      relayUrl:
        localStorage.getItem('drio_wa_relay_v1') ||
        localStorage.getItem('drio_webhook_v1') ||
        cfg.whatsappRelayUrl ||
        cfg.googleSheetWebhookUrl ||
        ''
    };
  }

  async function sendWhatsappAutoMessage(orderRecord) {
    const g = getGreenApiConfig();
    const lines = [
      '🛒 *DRIO Studio — New Order*',
      'Order ID: *' + orderRecord.id + '*',
      'Customer: ' + (orderRecord.customerName || '-'),
      'Phone: ' + (orderRecord.customerPhone || '-'),
      'Type: ' + (orderRecord.fulfillment || 'Pickup'),
      'Total: *LKR ' + (Number(orderRecord.totalLkr) || 0).toLocaleString('en-LK') + '*',
      'Items: ' + (orderRecord.items || []).map((i) => i.name + ' x' + (i.qty || 1)).join(', '),
      orderRecord.hasFramePhoto ? 'Frame Photo: Attached ✅' : ''
    ].filter(Boolean);
    const message = lines.join('\n');

    if (g.relayUrl) {
      try {
        await fetch(g.relayUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            event: 'NEW_ORDER_WHATSAPP',
            action: 'notify_order',
            channel: 'whatsapp_green_api',
            order: orderRecord,
            message
          })
        });
      } catch (_) {}
    }

    if (g.idInstance && g.apiTokenInstance && g.ownerWhatsapp) {
      try {
        await fetch(
          'https://api.green-api.com/waInstance' +
            encodeURIComponent(g.idInstance) +
            '/sendMessage/' +
            encodeURIComponent(g.apiTokenInstance),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chatId: g.ownerWhatsapp + '@c.us',
              message
            })
          }
        );
      } catch (_) {}
    }
  }

  function getDbIfReady() {
    try {
      if (window.firebase && firebase.apps && firebase.apps.length && typeof firebase.firestore === 'function') {
        return firebase.firestore();
      }
    } catch (_) {}
    return null;
  }

  function getAuthUserIfReady() {
    try {
      if (window.firebase && firebase.apps && firebase.apps.length && typeof firebase.auth === 'function') {
        return firebase.auth().currentUser || null;
      }
    } catch (_) {}
    return null;
  }

  function bindUploaders() {
    bindDropzoneOnce('frameOrderPhotoDropzone', 'frameOrderPhotoFile', async (file) => {
      try {
        const dataUrl = await compressImage(file, 1280, 0.82);
        setFramePhotoPreview(dataUrl, file.name);
      } catch (_) {
        alert('Frame photo upload කරන්න බැරි වුණා.');
      }
    });

    const clearBtn = document.getElementById('clearFrameOrderPhotoBtn');
    if (clearBtn && clearBtn.dataset.drioPatchBound !== '1') {
      clearBtn.dataset.drioPatchBound = '1';
      clearBtn.addEventListener('click', () => {
        setFramePhotoPreview(null, '');
        const input = document.getElementById('frameOrderPhotoFile');
        if (input) input.value = '';
      });
    }

    bindDropzoneOnce('custIdDropzone', 'custIdPhotoFile', async (file) => {
      try {
        PATCH_STATE.rentalIdDataUrl = await compressImage(file, 1024, 0.8);
        document.getElementById('custIdPhotoPreviewWrap')?.classList.remove('hidden');
        const img = document.getElementById('custIdPhotoPreview');
        if (img) img.src = PATCH_STATE.rentalIdDataUrl;
      } catch (_) {}
    });
  }

  function bindCheckoutFallback() {
    const form = document.getElementById('checkoutForm');
    if (!form || form.dataset.drioPatchBound === '1') return;
    form.dataset.drioPatchBound = '1';

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();

      const bag = readJsonSafe('drio_bag_v1', []);
      if (!Array.isArray(bag) || !bag.length) {
        alert('Order එකේ items නැහැ.');
        return;
      }

      const customerName = (document.getElementById('custName')?.value || '').trim();
      const customerPhone = (document.getElementById('custPhone')?.value || '').trim();
      const customerEmail = (document.getElementById('custEmail')?.value || '').trim();
      const fulfillment = (document.getElementById('custFulfillment')?.value || 'Studio Pickup').trim();
      const address = (document.getElementById('custAddress')?.value || '').trim();
      const postalCode = (document.getElementById('custPostalCode')?.value || '').trim();
      const nic = (document.getElementById('custNic')?.value || '').trim();
      const notes = (document.getElementById('custNotes')?.value || '').trim();
      const hasRental = bag.some((i) => i.type === 'rent');

      if (hasRental && !nic) {
        alert('Rental gear සඳහා NIC / ID number එක අනිවාර්යයි.');
        return;
      }

      const totalLkr = bag.reduce((sum, i) => sum + (Number(i.priceLkr) || 0) * (Number(i.qty) || 1), 0);
      const orderId = 'DRIO-' + Date.now().toString().slice(-6);
      const user = getAuthUserIfReady();

      const orderRecord = {
        id: orderId,
        customerUid: (user && user.uid) || 'guest',
        customerName,
        customerPhone,
        customerEmail: customerEmail || (user && user.email) || '',
        fulfillment,
        address,
        postalCode,
        nic,
        notes,
        hasRental,
        items: bag.map((i) => ({ id: i.id, name: i.name, type: i.type, qty: i.qty, priceLkr: i.priceLkr })),
        totalLkr,
        status: 'Pending',
        hasFramePhoto: Boolean(PATCH_STATE.frameOrderPhotoDataUrl),
        framePhotoName: PATCH_STATE.frameOrderPhotoName || '',
        createdAtIso: new Date().toISOString()
      };

      const submitBtn = document.getElementById('submitOrderBtn');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Placing Order...';
      }

      try {
        const db = getDbIfReady();
        if (db) {
          const payload = {
            ...orderRecord,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          };
          if (PATCH_STATE.frameOrderPhotoDataUrl && PATCH_STATE.frameOrderPhotoDataUrl.length < 700000) {
            payload.framePhotoDataUrl = PATCH_STATE.frameOrderPhotoDataUrl;
          }
          if (PATCH_STATE.rentalIdDataUrl && PATCH_STATE.rentalIdDataUrl.length < 400000) {
            payload.rentalIdDataUrl = PATCH_STATE.rentalIdDataUrl;
          }
          await db.collection('orders').doc(orderId).set(payload);
        }

        const localOrders = readJsonSafe(LOCAL_ORDERS_KEY, []);
        localOrders.unshift(orderRecord);
        writeJsonSafe(LOCAL_ORDERS_KEY, localOrders);

        await sendWhatsappAutoMessage(orderRecord);

        writeJsonSafe('drio_bag_v1', []);
        const badge = document.getElementById('bagCountBadge');
        if (badge) badge.textContent = '0';
        setFramePhotoPreview(null, '');
        PATCH_STATE.rentalIdDataUrl = null;
        form.reset();
        document.getElementById('bagBackdrop')?.classList.add('hidden');
        document.getElementById('bagDrawer')?.classList.remove('open');
        alert('Order #' + orderId + ' සාර්ථකව place වුණා!');
      } catch (err) {
        alert('Order place කරද්දී error එකක් ආවා: ' + (err && err.message ? err.message : err));
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Place Order';
        }
      }
    });
  }

  function bindOwnerOrderStatusSync() {
    if (document.body.dataset.drioPatchOrdersBound === '1') return;
    document.body.dataset.drioPatchOrdersBound = '1';

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-order-status]');
      if (!btn) return;
      const oid = btn.dataset.orderStatus;
      const nextStatus = btn.dataset.nextStatus;
      if (!oid || !nextStatus) return;

      const localOrders = readJsonSafe(LOCAL_ORDERS_KEY, []);
      const updated = localOrders.map((o) => (o && o.id === oid ? { ...o, status: nextStatus } : o));
      writeJsonSafe(LOCAL_ORDERS_KEY, updated);

      const db = getDbIfReady();
      const user = getAuthUserIfReady();
      const ownerEmail = String((window.DRIO_CONFIG && window.DRIO_CONFIG.ownerEmail) || 'damsathphotography@gmail.com').toLowerCase();
      if (db && user && String(user.email || '').toLowerCase() === ownerEmail) {
        db.collection('orders')
          .doc(oid)
          .set({ status: nextStatus, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true })
          .catch(() => {});
      }
    });
  }

  function initPatch() {
    bindUploaders();
    bindCheckoutFallback();
    bindOwnerOrderStatusSync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPatch);
  } else {
    initPatch();
  }
})();
