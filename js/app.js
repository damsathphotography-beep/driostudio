/**
 * DRIO Studio — Full Interactive + Hardened Client Application (js/app.js)
 * Connects all pages, modals, drawers, builders, comments, Daraz order tabs,
 * Owner Control Panel, and Firebase Auth/Firestore security checks.
 */
(function () {
  'use strict';

  const cfg = window.DRIO_CONFIG || {};
  const OWNER_EMAIL = (cfg.ownerEmail || 'damsathphotography@gmail.com').toLowerCase().trim();
  const STORAGE_KEYS = {
    theme: 'drio_theme_v1',
    lang: 'drio_lang_v1',
    bag: 'drio_bag_v1',
    webhook: 'drio_webhook_v1',
    customGallery: 'drio_custom_gallery_v1',
    customGear: 'drio_custom_gear_v1',
    customFrames: 'drio_custom_frames_v1',
    tyConfig: 'drio_ty_config_v1',
    comments: 'drio_comments_v1'
  };

  const state = {
    page: 'home',
    lang: localStorage.getItem(STORAGE_KEYS.lang) || 'en',
    theme: localStorage.getItem(STORAGE_KEYS.theme) || 'light',
    portfolioCategory: 'All',
    buyCategory: 'all',
    buySearch: '',
    rentCategory: 'all',
    rentSearch: '',
    rentDays: 1,
    rentStart: '',
    rentEnd: '',
    printsTab: 'both',
    selectedTySizeId: (window.DRIO_THANKYOU_CONFIG && window.DRIO_THANKYOU_CONFIG.sizes && window.DRIO_THANKYOU_CONFIG.sizes[0] && window.DRIO_THANKYOU_CONFIG.sizes[0].id) || '5x7',
    bag: [],
    currentUser: null,
    isOwner: false,
    profileData: null,
    orders: [],
    customers: [],
    comments: [],
    darazTab: 'all',
    adminTab: 'customers',
    activeChatOrderId: null,
    chatUnsubscribe: null,
    ordersUnsubscribe: null,
    customersUnsubscribe: null,
    framePhotoDataUrl: null,
    idPhotoDataUrl: null,
    commentMediaDataUrl: null,
    commentMediaType: null,
    newPhotoDataUrl: null,
    newGearDataUrl: null,
    newFrameDataUrl: null,
    chatAttachmentDataUrl: null,
    chatAttachmentName: '',
    waOtpPhone: '',
    waOtpExpiresAt: 0,
    waOtpVerified: false,
    waOtpChallengeId: '',
    waOtpAttempts: 0,
    selectedShootPackage: '',
    cloudGallery: [],
    cloudGear: [],
    cloudFrames: [],
    catalogUnsubscribes: []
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
    return 'LKR ' + (Number(amount) || 0).toLocaleString('en-LK');
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function initFirebase() {
    if (!window.firebase || !cfg.firebaseConfig || !cfg.firebaseConfig.apiKey) return null;
    if (!firebase.apps.length) firebase.initializeApp(cfg.firebaseConfig);
    return { auth: firebase.auth(), db: firebase.firestore() };
  }

  const fb = initFirebase();

  function evaluateOwnerRole(user) {
    return Boolean(user && user.email && user.email.toLowerCase().trim() === OWNER_EMAIL);
  }

  function getTyConfig() {
    const base = window.DRIO_THANKYOU_CONFIG || { creationFee: 600, sizes: [] };
    return loadJson(STORAGE_KEYS.tyConfig, base);
  }

  function getOverrides(key) {
    return loadJson(key, {});
  }

  function mergeItemsWithOverrides(baseList, customList, removedKey, overrideKey) {
    const removed = new Set(loadJson(removedKey, []));
    const overrides = getOverrides(overrideKey);
    const map = new Map();
    (Array.isArray(customList) ? customList : []).forEach((it) => {
      if (it && it.id && !removed.has(it.id)) {
        map.set(it.id, { ...it, ...(overrides[it.id] || {}) });
      }
    });
    (Array.isArray(baseList) ? baseList : []).forEach((it) => {
      if (it && it.id && !removed.has(it.id) && !map.has(it.id)) {
        map.set(it.id, { ...it, ...(overrides[it.id] || {}) });
      }
    });
    return Array.from(map.values());
  }

  function saveItemEdit(storageCustomKey, overrideKey, id, patch) {
    const custom = loadJson(storageCustomKey, []);
    const idx = custom.findIndex((x) => x.id === id);
    if (idx >= 0) {
      custom[idx] = { ...custom[idx], ...patch };
      saveJson(storageCustomKey, custom);
    } else {
      const overrides = getOverrides(overrideKey);
      overrides[id] = { ...(overrides[id] || {}), ...patch };
      saveJson(overrideKey, overrides);
    }
  }

  function mergeCloudAndBase(cloudList, baseList, localCustomKey, removedKey, overrideKey) {
    const removed = new Set(loadJson(removedKey, []));
    const overrides = getOverrides(overrideKey);
    const map = new Map();

    if (Array.isArray(cloudList) && cloudList.length) {
      cloudList.forEach((it) => {
        if (it && it.id && !it.deleted && !removed.has(it.id)) {
          map.set(it.id, { ...it, ...(overrides[it.id] || {}) });
        }
      });
    } else {
      const custom = loadJson(localCustomKey, []);
      (Array.isArray(custom) ? custom : []).forEach((it) => {
        if (it && it.id && !removed.has(it.id)) {
          map.set(it.id, { ...it, ...(overrides[it.id] || {}) });
        }
      });
    }

    (Array.isArray(baseList) ? baseList : []).forEach((it) => {
      if (it && it.id && !removed.has(it.id) && !map.has(it.id)) {
        map.set(it.id, { ...it, ...(overrides[it.id] || {}) });
      }
    });
    return Array.from(map.values());
  }

  function getGalleryItems() {
    return mergeCloudAndBase(
      state.cloudGallery,
      window.DRIO_PORTFOLIO,
      STORAGE_KEYS.customGallery,
      'drio_removed_gallery_v1',
      'drio_override_gallery_v1'
    );
  }

  function getGearItems() {
    return mergeCloudAndBase(
      state.cloudGear,
      window.DRIO_PRODUCTS,
      STORAGE_KEYS.customGear,
      'drio_removed_gear_v1',
      'drio_override_gear_v1'
    );
  }

  function getFrameItems() {
    return mergeCloudAndBase(
      state.cloudFrames,
      window.DRIO_FRAMES,
      STORAGE_KEYS.customFrames,
      'drio_removed_frames_v1',
      'drio_override_frames_v1'
    );
  }

  async function upsertCatalogItem(collectionName, localCustomKey, item) {
    const list = loadJson(localCustomKey, []);
    const idx = list.findIndex((x) => x.id === item.id);
    if (idx >= 0) list[idx] = { ...list[idx], ...item };
    else list.unshift(item);
    saveJson(localCustomKey, list);

    if (fb && state.currentUser && state.isOwner) {
      await fb.db.collection(collectionName).doc(item.id).set(
        {
          ...item,
          deleted: false,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
  }

  async function removeCatalogItem(collectionName, localCustomKey, removedKey, id) {
    const custom = loadJson(localCustomKey, []).filter((x) => x.id !== id);
    saveJson(localCustomKey, custom);
    const rem = loadJson(removedKey, []);
    if (!rem.includes(id)) rem.push(id);
    saveJson(removedKey, rem);

    if (fb && state.currentUser && state.isOwner) {
      await fb.db.collection(collectionName).doc(id).set(
        {
          id,
          deleted: true,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
  }

  function subscribeLiveCatalog() {
    if (Array.isArray(state.catalogUnsubscribes)) {
      state.catalogUnsubscribes.forEach((u) => {
        if (typeof u === 'function') u();
      });
    }
    state.catalogUnsubscribes = [];
    if (!fb || !fb.db) return;

    const bindCol = (colName, stateKey, onRender) => {
      const unsub = fb.db.collection(colName).onSnapshot(
        (snap) => {
          state[stateKey] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          onRender();
          if (state.isOwner) renderAdminLists();
        },
        () => {}
      );
      state.catalogUnsubscribes.push(unsub);
    };

    bindCol('catalogFrames', 'cloudFrames', renderFramesGrid);
    bindCol('catalogGear', 'cloudGear', () => {
      renderBuyGrid();
      renderRentGrid();
    });
    bindCol('catalogGallery', 'cloudGallery', renderPortfolio);
  }

  function getWebhookUrl() {
    return localStorage.getItem(STORAGE_KEYS.webhook) || cfg.googleSheetWebhookUrl || '';
  }

  function fillCheckoutFromProfile(force = false) {
    if (!state.profileData) return;
    const map = [
      ['custName', state.profileData.fullName],
      ['custPhone', state.profileData.phone],
      ['custEmail', state.profileData.email || (state.currentUser && state.currentUser.email) || ''],
      ['custAddress', state.profileData.address],
      ['custPostalCode', state.profileData.postalCode]
    ];
    map.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (force || !el.dataset.userEdited) {
        el.value = val || '';
      }
    });
  }

  function buildOrderSummaryText(orderId, orderDoc) {
    const shortId = String(orderId || '').slice(0, 8);
    const lines = [
      'DRIO Studio - New Order #' + shortId,
      'Customer: ' + (orderDoc.customerName || 'N/A'),
      'Phone: ' + (orderDoc.customerPhone || 'N/A'),
      'Email: ' + (orderDoc.customerEmail || 'N/A'),
      'Fulfillment: ' + (orderDoc.fulfillment || 'Pickup')
    ];
    if (orderDoc.address) lines.push('Address: ' + orderDoc.address + (orderDoc.postalCode ? ' (' + orderDoc.postalCode + ')' : ''));
    if (orderDoc.nic) lines.push('NIC: ' + orderDoc.nic);
    const items = Array.isArray(orderDoc.items) ? orderDoc.items : [];
    if (items.length) {
      lines.push('Items: ' + items.map((i) => (i.name || 'Item') + ' x' + (i.qty || 1)).join(', '));
    }
    lines.push('Total: ' + formatLkr(orderDoc.totalLkr));
    if (orderDoc.framePhotoDataUrl) lines.push('Customer Photo: Attached');
    if (orderDoc.notes) lines.push('Notes: ' + orderDoc.notes);
    return lines.join('\n');
  }

  function getWhatsappRelayUrl() {
    return localStorage.getItem('drio_wa_relay_v1') || cfg.whatsappRelayUrl || '';
  }

  function normalizeLkPhone(raw) {
    const digits = String(raw || '').replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.startsWith('94')) return digits;
    if (digits.startsWith('0')) return '94' + digits.slice(1);
    return '94' + digits;
  }

  function getOtpInputEl() {
    return (
      document.getElementById('signupOtpInput') ||
      document.getElementById('waOtpInput') ||
      document.getElementById('otpCodeInput') ||
      document.querySelector('#customerSignupForm input[name*="otp" i], #authModal input[placeholder*="OTP" i], #authModal input[placeholder*="code" i]')
    );
  }

  function getVerifyOtpBtnEl() {
    return (
      document.getElementById('verifyOtpBtn') ||
      document.getElementById('verifyWaOtpBtn') ||
      document.querySelector('#authModal button[data-verify-otp]')
    );
  }

  function ensureOtpUiBox() {
    const form = document.getElementById('customerSignupForm');
    if (!form) return null;
    const existingInput = getOtpInputEl();
    if (existingInput) {
      const parent = existingInput.parentElement || form;
      if (!document.getElementById('waOtpStatusMsg')) {
        const msg = document.createElement('small');
        msg.id = 'waOtpStatusMsg';
        msg.className = 'muted';
        msg.style.cssText = 'display:block;margin-top:6px;';
        parent.insertAdjacentElement('afterend', msg);
      }
      return parent;
    }
    let box = document.getElementById('drioWaOtpBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'drioWaOtpBox';
      box.style.cssText = 'margin:10px 0;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:rgba(148,163,184,0.1);';
      box.innerHTML = `
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input type="password" id="signupOtpInput" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="Enter 6-digit WhatsApp OTP" style="flex:1;min-width:160px;padding:8px 10px;border-radius:8px;" />
          <button type="button" id="verifyOtpBtn" class="btn btn-outline btn-sm">Verify OTP</button>
          <button type="button" id="resendWaOtpBtn" class="btn btn-outline btn-sm">Resend</button>
        </div>
        <small id="waOtpStatusMsg" class="muted" style="display:block;margin-top:6px;"></small>
      `;
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) form.insertBefore(box, submitBtn);
      else form.appendChild(box);
    }
    return box;
  }

  function setOtpStatus(msg, isError) {
    ensureOtpUiBox();
    const el = document.getElementById('waOtpStatusMsg');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isError ? '#ef4444' : '#22c55e';
  }

  async function sha256Hex(str) {
    const data = new TextEncoder().encode(String(str || ''));
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function getOtpVerifyEndpoint() {
    return (
      localStorage.getItem('drio_wa_otp_verify_url_v1') ||
      cfg.whatsappOtpVerifyUrl ||
      getWhatsappRelayUrl() ||
      ''
    );
  }

  async function sendWhatsappSignupOtp(phoneRaw) {
    const normalized = normalizeLkPhone(phoneRaw);
    if (!normalized || normalized.length < 11) {
      alert('Please enter a valid Sri Lanka phone/WhatsApp number.');
      return false;
    }

    const challengeId = 'otp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
    state.waOtpChallengeId = challengeId;
    state.waOtpPhone = normalized;
    state.waOtpExpiresAt = Date.now() + 5 * 60 * 1000;
    state.waOtpVerified = false;
    state.waOtpAttempts = 0;

    ensureOtpUiBox();
    const targetPhone = document.getElementById('otpTargetPhone');
    if (targetPhone) targetPhone.textContent = '+' + normalized;
    document.getElementById('smsStep1Box')?.classList.add('hidden');
    document.getElementById('customerSignupForm')?.classList.remove('hidden');

    const relayUrl = getWhatsappRelayUrl() || getWebhookUrl();
    if (!relayUrl) {
      setOtpStatus('WhatsApp relay is not configured yet. Please contact support.', true);
      return false;
    }

    const isAppsScript = /script\.google\.com/i.test(relayUrl);
    try {
      await fetch(relayUrl, {
        method: 'POST',
        mode: isAppsScript ? 'no-cors' : 'cors',
        headers: {
          'Content-Type': isAppsScript ? 'text/plain;charset=utf-8' : 'application/json'
        },
        body: JSON.stringify({
          event: 'SEND_SIGNUP_OTP',
          channel: 'whatsapp_otp',
          challengeId,
          phone: normalized,
          expiresInMinutes: 5
        }),
        keepalive: true
      });
      setOtpStatus('OTP sent to +' + normalized + ' via WhatsApp (expires in 5 min).', false);
      return true;
    } catch (_) {
      setOtpStatus('Could not reach WhatsApp relay. Please try again.', true);
      return false;
    }
  }

  async function verifyWhatsappSignupOtp() {
    const input = getOtpInputEl();
    const entered = (input ? input.value : '').trim();
    if (!state.waOtpChallengeId) {
      setOtpStatus('Please send an OTP first.', true);
      return false;
    }
    if (Date.now() > state.waOtpExpiresAt) {
      state.waOtpVerified = false;
      setOtpStatus('OTP expired. Click Resend to get a new code.', true);
      return false;
    }
    if (!/^[0-9]{6}$/.test(entered)) {
      setOtpStatus('Enter the 6-digit OTP sent to WhatsApp.', true);
      return false;
    }
    if (state.waOtpAttempts >= 5) {
      state.waOtpVerified = false;
      setOtpStatus('Too many attempts. Click Resend for a new code.', true);
      return false;
    }
    state.waOtpAttempts += 1;

    const verifyUrl = getOtpVerifyEndpoint();
    if (!verifyUrl) {
      setOtpStatus('OTP verification service is not configured.', true);
      return false;
    }

    try {
      const codeHash = await sha256Hex(state.waOtpChallengeId + ':' + state.waOtpPhone + ':' + entered);
      const res = await fetch(verifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'VERIFY_SIGNUP_OTP',
          challengeId: state.waOtpChallengeId,
          phone: state.waOtpPhone,
          codeHash
        })
      });
      if (!res.ok) {
        state.waOtpVerified = false;
        setOtpStatus('Invalid or expired OTP code.', true);
        return false;
      }
      const data = await res.json().catch(() => ({}));
      if (data && data.verified === true) {
        state.waOtpVerified = true;
        setOtpStatus('WhatsApp OTP verified!', false);
        return true;
      }
      state.waOtpVerified = false;
      setOtpStatus('Invalid or expired OTP code.', true);
      return false;
    } catch (_) {
      state.waOtpVerified = false;
      setOtpStatus('Could not verify OTP. Check relay/verification endpoint.', true);
      return false;
    }
  }

  async function notifyOwnerViaWebhook(orderId, orderDoc) {
    const url = getWebhookUrl();
    const relayUrl = getWhatsappRelayUrl();
    const summaryText = buildOrderSummaryText(orderId, orderDoc);
    const payload = {
      event: 'NEW_ORDER',
      channel: 'whatsapp_silent',
      orderId,
      customerUid: orderDoc.customerUid || '',
      customerName: orderDoc.customerName || '',
      customerPhone: orderDoc.customerPhone || '',
      customerEmail: orderDoc.customerEmail || '',
      fulfillment: orderDoc.fulfillment || 'Pickup',
      address: orderDoc.address || '',
      postalCode: orderDoc.postalCode || '',
      nic: orderDoc.nic || '',
      hasRental: Boolean(orderDoc.hasRental),
      totalLkr: Number(orderDoc.totalLkr) || 0,
      items: orderDoc.items || [],
      hasFramePhoto: Boolean(orderDoc.framePhotoDataUrl),
      framePhotoDataUrl: orderDoc.framePhotoDataUrl || '',
      notes: orderDoc.notes || '',
      whatsappText: summaryText
    };

    const targets = [url, relayUrl].filter((u, idx, arr) => u && arr.indexOf(u) === idx);
    await Promise.all(
      targets.map(async (targetUrl) => {
        const isAppsScript = /script\.google\.com/i.test(targetUrl);
        try {
          await fetch(targetUrl, {
            method: 'POST',
            mode: isAppsScript ? 'no-cors' : 'cors',
            headers: {
              'Content-Type': isAppsScript ? 'text/plain;charset=utf-8' : 'application/json'
            },
            body: JSON.stringify(payload),
            keepalive: true
          });
        } catch (_) {}
      })
    );
  }

  // Navigation
  function navigateTo(pageName) {
    const validPages = ['home', 'shoots', 'buy', 'rent', 'prints', 'packages', 'profile', 'control-panel'];
    const target = validPages.includes(pageName) ? pageName : 'home';
    state.page = target;

    document.querySelectorAll('.page-view').forEach((sec) => {
      sec.classList.toggle('active', sec.dataset.page === target);
    });

    document.querySelectorAll('[data-nav-page]').forEach((link) => {
      link.classList.toggle('active', link.dataset.navPage === target);
    });

    const mobileNav = document.getElementById('mobileNav');
    if (mobileNav) mobileNav.classList.remove('open');

    if (window.location.hash !== '#' + target) {
      history.replaceState(null, '', '#' + target);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (target === 'profile') renderProfilePage();
    if (target === 'control-panel') syncAdminPanel();
  }

  // Theme & Language
  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem(STORAGE_KEYS.theme, state.theme);
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeChoice === state.theme);
    });
  }

  function applyLanguage(lang) {
    state.lang = lang === 'si' ? 'si' : 'en';
    localStorage.setItem(STORAGE_KEYS.lang, state.lang);
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === state.lang);
    });
    const dict = (window.DRIO_TRANSLATIONS && window.DRIO_TRANSLATIONS[state.lang]) || {};
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      if (dict[key]) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.dataset.i18nPlaceholder;
      if (dict[key]) el.setAttribute('placeholder', dict[key]);
    });
  }

  // Modals & Bag Drawer
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function openBagDrawer() {
    renderBagDrawer();
    fillCheckoutFromProfile(false);
    const backdrop = document.getElementById('bagBackdrop');
    const drawer = document.getElementById('bagDrawer');
    if (backdrop) backdrop.classList.remove('hidden');
    if (drawer) {
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
    }
  }

  function closeBagDrawer() {
    const backdrop = document.getElementById('bagBackdrop');
    const drawer = document.getElementById('bagDrawer');
    if (backdrop) backdrop.classList.add('hidden');
    if (drawer) {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
    }
  }

  // Bag Management
  function saveBag() {
    saveJson(STORAGE_KEYS.bag, state.bag);
    updateBagBadges();
  }

  function addItemToBag(item) {
    const existing = state.bag.find((x) => x.key === item.key);
    if (existing) {
      existing.qty += item.qty || 1;
    } else {
      state.bag.push({ ...item, qty: item.qty || 1 });
    }
    saveBag();
    renderBagDrawer();
  }

  function updateBagBadges() {
    const count = state.bag.reduce((s, x) => s + (Number(x.qty) || 1), 0);
    const badge = document.getElementById('bagCountBadge');
    if (badge) badge.textContent = String(count);
    const pill = document.getElementById('floatingBagPill');
    const summary = document.getElementById('floatingBagSummary');
    if (pill && summary) {
      pill.classList.toggle('hidden', count === 0);
      summary.textContent = count + (count === 1 ? ' item' : ' items');
    }
  }

  function renderBagDrawer() {
    const emptyEl = document.getElementById('bagEmptyState');
    const itemsContainer = document.getElementById('bagItemsContainer');
    const buyGroup = document.getElementById('bagBuyGroup');
    const rentGroup = document.getElementById('bagRentGroup');
    const buyList = document.getElementById('bagBuyList');
    const rentList = document.getElementById('bagRentList');
    const rentalIdSection = document.getElementById('rentalIdSection');

    if (!state.bag.length) {
      if (emptyEl) emptyEl.classList.remove('hidden');
      if (itemsContainer) itemsContainer.classList.add('hidden');
      return;
    }
    if (emptyEl) emptyEl.classList.add('hidden');
    if (itemsContainer) itemsContainer.classList.remove('hidden');

    const buyItems = state.bag.filter((i) => i.type !== 'rent');
    const rentItems = state.bag.filter((i) => i.type === 'rent');

    const buySubtotal = buyItems.reduce((s, i) => s + (Number(i.priceLkr) || 0) * (Number(i.qty) || 1), 0);
    const rentSubtotal = rentItems.reduce(
      (s, i) => s + (Number(i.priceLkr) || 0) * (Number(i.qty) || 1) * Math.max(1, state.rentDays),
      0
    );

    if (buyGroup && buyList) {
      buyGroup.classList.toggle('hidden', buyItems.length === 0);
      document.getElementById('bagBuySubtotal').textContent = formatLkr(buySubtotal);
      buyList.innerHTML = buyItems
        .map(
          (i) => `<div class="bag-item-row">
            <div><strong>${escapeHtml(i.name)}</strong><br/><small>${formatLkr(i.priceLkr)} × ${i.qty}</small></div>
            <button type="button" class="remove-item-btn" data-remove-bag="${escapeHtml(i.key)}">✕</button>
          </div>`
        )
        .join('');
    }

    if (rentGroup && rentList) {
      rentGroup.classList.toggle('hidden', rentItems.length === 0);
      document.getElementById('bagRentDaysLabel').textContent = state.rentDays + (state.rentDays === 1 ? ' Day' : ' Days');
      document.getElementById('bagRentSubtotal').textContent = formatLkr(rentSubtotal);
      rentList.innerHTML = rentItems
        .map(
          (i) => `<div class="bag-item-row">
            <div><strong>${escapeHtml(i.name)}</strong><br/><small>${formatLkr(i.priceLkr)}/day × ${state.rentDays}d × ${i.qty}</small></div>
            <button type="button" class="remove-item-btn" data-remove-bag="${escapeHtml(i.key)}">✕</button>
          </div>`
        )
        .join('');
    }

    if (rentalIdSection) rentalIdSection.classList.toggle('hidden', rentItems.length === 0);
    const grandTotalEl = document.getElementById('bagGrandTotal');
    if (grandTotalEl) grandTotalEl.textContent = formatLkr(buySubtotal + rentSubtotal);

    fillCheckoutFromProfile(false);
  }

  // Renderers
  function renderPortfolio() {
    const grid = document.getElementById('portfolioGrid');
    if (!grid) return;
    const items = getGalleryItems().filter(
      (it) => state.portfolioCategory === 'All' || it.category === state.portfolioCategory
    );
    grid.innerHTML = items
      .map(
        (it) => `<article class="portfolio-card" data-open-shot="${escapeHtml(it.id)}">
          <div class="portfolio-media"><img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.title)}" loading="lazy" /></div>
          <div class="portfolio-body">
            <span class="tag">${escapeHtml(it.category || 'Shoot')}</span>
            <h3>${escapeHtml(it.title)}</h3>
            <p class="muted">${escapeHtml(it.location || '')} • ${escapeHtml(it.camera || '')}</p>
          </div>
        </article>`
      )
      .join('');
  }

  function renderBuyGrid() {
    const grid = document.getElementById('buyGrid');
    if (!grid) return;
    const q = state.buySearch.toLowerCase().trim();
    const items = getGearItems().filter((p) => {
      if (!p.canBuy && !(Number(p.buyPrice) > 0)) return false;
      if (state.buyCategory !== 'all' && p.category !== state.buyCategory) return false;
      if (!q) return true;
      return [p.name, p.brand, p.specs, p.categoryLabel].some((v) => String(v || '').toLowerCase().includes(q));
    });
    grid.innerHTML = items
      .map(
        (p) => `<article class="gear-card">
          <div class="gear-media"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" loading="lazy" />${p.badge ? `<span class="gear-badge">${escapeHtml(p.badge)}</span>` : ''}</div>
          <div class="gear-body">
            <small class="muted">${escapeHtml(p.brand || p.categoryLabel || '')}</small>
            <h3>${escapeHtml(p.name)}</h3>
            <p class="gear-specs">${escapeHtml(p.specs || '')}</p>
            <div class="gear-footer">
              <strong>${formatLkr(p.buyPrice)}</strong>
              <button type="button" class="btn btn-primary btn-sm" data-add-buy="${escapeHtml(p.id)}">+ Add to Order</button>
            </div>
          </div>
        </article>`
      )
      .join('');
  }

  function renderRentGrid() {
    const grid = document.getElementById('rentGrid');
    if (!grid) return;
    const q = state.rentSearch.toLowerCase().trim();
    const items = getGearItems().filter((p) => {
      if (!p.canRent && !(Number(p.rentPricePerDay) > 0)) return false;
      if (state.rentCategory !== 'all' && p.category !== state.rentCategory) return false;
      if (!q) return true;
      return [p.name, p.brand, p.specs, p.categoryLabel].some((v) => String(v || '').toLowerCase().includes(q));
    });
    grid.innerHTML = items
      .map((p) => {
        const est = (Number(p.rentPricePerDay) || 0) * Math.max(1, state.rentDays);
        return `<article class="gear-card">
          <div class="gear-media"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" loading="lazy" />${p.badge ? `<span class="gear-badge">${escapeHtml(p.badge)}</span>` : ''}</div>
          <div class="gear-body">
            <small class="muted">${escapeHtml(p.brand || p.categoryLabel || '')}</small>
            <h3>${escapeHtml(p.name)}</h3>
            <p class="gear-specs">${escapeHtml(p.specs || '')}</p>
            <div class="gear-footer">
              <div><strong>${formatLkr(p.rentPricePerDay)}/day</strong><br/><small class="muted">Est ${state.rentDays}d: ${formatLkr(est)}</small></div>
              <button type="button" class="btn btn-primary btn-sm" data-add-rent="${escapeHtml(p.id)}">Reserve Rent</button>
            </div>
          </div>
        </article>`;
      })
      .join('');
  }

  function renderThankYouBuilder() {
    const tyCfg = getTyConfig();
    const sizes = tyCfg.sizes && tyCfg.sizes.length ? tyCfg.sizes : [{ id: '5x7', label: '5 x 7 Inches', pricePerCard: 70 }];
    const selected = sizes.find((s) => s.id === state.selectedTySizeId) || sizes[0];
    state.selectedTySizeId = selected.id;

    const optsEl = document.getElementById('tySizeOptions');
    if (optsEl) {
      optsEl.innerHTML = sizes
        .map(
          (s) => `<button type="button" class="size-option-card ${s.id === selected.id ? 'active' : ''}" data-ty-size="${escapeHtml(s.id)}">
            <strong>${escapeHtml(s.label)}</strong>
            <span>Rs. ${Number(s.pricePerCard) || 0} / card</span>
          </button>`
        )
        .join('');
    }

    const qty = Math.max(1, parseInt(document.getElementById('tyCardQtyInput')?.value || '100', 10) || 1);
    const rate = Number(selected.pricePerCard) || 0;
    const fee = Number(tyCfg.creationFee) || 600;
    const cardsCost = qty * rate;
    const total = cardsCost + fee;

    const setText = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    setText('tySummarySize', `${selected.label} (Rs. ${rate}/card)`);
    setText('tySummaryQty', String(qty));
    setText('tySummaryRate', `Rs. ${rate}`);
    setText('tySummaryCardsCost', formatLkr(cardsCost));
    setText('tySummaryTotal', formatLkr(total));
  }

  function renderFramesGrid() {
    const grid = document.getElementById('framesGrid');
    if (!grid) return;
    grid.innerHTML = getFrameItems()
      .map(
        (f) => `<article class="gear-card">
          <div class="gear-media"><img src="${escapeHtml(f.image)}" alt="${escapeHtml(f.name)}" loading="lazy" />${f.badge ? `<span class="gear-badge">${escapeHtml(f.badge)}</span>` : ''}</div>
          <div class="gear-body">
            <small class="muted">${escapeHtml(f.size || '')}</small>
            <h3>${escapeHtml(f.name)}</h3>
            <p class="gear-specs">${escapeHtml(f.finish || '')}</p>
            <div class="gear-footer">
              <strong>${formatLkr(f.priceLkr)}</strong>
              <button type="button" class="btn btn-primary btn-sm" data-add-frame="${escapeHtml(f.id)}">+ Add Frame</button>
            </div>
          </div>
        </article>`
      )
      .join('');
  }

  function renderPackagesGrid() {
    const grid = document.getElementById('packagesGrid');
    if (!grid) return;
    const pkgs = Array.isArray(window.DRIO_PACKAGES) ? window.DRIO_PACKAGES : [];
    grid.innerHTML = pkgs
      .map(
        (pkg) => `<article class="package-card">
          <span class="tag">${escapeHtml(pkg.tag || 'Package')}</span>
          <h3>${escapeHtml(pkg.name)}</h3>
          <div class="package-price">${formatLkr(pkg.priceLkr)}</div>
          <ul class="package-features">${(pkg.features || []).map((ft) => `<li>✓ ${escapeHtml(ft)}</li>`).join('')}</ul>
          <button type="button" class="btn btn-primary btn-full" data-book-pkg="${escapeHtml(pkg.name)}">Book This Package</button>
        </article>`
      )
      .join('');
  }

  function renderComments() {
    const feed = document.getElementById('commentsFeed');
    if (!feed) return;
    const base = Array.isArray(window.DRIO_INITIAL_COMMENTS) ? window.DRIO_INITIAL_COMMENTS : [];
    const list = state.comments.length ? state.comments : [...loadJson(STORAGE_KEYS.comments, []), ...base];
    feed.innerHTML = list
      .map((c) => {
        const mediaHtml =
          c.mediaSrc && c.mediaType === 'video'
            ? `<video src="${escapeHtml(c.mediaSrc)}" controls class="comment-media"></video>`
            : c.mediaSrc
            ? `<img src="${escapeHtml(c.mediaSrc)}" alt="Review media" class="comment-media" />`
            : '';
        return `<article class="comment-card">
          <div class="comment-head"><strong>${escapeHtml(c.authorName || 'Client')}</strong><span>${'⭐'.repeat(Number(c.rating) || 5)}</span></div>
          <p>${escapeHtml(c.text || '')}</p>
          ${mediaHtml}
        </article>`;
      })
      .join('');
  }

  // Image Compression (Spark-safe)
  function compressImage(file, maxWidth, quality, maxChars) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) return reject(new Error('Invalid image'));
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, (maxWidth || 900) / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          const out = canvas.toDataURL('image/jpeg', quality || 0.72);
          if (maxChars && out.length > maxChars) return reject(new Error('Image too large'));
          resolve(out);
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // Auth & Role UI
  function syncAuthUI() {
    const label = document.getElementById('authHeaderLabel');
    const goOwnerBtn = document.getElementById('goToOwnerControlBtn');
    const ownerEmailLabel = document.getElementById('ownerLoggedEmailLabel');

    if (state.currentUser) {
      if (label) label.textContent = state.isOwner ? 'Owner' : (state.profileData && state.profileData.fullName) || 'Profile';
      if (goOwnerBtn) goOwnerBtn.classList.toggle('hidden', !state.isOwner);
      if (ownerEmailLabel) ownerEmailLabel.textContent = state.currentUser.email || OWNER_EMAIL;
      document.getElementById('authGuestView')?.classList.add('hidden');
      document.getElementById('authLoggedInView')?.classList.remove('hidden');
      document.getElementById('authProfileName').textContent = (state.profileData && state.profileData.fullName) || state.currentUser.email || 'Account';
      document.getElementById('authProfileIdentifier').textContent = state.currentUser.email || '';
      document.getElementById('authProfileMethod').textContent = state.isOwner ? 'OWNER' : 'EMAIL';
      document.getElementById('authProfileApprovalBadge').textContent = state.isOwner ? 'Verified Owner' : 'Customer';
      if (state.profileData) {
        document.getElementById('editProfileName').value = state.profileData.fullName || '';
        document.getElementById('editProfilePhone').value = state.profileData.phone || '';
        document.getElementById('editProfileEmail').value = state.profileData.email || state.currentUser.email || '';
        document.getElementById('editProfileAddress').value = state.profileData.address || '';
        document.getElementById('editProfilePostal').value = state.profileData.postalCode || '';
      }
    } else {
      if (label) label.textContent = 'Account';
      if (goOwnerBtn) goOwnerBtn.classList.add('hidden');
      document.getElementById('authGuestView')?.classList.remove('hidden');
      document.getElementById('authLoggedInView')?.classList.add('hidden');
    }

    syncAdminPanel();
    renderProfilePage();
  }

  function syncAdminPanel() {
    const gate = document.getElementById('adminPinGate');
    const panel = document.getElementById('adminPanelContent');
    const allowed = Boolean(state.currentUser && state.isOwner);
    if (gate) gate.classList.toggle('hidden', allowed);
    if (panel) panel.classList.toggle('hidden', !allowed);
    if (allowed) {
      renderAdminCustomers();
      renderAdminOrders();
      renderAdminLists();
      const whInput = document.getElementById('webhookUrlInput');
      if (whInput) whInput.value = getWebhookUrl();
    }
  }

  function clearSubscriptions() {
    [state.ordersUnsubscribe, state.customersUnsubscribe, state.chatUnsubscribe].forEach((unsub) => {
      if (typeof unsub === 'function') unsub();
    });
    state.ordersUnsubscribe = null;
    state.customersUnsubscribe = null;
    state.chatUnsubscribe = null;
    state.orders = [];
    state.customers = [];
  }

  function subscribeFirestoreData() {
    clearSubscriptions();
    if (!fb || !state.currentUser) {
      renderProfilePage();
      syncAdminPanel();
      return;
    }

    fb.db
      .collection('customers')
      .doc(state.currentUser.uid)
      .get()
      .then((doc) => {
        state.profileData = doc.exists ? doc.data() : { email: state.currentUser.email };
        fillCheckoutFromProfile(false);
        syncAuthUI();
      })
      .catch(() => {});

    const ordersRef = fb.db.collection('orders');
    const ordersQuery = state.isOwner
      ? ordersRef.orderBy('createdAt', 'desc').limit(100)
      : ordersRef.where('customerUid', '==', state.currentUser.uid).limit(50);

    state.ordersUnsubscribe = ordersQuery.onSnapshot(
      (snap) => {
        state.orders = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderProfilePage();
        renderAdminOrders();
      },
      () => {
        state.orders = [];
        renderProfilePage();
      }
    );

    if (state.isOwner) {
      state.customersUnsubscribe = fb.db
        .collection('customers')
        .limit(100)
        .onSnapshot(
          (snap) => {
            state.customers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            renderAdminCustomers();
          },
          () => {}
        );
    }
  }

  function normalizeOrderBucket(status) {
    const s = String(status || '').toLowerCase();
    if (s.includes('cancel')) return 'cancelled';
    if (s.includes('complet') || s.includes('deliver')) return 'completed';
    if (s.includes('dispatch') || s.includes('ship') || s.includes('receive')) return 'to-receive';
    if (s.includes('confirm') || s.includes('pack')) return 'to-ship';
    return 'to-pay';
  }

  function renderProfilePage() {
    const gate = document.getElementById('profilePageGuestGate');
    const content = document.getElementById('profilePageContent');
    const list = document.getElementById('profilePageOrdersList');
    const modalList = document.getElementById('customerOrdersList');

    if (!state.currentUser) {
      gate?.classList.remove('hidden');
      content?.classList.add('hidden');
      return;
    }
    gate?.classList.add('hidden');
    content?.classList.remove('hidden');

    const roleTag = state.isOwner ? 'Studio Owner' : 'Customer';
    const nameEl = document.getElementById('profilePageName');
    if (nameEl) {
      nameEl.innerHTML = `${escapeHtml((state.profileData && state.profileData.fullName) || state.currentUser.email)} <span class="tag" style="margin-left:8px;vertical-align:middle;">${roleTag}</span>`;
    }
    const metaEl = document.getElementById('profilePageMeta');
    if (metaEl) {
      const phonePart = (state.profileData && state.profileData.phone) ? ` • ${state.profileData.phone}` : '';
      metaEl.textContent = `${state.currentUser.email || ''}${phonePart}`;
    }
    const ownerShortcutWrap = document.getElementById('profileOwnerPanelShortcut');
    if (ownerShortcutWrap) {
      ownerShortcutWrap.classList.toggle('hidden', !state.isOwner);
    }
    if (state.profileData) {
      document.getElementById('ppEditName').value = state.profileData.fullName || '';
      document.getElementById('ppEditPhone').value = state.profileData.phone || '';
      document.getElementById('ppEditEmail').value = state.profileData.email || state.currentUser.email || '';
      document.getElementById('ppEditAddress').value = state.profileData.address || '';
      document.getElementById('ppEditPostal').value = state.profileData.postalCode || '';
    }

    const counts = { all: state.orders.length, 'to-pay': 0, 'to-ship': 0, 'to-receive': 0, completed: 0, cancelled: 0 };
    state.orders.forEach((o) => {
      counts[normalizeOrderBucket(o.status)]++;
    });
    const setC = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(v);
    };
    setC('darazCountAll', counts.all);
    setC('darazCountPay', counts['to-pay']);
    setC('darazCountShip', counts['to-ship']);
    setC('darazCountReceive', counts['to-receive']);
    setC('darazCountDone', counts.completed);
    setC('darazCountCancel', counts.cancelled);

    const filtered = state.orders.filter((o) => state.darazTab === 'all' || normalizeOrderBucket(o.status) === state.darazTab);
    const html = filtered.length
      ? filtered
          .map(
            (o) => {
              const itemsText = (o.items || []).map((i) => `${i.name} ×${i.qty || 1}`).join(', ');
              const trackingHtml = o.trackingNumber ? `<div class="muted"><small>Tracking: ${escapeHtml(o.trackingNumber)}</small></div>` : '';
              const photoHtml = o.framePhotoDataUrl
                ? `<div style="margin-top:8px;">
                     <img src="${escapeHtml(o.framePhotoDataUrl)}" alt="Customer frame photo" style="max-height:110px;border-radius:8px;display:block;margin-bottom:6px;" />
                     <a href="${escapeHtml(o.framePhotoDataUrl)}" download="drio-order-${escapeHtml(o.id.slice(0, 8))}.jpg" class="btn btn-outline btn-sm">Download Photo</a>
                   </div>`
                : '';
              const customerLine = state.isOwner
                ? `<div class="muted"><small>Customer: ${escapeHtml(o.customerName || o.customerEmail || 'Customer')} ${o.customerPhone ? '• ' + escapeHtml(o.customerPhone) : ''}</small></div>`
                : '';
              const ownerActions = state.isOwner
                ? `<button type="button" class="btn btn-outline btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Confirmed">Confirm</button>
                   <button type="button" class="btn btn-outline btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Dispatched">Dispatch</button>
                   <button type="button" class="btn btn-outline btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Delivered">Deliver</button>`
                : '';
              return `<div class="order-card">
                <div class="order-head"><strong>#${escapeHtml(o.id.slice(0, 8))}</strong><span class="status-pill">${escapeHtml(o.status || 'Placed')}</span></div>
                <div class="order-meta">${formatLkr(o.totalLkr)} • ${escapeHtml(o.fulfillment || 'Pickup')}</div>
                ${customerLine}
                ${itemsText ? `<div class="muted"><small>${escapeHtml(itemsText)}</small></div>` : ''}
                ${trackingHtml}
                ${photoHtml}
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
                  ${ownerActions}
                  <button type="button" class="btn btn-outline btn-sm" data-open-chat="${escapeHtml(o.id)}">Open Chat</button>
                </div>
              </div>`;
            }
          )
          .join('')
      : '<p class="muted">No orders in this tab.</p>';

    if (list) list.innerHTML = html;
    if (modalList) modalList.innerHTML = html;
  }

  function renderAdminCustomers() {
    const tbody = document.getElementById('adminCustomersTbody');
    const countEl = document.getElementById('adminCustomerCount');
    if (countEl) countEl.textContent = String(state.customers.length);
    if (!tbody) return;
    tbody.innerHTML = state.customers
      .map(
        (c) => `<tr>
          <td>${escapeHtml((c.createdAt && c.createdAt.toDate ? c.createdAt.toDate().toLocaleDateString() : '') || '')}</td>
          <td>EMAIL</td>
          <td><strong>${escapeHtml(c.fullName || c.email || c.id)}</strong><br/><small>${escapeHtml(c.address || '')}</small></td>
          <td>${escapeHtml(c.phone || '')}</td>
          <td>${escapeHtml(c.status || 'Active')}</td>
          <td><button type="button" class="btn btn-outline btn-sm" data-cust-status="${escapeHtml(c.id)}" data-val="Approved">Approve</button> <button type="button" class="btn btn-outline btn-sm" data-cust-status="${escapeHtml(c.id)}" data-val="Banned">Ban</button></td>
        </tr>`
      )
      .join('');
  }

  function renderAdminOrders() {
    const tbody = document.getElementById('adminOrdersTbody');
    const countEl = document.getElementById('adminOrderCount');
    if (countEl) countEl.textContent = String(state.orders.length);

    let buyTotal = 0;
    let rentTotal = 0;
    state.orders.forEach((o) => {
      const amt = Number(o.totalLkr) || 0;
      if (o.hasRental) rentTotal += amt;
      else buyTotal += amt;
    });
    document.getElementById('adminBuyIncome').textContent = formatLkr(buyTotal);
    document.getElementById('adminRentIncome').textContent = formatLkr(rentTotal);
    document.getElementById('adminShootIncome').textContent = formatLkr(0);
    document.getElementById('adminTotalIncome').textContent = formatLkr(buyTotal + rentTotal);

    if (!tbody) return;
    tbody.innerHTML = state.orders
      .map(
        (o) => `<tr>
          <td>${escapeHtml((o.createdAt && o.createdAt.toDate ? o.createdAt.toDate().toLocaleDateString() : '') || '')}</td>
          <td>${escapeHtml(o.id.slice(0, 8))}</td>
          <td>${o.hasRental ? 'Rental' : 'Order'}</td>
          <td><strong>${escapeHtml(o.customerName || '')}</strong><br/><small>${escapeHtml(o.customerPhone || '')}</small></td>
          <td>${(o.items || []).map((i) => escapeHtml(i.name + ' ×' + i.qty)).join(', ')}${o.framePhotoDataUrl ? `<div style="margin-top:6px;"><img src="${escapeHtml(o.framePhotoDataUrl)}" alt="Photo" style="max-height:54px;border-radius:6px;vertical-align:middle;margin-right:6px;" /><a href="${escapeHtml(o.framePhotoDataUrl)}" download="order-${escapeHtml(o.id.slice(0, 8))}.jpg" class="btn btn-outline btn-sm">Download Photo</a></div>` : ''}</td>
          <td>${formatLkr(o.totalLkr)}</td>
          <td>${escapeHtml(o.status || 'Pending')}</td>
          <td>
            <button type="button" class="btn btn-outline btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Confirmed">Confirm</button>
            <button type="button" class="btn btn-outline btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Dispatched">Dispatch</button>
            <button type="button" class="btn btn-outline btn-sm" data-open-chat="${escapeHtml(o.id)}">Chat</button>
          </td>
        </tr>`
      )
      .join('');
  }

  function getRemovedIds(key) {
    return loadJson(key, []);
  }

  function renderAdminLists() {
    const gList = document.getElementById('adminGalleryList');
    if (gList) {
      gList.innerHTML = getGalleryItems()
        .map((i) => `<div class="manage-row" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div><strong>${escapeHtml(i.title)}</strong> <small class="muted">(${escapeHtml(i.category || 'Shoot')})</small></div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" data-edit-gallery="${escapeHtml(i.id)}">Edit</button>
            <button type="button" class="btn btn-outline btn-sm" data-del-gallery="${escapeHtml(i.id)}">Remove</button>
          </div>
        </div>`).join('') || '<p class="muted">No gallery items.</p>';
    }

    const gearList = document.getElementById('adminGearList');
    if (gearList) {
      gearList.innerHTML = getGearItems()
        .map((i) => `<div class="manage-row" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div><strong>${escapeHtml(i.name)}</strong> <small class="muted">Buy: ${formatLkr(i.buyPrice)} | Rent: ${formatLkr(i.rentPricePerDay)}/d</small></div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" data-edit-gear="${escapeHtml(i.id)}">Edit</button>
            <button type="button" class="btn btn-outline btn-sm" data-del-gear="${escapeHtml(i.id)}">Remove</button>
          </div>
        </div>`).join('') || '<p class="muted">No gear items.</p>';
    }

    const fList = document.getElementById('adminFramesList');
    if (fList) {
      fList.innerHTML = getFrameItems()
        .map((i) => `<div class="manage-row" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div><strong>${escapeHtml(i.name)}</strong> <small class="muted">${escapeHtml(i.size || '')} • ${formatLkr(i.priceLkr)}</small></div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" data-edit-frame="${escapeHtml(i.id)}">Edit</button>
            <button type="button" class="btn btn-outline btn-sm" data-del-frame="${escapeHtml(i.id)}">Remove</button>
          </div>
        </div>`).join('') || '<p class="muted">No frames.</p>';
    }
  }

  // Order Chat (Real-time Firestore listener with error handling)
  function openOrderChat(orderId) {
    if (!fb || !state.currentUser) {
      alert('Please sign in first to chat.');
      openModal('authModal');
      return;
    }
    state.activeChatOrderId = orderId;
    const titleEl = document.getElementById('orderChatTitle');
    if (titleEl) titleEl.textContent = 'Order #' + orderId.slice(0, 8);
    if (typeof state.chatUnsubscribe === 'function') state.chatUnsubscribe();
    const box = document.getElementById('orderChatMessages');
    if (box) box.innerHTML = '<p class="muted" style="text-align:center;">Loading messages...</p>';
    openModal('orderChatModal');

    state.chatUnsubscribe = fb.db
      .collection('orderChats')
      .doc(orderId)
      .collection('messages')
      .orderBy('createdAt', 'asc')
      .limit(100)
      .onSnapshot(
        (snap) => {
          if (!box) return;
          if (snap.empty) {
            box.innerHTML = '<p class="muted" style="text-align:center;">No messages yet. Say hi to start chatting!</p>';
            return;
          }
          box.innerHTML = snap.docs
            .map((d) => {
              const m = d.data();
              const isMe = m.senderUid === state.currentUser.uid;
              const roleLabel = m.senderRole === 'owner' ? 'Studio Owner' : (m.senderEmail || 'Customer');
              const mediaSrc = m.imageDataUrl || m.attachmentDataUrl || '';
              const imgHtml = mediaSrc
                ? `<div style="margin-top:6px;">
                     <img src="${escapeHtml(mediaSrc)}" alt="Chat photo" style="max-width:220px;max-height:180px;border-radius:8px;display:inline-block;" />
                     <div style="margin-top:4px;"><a href="${escapeHtml(mediaSrc)}" download="${escapeHtml(m.imageName || ('drio-chat-' + d.id.slice(0, 8) + '.jpg'))}" class="btn btn-outline btn-sm">Download</a></div>
                   </div>`
                : '';
              return `<div class="chat-msg" style="margin-bottom:8px;padding:8px 12px;border-radius:10px;background:${isMe ? 'rgba(59,130,246,0.14)' : 'rgba(148,163,184,0.14)'};text-align:${isMe ? 'right' : 'left'};">
                <small style="opacity:0.75;display:block;"><strong>${escapeHtml(roleLabel)}</strong></small>
                ${m.text ? `<div>${escapeHtml(m.text)}</div>` : ''}
                ${imgHtml}
              </div>`;
            })
            .join('');
          box.scrollTop = box.scrollHeight;
        },
        (err) => {
          if (box) {
            box.innerHTML = `<p style="color:#ef4444;text-align:center;">Chat load failed: ${escapeHtml(err.message || err)}</p>`;
          }
        }
      );
  }

  // Event Binding
  function bindEvents() {
    document.addEventListener('click', (e) => {
      const navLink = e.target.closest('[data-nav-page]');
      if (navLink) {
        e.preventDefault();
        navigateTo(navLink.dataset.navPage);
        return;
      }

      const themeBtn = e.target.closest('[data-theme-choice]');
      if (themeBtn) return applyTheme(themeBtn.dataset.themeChoice);

      const langBtn = e.target.closest('[data-lang]');
      if (langBtn) return applyLanguage(langBtn.dataset.lang);

      const portFilter = e.target.closest('#portfolioFilters [data-category]');
      if (portFilter) {
        document.querySelectorAll('#portfolioFilters .pill-btn').forEach((b) => b.classList.remove('active'));
        portFilter.classList.add('active');
        state.portfolioCategory = portFilter.dataset.category;
        return renderPortfolio();
      }

      const buyCat = e.target.closest('#buyCategoryFilters [data-cat]');
      if (buyCat) {
        document.querySelectorAll('#buyCategoryFilters .chip-btn').forEach((b) => b.classList.remove('active'));
        buyCat.classList.add('active');
        state.buyCategory = buyCat.dataset.cat;
        return renderBuyGrid();
      }

      const rentCat = e.target.closest('#rentCategoryFilters [data-cat]');
      if (rentCat) {
        document.querySelectorAll('#rentCategoryFilters .chip-btn').forEach((b) => b.classList.remove('active'));
        rentCat.classList.add('active');
        state.rentCategory = rentCat.dataset.cat;
        return renderRentGrid();
      }

      const rentDaysBtn = e.target.closest('[data-rent-days]');
      if (rentDaysBtn) {
        document.querySelectorAll('#rentQuickDurations .chip-btn').forEach((b) => b.classList.remove('active'));
        rentDaysBtn.classList.add('active');
        state.rentDays = Math.max(1, parseInt(rentDaysBtn.dataset.rentDays, 10) || 1);
        document.getElementById('globalRentDaysPill').textContent = state.rentDays + (state.rentDays === 1 ? ' Day' : ' Days');
        renderRentGrid();
        renderBagDrawer();
        return;
      }

      const printsTab = e.target.closest('[data-prints-tab]');
      if (printsTab) {
        document.querySelectorAll('#printsTabSwitch .pill-btn').forEach((b) => b.classList.remove('active'));
        printsTab.classList.add('active');
        state.printsTab = printsTab.dataset.printsTab;
        document.getElementById('thankYouBuilderBlock')?.classList.toggle('hidden', state.printsTab === 'frames');
        document.getElementById('photoFramesBlock')?.classList.toggle('hidden', state.printsTab === 'thankyou');
        return;
      }

      const tySize = e.target.closest('[data-ty-size]');
      if (tySize) {
        state.selectedTySizeId = tySize.dataset.tySize;
        return renderThankYouBuilder();
      }

      const shotCard = e.target.closest('[data-open-shot]');
      if (shotCard) {
        const shot = getGalleryItems().find((s) => s.id === shotCard.dataset.openShot);
        if (shot) {
          document.getElementById('lightboxImg').src = shot.image;
          document.getElementById('lightboxCategory').textContent = shot.category || '';
          document.getElementById('lightboxTitle').textContent = shot.title || '';
          document.getElementById('lightboxMeta').textContent = `${shot.location || ''} • ${shot.camera || ''}`;
          document.getElementById('lightboxDesc').textContent = shot.description || '';
          state.selectedShootPackage = shot.title || 'Photoshoot';
          openModal('lightboxModal');
        }
        return;
      }

      const addBuy = e.target.closest('[data-add-buy]');
      if (addBuy) {
        const p = getGearItems().find((x) => x.id === addBuy.dataset.addBuy);
        if (p) {
          addItemToBag({ key: 'buy-' + p.id, id: p.id, name: p.name, type: 'buy', priceLkr: Number(p.buyPrice) || 0 });
          openBagDrawer();
        }
        return;
      }

      const addRent = e.target.closest('[data-add-rent]');
      if (addRent) {
        const p = getGearItems().find((x) => x.id === addRent.dataset.addRent);
        if (p) {
          addItemToBag({ key: 'rent-' + p.id, id: p.id, name: p.name, type: 'rent', priceLkr: Number(p.rentPricePerDay) || 0 });
          openBagDrawer();
        }
        return;
      }

      const addFrame = e.target.closest('[data-add-frame]');
      if (addFrame) {
        const f = getFrameItems().find((x) => x.id === addFrame.dataset.addFrame);
        if (f) {
          addItemToBag({ key: 'frame-' + f.id, id: f.id, name: f.name, type: 'buy', priceLkr: Number(f.priceLkr) || 0 });
          openBagDrawer();
        }
        return;
      }

      const bookPkg = e.target.closest('[data-book-pkg]');
      if (bookPkg) {
        state.selectedShootPackage = bookPkg.dataset.bookPkg;
        document.getElementById('shootPackageInput').value = state.selectedShootPackage;
        openModal('shootModal');
        return;
      }

      const removeBag = e.target.closest('[data-remove-bag]');
      if (removeBag) {
        state.bag = state.bag.filter((i) => i.key !== removeBag.dataset.removeBag);
        saveBag();
        renderBagDrawer();
        return;
      }

      const orderStatusBtn = e.target.closest('[data-order-status]');
      if (orderStatusBtn && fb && state.isOwner) {
        fb.db.collection('orders').doc(orderStatusBtn.dataset.orderStatus).update({
          status: orderStatusBtn.dataset.nextStatus,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        return;
      }

      const custStatusBtn = e.target.closest('[data-cust-status]');
      if (custStatusBtn && fb && state.isOwner) {
        fb.db.collection('customers').doc(custStatusBtn.dataset.custStatus).set({ status: custStatusBtn.dataset.val }, { merge: true });
        return;
      }

      // Edit Gallery / Gear / Frame
      const editGallery = e.target.closest('[data-edit-gallery]');
      if (editGallery) {
        const item = getGalleryItems().find((x) => x.id === editGallery.dataset.editGallery);
        if (!item) return;
        const title = prompt('Title:', item.title || '');
        if (title === null) return;
        const category = prompt('Category:', item.category || 'Weddings');
        if (category === null) return;
        const patchG = { title: title.trim(), category: category.trim() };
        saveItemEdit(STORAGE_KEYS.customGallery, 'drio_override_gallery_v1', item.id, patchG);
        upsertCatalogItem('catalogGallery', STORAGE_KEYS.customGallery, { ...item, ...patchG }).catch(() => {});
        renderPortfolio();
        renderAdminLists();
        return;
      }

      const editGear = e.target.closest('[data-edit-gear]');
      if (editGear) {
        const item = getGearItems().find((x) => x.id === editGear.dataset.editGear);
        if (!item) return;
        const name = prompt('Item Name:', item.name || '');
        if (name === null) return;
        const buyPrice = Number(prompt('Buy Price (LKR):', String(item.buyPrice || 0)));
        if (Number.isNaN(buyPrice)) return;
        const rentPricePerDay = Number(prompt('Rent Price / Day (LKR):', String(item.rentPricePerDay || 0)));
        if (Number.isNaN(rentPricePerDay)) return;
        const patchGear = {
          name: name.trim(),
          buyPrice,
          rentPricePerDay,
          canBuy: buyPrice > 0,
          canRent: rentPricePerDay > 0
        };
        saveItemEdit(STORAGE_KEYS.customGear, 'drio_override_gear_v1', item.id, patchGear);
        upsertCatalogItem('catalogGear', STORAGE_KEYS.customGear, { ...item, ...patchGear }).catch(() => {});
        renderBuyGrid();
        renderRentGrid();
        renderAdminLists();
        return;
      }

      const editFrame = e.target.closest('[data-edit-frame]');
      if (editFrame) {
        const item = getFrameItems().find((x) => x.id === editFrame.dataset.editFrame);
        if (!item) return;
        const name = prompt('Frame Name:', item.name || '');
        if (name === null) return;
        const size = prompt('Size:', item.size || '');
        if (size === null) return;
        const priceLkr = Number(prompt('Price (LKR):', String(item.priceLkr || 0)));
        if (Number.isNaN(priceLkr)) return;
        const finish = prompt('Finish Material:', item.finish || '');
        if (finish === null) return;
        const patchFrame = {
          name: name.trim(),
          size: size.trim(),
          priceLkr,
          finish: finish.trim()
        };
        saveItemEdit(STORAGE_KEYS.customFrames, 'drio_override_frames_v1', item.id, patchFrame);
        upsertCatalogItem('catalogFrames', STORAGE_KEYS.customFrames, { ...item, ...patchFrame }).catch(() => {});
        renderFramesGrid();
        renderAdminLists();
        return;
      }

      // Universal Add Frame button handler (matches image_1fb021.png)
      const addFrameBtn = e.target.closest('#addFrameBtn, button[data-add-frame-submit]');
      const isAddFrameTextBtn = !addFrameBtn && e.target.closest('button') && /^\s*add frame\s*$/i.test(e.target.closest('button').textContent || '');
      if (addFrameBtn || isAddFrameTextBtn) {
        const btn = addFrameBtn || e.target.closest('button');
        const box = btn.closest('.card, form, section, div') || document;
        const inputs = Array.from(box.querySelectorAll('input[type="text"], input[type="number"], input:not([type])'));
        const urlInput = box.querySelector('input[type="url"], input[placeholder*="URL" i]');
        const textInputs = inputs.filter((inp) => inp !== urlInput);
        const name = (document.getElementById('newFrameName')?.value || textInputs[0]?.value || '').trim();
        const size = (document.getElementById('newFrameSize')?.value || textInputs[1]?.value || '').trim();
        const priceRaw = document.getElementById('newFramePrice')?.value || textInputs[2]?.value || '0';
        const finish = (document.getElementById('newFrameFinish')?.value || textInputs[3]?.value || '').trim();
        const urlVal = (document.getElementById('newFrameImageUrl')?.value || urlInput?.value || '').trim();
        const priceLkr = Number(String(priceRaw).replace(/[^0-9.]/g, '')) || 0;
        if (!name) return alert('Please enter a frame name.');
        const newItem = {
          id: 'frame-' + Date.now(),
          name,
          size: size || 'Standard',
          priceLkr,
          finish: finish || 'Matte',
          image: state.newFrameDataUrl || urlVal || 'assets/placeholder-frame.jpg'
        };
        upsertCatalogItem('catalogFrames', STORAGE_KEYS.customFrames, newItem)
          .then(() => {
            state.newFrameDataUrl = null;
            renderFramesGrid();
            renderAdminLists();
            alert(state.isOwner ? 'Frame added & live for customers!' : 'Frame added locally (sign in as Owner for live sync).');
          })
          .catch((err) => {
            state.newFrameDataUrl = null;
            renderFramesGrid();
            renderAdminLists();
            alert('Saved locally, but Firestore sync failed: ' + (err.message || err));
          });
        return;
      }

      // Universal Add Gear (Buy / Rent) button handler
      const addGearBtn = e.target.closest('#addGearBtn, button[data-add-gear-submit]');
      const isAddGearTextBtn = !addGearBtn && e.target.closest('button') && /^\s*add gear\s*$/i.test(e.target.closest('button').textContent || '');
      if (addGearBtn || isAddGearTextBtn) {
        const btn = addGearBtn || e.target.closest('button');
        const box = btn.closest('.card, form, section, div') || document;
        const inputs = Array.from(box.querySelectorAll('input[type="text"], input[type="number"], input:not([type])'));
        const urlInput = box.querySelector('input[type="url"], input[placeholder*="URL" i]');
        const textInputs = inputs.filter((inp) => inp !== urlInput);
        const name = (document.getElementById('newGearName')?.value || textInputs[0]?.value || '').trim();
        const brand = (document.getElementById('newGearBrand')?.value || textInputs[1]?.value || 'DRIO').trim();
        const buyPrice = Number(String(document.getElementById('newGearBuyPrice')?.value || textInputs[2]?.value || '0').replace(/[^0-9.]/g, '')) || 0;
        const rentPricePerDay = Number(String(document.getElementById('newGearRentPrice')?.value || textInputs[3]?.value || '0').replace(/[^0-9.]/g, '')) || 0;
        const specs = (document.getElementById('newGearSpecs')?.value || textInputs[4]?.value || '').trim();
        const urlVal = (document.getElementById('newGearImageUrl')?.value || urlInput?.value || '').trim();
        if (!name) return alert('Please enter a gear item name.');
        const newGear = {
          id: 'gear-' + Date.now(),
          name,
          brand,
          category: 'cameras',
          categoryLabel: 'Gear',
          buyPrice,
          rentPricePerDay,
          canBuy: buyPrice > 0,
          canRent: rentPricePerDay > 0,
          specs,
          image: state.newGearDataUrl || urlVal || 'assets/placeholder-gear.jpg'
        };
        upsertCatalogItem('catalogGear', STORAGE_KEYS.customGear, newGear)
          .then(() => {
            state.newGearDataUrl = null;
            renderBuyGrid();
            renderRentGrid();
            renderAdminLists();
            alert(state.isOwner ? 'Gear added & live for customers!' : 'Gear added locally (sign in as Owner for live sync).');
          })
          .catch((err) => alert('Save error: ' + (err.message || err)));
        return;
      }

      // Universal Add Gallery button handler
      const addGalleryBtn = e.target.closest('#addGalleryBtn, button[data-add-gallery-submit]');
      const isAddGalleryTextBtn = !addGalleryBtn && e.target.closest('button') && /^\s*(add photo|add gallery)\s*$/i.test(e.target.closest('button').textContent || '');
      if (addGalleryBtn || isAddGalleryTextBtn) {
        const btn = addGalleryBtn || e.target.closest('button');
        const box = btn.closest('.card, form, section, div') || document;
        const inputs = Array.from(box.querySelectorAll('input[type="text"], input:not([type])'));
        const urlInput = box.querySelector('input[type="url"], input[placeholder*="URL" i]');
        const textInputs = inputs.filter((inp) => inp !== urlInput);
        const title = (document.getElementById('newPhotoTitle')?.value || textInputs[0]?.value || '').trim();
        const category = (document.getElementById('newPhotoCategory')?.value || textInputs[1]?.value || 'Weddings').trim();
        const location = (document.getElementById('newPhotoLocation')?.value || textInputs[2]?.value || 'Sri Lanka').trim();
        const urlVal = (document.getElementById('newPhotoImageUrl')?.value || urlInput?.value || '').trim();
        if (!title) return alert('Please enter a photo title.');
        const newPhoto = {
          id: 'shot-' + Date.now(),
          title,
          category,
          location,
          camera: 'DRIO Studio',
          image: state.newPhotoDataUrl || urlVal || 'assets/placeholder-shot.jpg'
        };
        upsertCatalogItem('catalogGallery', STORAGE_KEYS.customGallery, newPhoto)
          .then(() => {
            state.newPhotoDataUrl = null;
            renderPortfolio();
            renderAdminLists();
            alert(state.isOwner ? 'Gallery photo added & live!' : 'Photo added locally.');
          })
          .catch((err) => alert('Save error: ' + (err.message || err)));
        return;
      }

      const delGallery = e.target.closest('[data-del-gallery]');
      if (delGallery) {
        const id = delGallery.dataset.delGallery;
        removeCatalogItem('catalogGallery', STORAGE_KEYS.customGallery, 'drio_removed_gallery_v1', id)
          .then(() => { renderPortfolio(); renderAdminLists(); })
          .catch(() => {});
        return;
      }

      const delGear = e.target.closest('[data-del-gear]');
      if (delGear) {
        const id = delGear.dataset.delGear;
        removeCatalogItem('catalogGear', STORAGE_KEYS.customGear, 'drio_removed_gear_v1', id)
          .then(() => { renderBuyGrid(); renderRentGrid(); renderAdminLists(); })
          .catch(() => {});
        return;
      }

      const delFrame = e.target.closest('[data-del-frame]');
      if (delFrame) {
        const id = delFrame.dataset.delFrame;
        removeCatalogItem('catalogFrames', STORAGE_KEYS.customFrames, 'drio_removed_frames_v1', id)
          .then(() => { renderFramesGrid(); renderAdminLists(); })
          .catch(() => {});
        return;
      }

      const openChatBtn = e.target.closest('[data-open-chat]');
      if (openChatBtn) return openOrderChat(openChatBtn.dataset.openChat);

      const darazTab = e.target.closest('[data-daraz-tab]');
      if (darazTab) {
        document.querySelectorAll('#darazOrderTabs .pill-btn').forEach((b) => b.classList.remove('active'));
        darazTab.classList.add('active');
        state.darazTab = darazTab.dataset.darazTab;
        return renderProfilePage();
      }

      const adminTab = e.target.closest('[data-admin-tab]');
      if (adminTab) {
        document.querySelectorAll('.admin-tabs .pill-btn').forEach((b) => b.classList.remove('active'));
        adminTab.classList.add('active');
        const map = {
          customers: 'adminTabCustomers',
          orders: 'adminTabOrders',
          gallery: 'adminTabGallery',
          gear: 'adminTabGear',
          prints: 'adminTabPrints',
          sheets: 'adminTabSheets'
        };
        document.querySelectorAll('.admin-tab-pane').forEach((p) => p.classList.add('hidden'));
        document.getElementById(map[adminTab.dataset.adminTab])?.classList.remove('hidden');
      }
    });

    // Inputs
    document.getElementById('buySearchInput')?.addEventListener('input', (e) => {
      state.buySearch = e.target.value || '';
      renderBuyGrid();
    });
    document.getElementById('rentSearchInput')?.addEventListener('input', (e) => {
      state.rentSearch = e.target.value || '';
      renderRentGrid();
    });
    document.getElementById('tyCardQtyInput')?.addEventListener('input', renderThankYouBuilder);
    ['custName', 'custPhone', 'custEmail', 'custAddress', 'custPostalCode'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', (e) => {
        e.currentTarget.dataset.userEdited = '1';
      });
    });

    // Drawers & Modals
    document.getElementById('openBagBtn')?.addEventListener('click', openBagDrawer);
    document.getElementById('floatingBagPill')?.addEventListener('click', openBagDrawer);
    document.getElementById('closeBagBtn')?.addEventListener('click', closeBagDrawer);
    document.getElementById('bagBackdrop')?.addEventListener('click', closeBagDrawer);
    document.getElementById('openAuthBtn')?.addEventListener('click', () => openModal('authModal'));
    document.getElementById('mobileAuthBtn')?.addEventListener('click', () => openModal('authModal'));
    document.getElementById('profilePageOpenAuthBtn')?.addEventListener('click', () => openModal('authModal'));
    document.getElementById('adminOpenAuthBtn')?.addEventListener('click', () => openModal('authModal'));
    document.getElementById('closeAuthModalBtn')?.addEventListener('click', () => closeModal('authModal'));
    document.getElementById('closeLightboxBtn')?.addEventListener('click', () => closeModal('lightboxModal'));
    document.getElementById('lightboxBookBtn')?.addEventListener('click', () => {
      closeModal('lightboxModal');
      document.getElementById('shootPackageInput').value = state.selectedShootPackage || 'Photoshoot';
      openModal('shootModal');
    });
    document.getElementById('closeShootModalBtn')?.addEventListener('click', () => closeModal('shootModal'));
    document.getElementById('closeOrderChatBtn')?.addEventListener('click', () => closeModal('orderChatModal'));
    document.getElementById('closeCustDetailsBtn')?.addEventListener('click', () => closeModal('customerDetailsModal'));
    document.getElementById('mobileMenuBtn')?.addEventListener('click', () => document.getElementById('mobileNav')?.classList.toggle('open'));
    document.getElementById('goToOwnerControlBtn')?.addEventListener('click', () => {
      closeModal('authModal');
      navigateTo('control-panel');
    });

    // Auth toggle
    document.getElementById('switchToSignupBtn')?.addEventListener('click', () => {
      document.getElementById('loginFlowPane')?.classList.add('hidden');
      document.getElementById('signupFlowPane')?.classList.remove('hidden');
    });
    document.getElementById('switchToLoginBtn')?.addEventListener('click', () => {
      document.getElementById('signupFlowPane')?.classList.add('hidden');
      document.getElementById('loginFlowPane')?.classList.remove('hidden');
    });

    // Send OTP via WhatsApp relay & reveal signup form
    document.getElementById('sendSmsCodeBtn')?.addEventListener('click', async () => {
      const phoneInput = document.getElementById('signupLkPhoneInput');
      const phone = phoneInput ? phoneInput.value.trim() : '';
      await sendWhatsappSignupOtp(phone);
    });

    document.addEventListener('click', async (e) => {
      if (e.target.closest('#verifyOtpBtn, #verifyWaOtpBtn, [data-verify-otp]')) {
        e.preventDefault();
        await verifyWhatsappSignupOtp();
        return;
      }
      if (e.target.closest('#resendWaOtpBtn, [data-resend-otp]')) {
        e.preventDefault();
        const phone = document.getElementById('signupLkPhoneInput')?.value.trim() || state.waOtpPhone;
        await sendWhatsappSignupOtp(phone);
      }
    });
    document.getElementById('changePhoneBtn')?.addEventListener('click', () => {
      document.getElementById('customerSignupForm')?.classList.add('hidden');
      document.getElementById('smsStep1Box')?.classList.remove('hidden');
    });

    // Google Sign-In
    document.querySelectorAll('[data-social-signup="Google"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!fb) return alert('Firebase Auth not initialized.');
        try {
          const provider = new firebase.auth.GoogleAuthProvider();
          const result = await fb.auth.signInWithPopup(provider);
          const user = result.user;
          if (user) {
            const userRef = fb.db.collection('customers').doc(user.uid);
            const doc = await userRef.get();
            if (!doc.exists) {
              await userRef.set({
                fullName: user.displayName || '',
                email: user.email || '',
                phone: user.phoneNumber || '',
                role: 'customer',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
              });
            }
          }
          closeModal('authModal');
        } catch (err) {
          alert('Google Login Error: ' + (err.message || err));
        }
      });
    });

    // Login & Signup
    document.getElementById('customerLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!fb) return alert('Firebase Auth not initialized.');
      const email = document.getElementById('loginIdentifierInput').value.trim();
      const pass = document.getElementById('loginPasswordInput').value;
      try {
        await fb.auth.signInWithEmailAndPassword(email, pass);
        closeModal('authModal');
      } catch (err) {
        alert(err.message || 'Sign in failed.');
      }
    });

    document.getElementById('customerSignupForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!fb) return alert('Firebase Auth not initialized.');
      const fullName = document.getElementById('signupFullName').value.trim();
      const email = document.getElementById('signupEmail').value.trim();
      const phone = document.getElementById('signupLkPhoneInput').value.trim();
      const postalCode = document.getElementById('signupPostalCode').value.trim();
      const address = document.getElementById('signupAddress').value.trim();
      const pass = document.getElementById('signupPassword').value;

      const normalizedPhone = normalizeLkPhone(phone);
      if (!state.waOtpChallengeId || state.waOtpPhone !== normalizedPhone) {
        const sent = await sendWhatsappSignupOtp(phone);
        if (!sent) return;
        return alert('Please verify the 6-digit WhatsApp OTP sent to your number first.');
      }
      if (!state.waOtpVerified && !(await verifyWhatsappSignupOtp())) {
        return alert('Invalid or expired WhatsApp OTP. Please verify before signing up.');
      }

      try {
        const cred = await fb.auth.createUserWithEmailAndPassword(email, pass);
        await fb.db.collection('customers').doc(cred.user.uid).set({
          fullName,
          email,
          phone,
          whatsappPhone: normalizedPhone,
          whatsappVerified: true,
          postalCode,
          address,
          role: 'customer',
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        state.waOtpChallengeId = '';
        state.waOtpVerified = false;
        closeModal('authModal');
      } catch (err) {
        alert(err.message || 'Sign up failed.');
      }
    });

    const signOutHandler = async () => {
      if (fb) await fb.auth.signOut();
      closeModal('authModal');
    };
    document.getElementById('customerSignOutBtn')?.addEventListener('click', signOutHandler);
    document.getElementById('profilePageLogoutBtn')?.addEventListener('click', signOutHandler);
    document.getElementById('adminSignOutBtn')?.addEventListener('click', signOutHandler);

    // Thank you card add/buy
    const buildTyItem = () => {
      const tyCfg = getTyConfig();
      const sizes = tyCfg.sizes || [];
      const selected = sizes.find((s) => s.id === state.selectedTySizeId) || sizes[0] || { label: '5 x 7', pricePerCard: 70 };
      const qty = Math.max(1, parseInt(document.getElementById('tyCardQtyInput').value, 10) || 1);
      const notes = document.getElementById('tyCardNotesInput').value.trim();
      const total = qty * (Number(selected.pricePerCard) || 70) + (Number(tyCfg.creationFee) || 600);
      return {
        key: 'ty-' + Date.now(),
        id: 'thankyou-' + selected.id,
        name: `Thank You Cards (${selected.label}) ×${qty} + Fee${notes ? ' [' + notes + ']' : ''}`,
        type: 'buy',
        priceLkr: total,
        qty: 1
      };
    };
    document.getElementById('tyAddToBagBtn')?.addEventListener('click', () => {
      addItemToBag(buildTyItem());
      openBagDrawer();
    });
    document.getElementById('tyBuyNowBtn')?.addEventListener('click', () => {
      addItemToBag(buildTyItem());
      openBagDrawer();
    });

    async function readPhotoWithFallback(file) {
      try {
        return await compressImage(file, 800, 0.72, 450000);
      } catch (_) {
        return await compressImage(file, 640, 0.58, 650000);
      }
    }

    document.getElementById('newFramePhotoFile')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        state.newFrameDataUrl = await readPhotoWithFallback(file);
        alert('Frame photo ready!');
      } catch (err) {
        alert('Could not process frame photo: ' + (err.message || err));
      }
    });
    document.querySelectorAll('#adminTabPrints input[type="file"]').forEach((inp) => {
      if (inp.id === 'newFramePhotoFile') return;
      inp.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          state.newFrameDataUrl = await readPhotoWithFallback(file);
        } catch (_) {}
      });
    });
    document.getElementById('newGearPhotoFile')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        state.newGearDataUrl = await readPhotoWithFallback(file);
      } catch (err) {
        alert('Could not process gear photo: ' + (err.message || err));
      }
    });
    document.getElementById('newPhotoFile')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        state.newPhotoDataUrl = await readPhotoWithFallback(file);
      } catch (err) {
        alert('Could not process gallery photo: ' + (err.message || err));
      }
    });
    // Frame photo upload
    document.getElementById('frameOrderPhotoFile')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        state.framePhotoDataUrl = await compressImage(file, 900, 0.72, 550000);
        document.getElementById('frameOrderPhotoPreview').src = state.framePhotoDataUrl;
        document.getElementById('frameOrderPhotoPreviewWrap')?.classList.remove('hidden');
        document.getElementById('frameUploadBadge').textContent = 'Photo ready';
      } catch (_) {
        alert('Photo is too large for Spark Firestore limit. Choose a smaller JPEG.');
      }
    });
    document.getElementById('clearFrameOrderPhotoBtn')?.addEventListener('click', () => {
      state.framePhotoDataUrl = null;
      document.getElementById('frameOrderPhotoPreviewWrap')?.classList.add('hidden');
      document.getElementById('frameUploadBadge').textContent = 'No photo selected';
    });

    // Checkout form
    document.getElementById('checkoutForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!fb || !state.currentUser) {
        alert('Please sign in first to submit your order.');
        return openModal('authModal');
      }
      if (!state.bag.length) return alert('Your order is empty.');

      const hasRental = state.bag.some((i) => i.type === 'rent');
      const nic = document.getElementById('custNic')?.value.trim() || '';
      if (hasRental && !nic) return alert('NIC is required for rental orders.');

      const buySubtotal = state.bag.filter((i) => i.type !== 'rent').reduce((s, i) => s + i.priceLkr * i.qty, 0);
      const rentSubtotal = state.bag
        .filter((i) => i.type === 'rent')
        .reduce((s, i) => s + i.priceLkr * i.qty * Math.max(1, state.rentDays), 0);
      const totalLkr = buySubtotal + rentSubtotal;

      const orderDoc = {
        customerUid: state.currentUser.uid,
        customerEmail: state.currentUser.email || '',
        customerName: document.getElementById('custName').value.trim(),
        customerPhone: document.getElementById('custPhone').value.trim(),
        fulfillment: document.getElementById('custFulfillment').value,
        address: document.getElementById('custAddress').value.trim(),
        postalCode: document.getElementById('custPostalCode').value.trim(),
        nic: hasRental ? nic : '',
        hasRental,
        notes: document.getElementById('custNotes').value.trim(),
        items: state.bag,
        totalLkr,
        status: 'Placed',
        trackingNumber: '',
        framePhotoDataUrl: state.framePhotoDataUrl || null,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };

      try {
        const submitBtn = document.getElementById('submitOrderBtn');
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Placing Order...'; }
        const ref = await fb.db.collection('orders').add(orderDoc);
        await notifyOwnerViaWebhook(ref.id, orderDoc);
        state.bag = [];
        state.framePhotoDataUrl = null;
        ['custName', 'custPhone', 'custEmail', 'custAddress', 'custPostalCode'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) delete el.dataset.userEdited;
        });
        saveBag();
        renderBagDrawer();
        closeBagDrawer();
        alert(`Order placed successfully! Order ID: #${ref.id.slice(0, 8)}`);
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Place Order'; }
        navigateTo('profile');
      } catch (err) {
        const submitBtn = document.getElementById('submitOrderBtn');
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Place Order'; }
        alert('Order failed: ' + (err.message || err));
      }
    });

    // Ensure chat form has a photo attachment button & preview
    (function ensureChatAttachmentControls() {
      const form = document.getElementById('orderChatForm');
      if (!form || document.getElementById('orderChatPhotoInput')) return;

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.id = 'orderChatPhotoInput';
      fileInput.style.display = 'none';

      const attachBtn = document.createElement('button');
      attachBtn.type = 'button';
      attachBtn.id = 'orderChatAttachBtn';
      attachBtn.className = 'btn btn-outline btn-sm';
      attachBtn.textContent = 'Photo';

      const previewWrap = document.createElement('div');
      previewWrap.id = 'orderChatAttachmentPreview';
      previewWrap.className = 'hidden';
      previewWrap.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:8px;padding:6px 10px;border-radius:8px;background:rgba(148,163,184,0.14);';
      previewWrap.innerHTML = `
        <img id="orderChatAttachmentImg" alt="Attachment preview" style="max-height:56px;border-radius:6px;" />
        <small id="orderChatAttachmentName" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></small>
        <button type="button" id="orderChatClearAttachmentBtn" class="btn btn-outline btn-sm">✕</button>
      `;

      const inputEl = document.getElementById('orderChatInput') || form.querySelector('input, textarea');
      if (inputEl && inputEl.parentNode) {
        inputEl.parentNode.insertBefore(previewWrap, inputEl);
        inputEl.parentNode.insertBefore(attachBtn, inputEl.nextSibling);
      } else {
        form.prepend(previewWrap);
        form.appendChild(attachBtn);
      }
      form.appendChild(fileInput);

      attachBtn.addEventListener('click', () => fileInput.click());

      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const compressed = await compressImage(file, 900, 0.72, 550000);
          state.chatAttachmentDataUrl = compressed;
          state.chatAttachmentName = file.name || 'photo.jpg';
          const img = document.getElementById('orderChatAttachmentImg');
          const nameEl = document.getElementById('orderChatAttachmentName');
          if (img) img.src = compressed;
          if (nameEl) nameEl.textContent = state.chatAttachmentName;
          previewWrap.classList.remove('hidden');
        } catch (_) {
          alert('Photo is too large. Please choose a smaller image.');
        }
      });

      document.getElementById('orderChatClearAttachmentBtn')?.addEventListener('click', () => {
        state.chatAttachmentDataUrl = null;
        state.chatAttachmentName = '';
        fileInput.value = '';
        previewWrap.classList.add('hidden');
      });
    })();

    // Chat submit (with photo attachment + error handling)
    document.getElementById('orderChatForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!fb || !state.currentUser || !state.activeChatOrderId) {
        return alert('Please sign in and open an order chat first.');
      }
      const input = document.getElementById('orderChatInput');
      const text = input ? input.value.trim() : '';
      const imageDataUrl = state.chatAttachmentDataUrl || null;
      if (!text && !imageDataUrl) return;
      try {
        await fb.db.collection('orderChats').doc(state.activeChatOrderId).collection('messages').add({
          senderUid: state.currentUser.uid,
          senderEmail: state.currentUser.email || '',
          senderRole: state.isOwner ? 'owner' : 'customer',
          text,
          imageDataUrl,
          imageName: state.chatAttachmentName || '',
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        if (input) input.value = '';
        state.chatAttachmentDataUrl = null;
        state.chatAttachmentName = '';
        const fileInput = document.getElementById('orderChatPhotoInput');
        if (fileInput) fileInput.value = '';
        document.getElementById('orderChatAttachmentPreview')?.classList.add('hidden');
      } catch (err) {
        alert('Message send failed: ' + (err.message || err));
      }
    });

    // Copy buttons
    document.querySelectorAll('[data-copy-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = document.getElementById(btn.dataset.copyTarget);
        if (el && navigator.clipboard) navigator.clipboard.writeText(el.textContent.trim()).catch(() => {});
      });
    });

    // Save Profile Details (Auth Modal & Profile Page)
    const saveCustomerProfile = async (nameId, phoneId, emailId, addrId, postalId) => {
      if (!fb || !state.currentUser) {
        alert('Please sign in first.');
        return openModal('authModal');
      }
      const fullName = document.getElementById(nameId)?.value.trim() || '';
      const phone = document.getElementById(phoneId)?.value.trim() || '';
      const email = document.getElementById(emailId)?.value.trim() || state.currentUser.email || '';
      const address = document.getElementById(addrId)?.value.trim() || '';
      const postalCode = document.getElementById(postalId)?.value.trim() || '';
      try {
        const payload = {
          fullName,
          phone,
          email,
          address,
          postalCode,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        await fb.db.collection('customers').doc(state.currentUser.uid).set(payload, { merge: true });
        state.profileData = { ...(state.profileData || {}), fullName, phone, email, address, postalCode };
        syncAuthUI();
        alert('Profile details saved!');
      } catch (err) {
        alert('Failed to save profile: ' + (err.message || err));
      }
    };

    // Universal Save Profile Details handler (reads strictly from the clicked modal/page form)
    const detectAndSaveProfile = (triggerEl) => {
      const inAuthModal = Boolean(triggerEl && triggerEl.closest('#authModal, #editProfileForm'));
      const inProfilePage = Boolean(triggerEl && triggerEl.closest('#profilePageContent, #ppProfileForm'));
      if (inAuthModal && document.getElementById('editProfileName')) {
        return saveCustomerProfile('editProfileName', 'editProfilePhone', 'editProfileEmail', 'editProfileAddress', 'editProfilePostal');
      }
      if (inProfilePage && document.getElementById('ppEditName')) {
        return saveCustomerProfile('ppEditName', 'ppEditPhone', 'ppEditEmail', 'ppEditAddress', 'ppEditPostal');
      }
      const authOpen = document.getElementById('authModal') && !document.getElementById('authModal').classList.contains('hidden');
      if (authOpen && document.getElementById('editProfileName')) {
        return saveCustomerProfile('editProfileName', 'editProfilePhone', 'editProfileEmail', 'editProfileAddress', 'editProfilePostal');
      }
      if (document.getElementById('ppEditName')) {
        return saveCustomerProfile('ppEditName', 'ppEditPhone', 'ppEditEmail', 'ppEditAddress', 'ppEditPostal');
      }
      return saveCustomerProfile('editProfileName', 'editProfilePhone', 'editProfileEmail', 'editProfileAddress', 'editProfilePostal');
    };

    document.addEventListener('click', (e) => {
      const saveBtn = e.target.closest('#ppSaveProfileBtn, #saveProfileBtn, #editProfileSaveBtn, button[data-save-profile]');
      if (saveBtn) {
        e.preventDefault();
        detectAndSaveProfile(saveBtn);
        return;
      }
      const anyBtn = e.target.closest('button');
      if (anyBtn && /save profile/i.test(anyBtn.textContent || '')) {
        e.preventDefault();
        detectAndSaveProfile(anyBtn);
      }
    });

    document.getElementById('ppProfileForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      saveCustomerProfile('ppEditName', 'ppEditPhone', 'ppEditEmail', 'ppEditAddress', 'ppEditPostal');
    });
    document.getElementById('editProfileForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      saveCustomerProfile('editProfileName', 'editProfilePhone', 'editProfileEmail', 'editProfileAddress', 'editProfilePostal');
    });

    // Refresh Orders button on profile page
    document.getElementById('profilePageRefreshBtn')?.addEventListener('click', () => {
      subscribeFirestoreData();
    });

    // Webhook + optional WhatsApp relay save (silent background)
    document.getElementById('saveWebhookBtn')?.addEventListener('click', () => {
      const val = document.getElementById('webhookUrlInput')?.value.trim() || '';
      const relayVal = document.getElementById('whatsappRelayUrlInput')?.value.trim() || '';
      localStorage.setItem(STORAGE_KEYS.webhook, val);
      if (document.getElementById('whatsappRelayUrlInput')) {
        localStorage.setItem('drio_wa_relay_v1', relayVal);
      }
      const statusEl = document.getElementById('webhookStatusMsg');
      if (statusEl) statusEl.textContent = 'Saved locally.';
    });
  }

  // Inject high-contrast chat input & message styling so typing is always visible
  (function injectChatFixStyles() {
    if (document.getElementById('drio-chat-visibility-fix')) return;
    const style = document.createElement('style');
    style.id = 'drio-chat-visibility-fix';
    style.textContent = `
      #orderChatInput, #orderChatForm input[type="text"], #orderChatForm input:not([type]), #orderChatForm textarea {
        color: #f8fafc !important;
        background-color: #1e293b !important;
        border: 1px solid rgba(148, 163, 184, 0.45) !important;
        caret-color: #f8fafc !important;
      }
      #orderChatInput::placeholder, #orderChatForm input::placeholder, #orderChatForm textarea::placeholder {
        color: #94a3b8 !important;
      }
      [data-theme="light"] #orderChatInput, [data-theme="light"] #orderChatForm input[type="text"], [data-theme="light"] #orderChatForm input:not([type]), [data-theme="light"] #orderChatForm textarea {
        color: #0f172a !important;
        background-color: #ffffff !important;
        border: 1px solid #cbd5e1 !important;
        caret-color: #0f172a !important;
      }
      [data-theme="light"] #orderChatInput::placeholder {
        color: #64748b !important;
      }
      #orderChatMessages .chat-msg {
        color: inherit !important;
      }
    `;
    document.head.appendChild(style);
  })();

  // Init
  document.getElementById('currentYear').textContent = String(new Date().getFullYear());
  state.bag = loadJson(STORAGE_KEYS.bag, []);
  applyTheme(state.theme);
  applyLanguage(state.lang);
  updateBagBadges();
  renderPortfolio();
  renderBuyGrid();
  renderRentGrid();
  renderThankYouBuilder();
  renderFramesGrid();
  renderPackagesGrid();
  renderComments();
  subscribeLiveCatalog();
  bindEvents();

  const initialHash = (window.location.hash || '').replace('#', '');
  if (initialHash) navigateTo(initialHash);

  if (fb && fb.auth) {
    fb.auth.onAuthStateChanged((user) => {
      state.currentUser = user || null;
      state.isOwner = evaluateOwnerRole(user);
      syncAuthUI();
      subscribeFirestoreData();
    });
  } else {
    syncAuthUI();
  }

  window.DRIO_APP = {
    getState: () => ({
      page: state.page,
      lang: state.lang,
      isOwner: state.isOwner,
      signedIn: Boolean(state.currentUser),
      bagCount: state.bag.reduce((s, x) => s + (Number(x.qty) || 1), 0)
    }),
    navigateTo,
    openBagDrawer
  };
})();
