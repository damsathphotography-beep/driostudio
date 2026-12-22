/**
 * DRIO Studio — Complete Client Application (js/app.js)
 * Features:
 * - WhatsApp OTP Sign-up & Verification (Green API / Apps Script relay + clear delivery status)
 * - Email/Password Login & Google Sign-In (select_account + redirect fallback + Owner detection)
 * - Customer Profile Save (Firestore customers/{uid} + local fallback)
 * - Full Owner Control Panel (Add/Edit/Remove Frames, Gear, Gallery + Orders + Customers + Webhook)
 * - Live Chat (per order or general studio support)
 * - Cart / Bag Drawer (+ / - / remove qty, buy & rent separation)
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
    comments: 'drio_comments_v1',
    profileDraft: 'drio_profile_draft_v1'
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
    selectedTySizeId:
      (window.DRIO_THANKYOU_CONFIG &&
        window.DRIO_THANKYOU_CONFIG.sizes &&
        window.DRIO_THANKYOU_CONFIG.sizes[0] &&
        window.DRIO_THANKYOU_CONFIG.sizes[0].id) ||
      '5x7',
    bag: [],
    currentUser: null,
    isOwner: false,
    profileData: null,
    orders: [],
    customers: [],
    comments: [],
    darazTab: 'all',
    activeChatOrderId: null,
    chatUnsubscribe: null,
    ordersUnsubscribe: null,
    customersUnsubscribe: null,
    newGearDataUrl: null,
    newFrameDataUrl: null,
    newPhotoDataUrl: null,
    chatImageDataUrl: null,
    waOtpPhone: '',
    waOtpExpiresAt: 0,
    waOtpVerified: false,
    waOtpChallengeId: '',
    waOtpAttempts: 0,
    cloudGallery: [],
    cloudGear: [],
    cloudFrames: [],
    catalogUnsubscribes: []
  };

  function compressChatImage(file, maxDim, quality) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file'));
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        if (!file.type || !file.type.startsWith('image/')) return resolve(rawUrl);
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, (maxDim || 960) / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality || 0.65));
        };
        img.onerror = () => resolve(rawUrl);
        img.src = rawUrl;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function escapeHtml(value) {
    var safe = value === null || value === undefined ? '' : value;
    return String(safe)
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

  function formatAuthError(err, fallback) {
    const code = (err && err.code) || '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Email හෝ Password වැරදියි. Firebase Auth හි මෙම Email/Password account එක තවම නැත්නම් Sign up කරන්න හෝ Google Sign-In භාවිතා කරන්න.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'මෙම Email එක දැනටමත් register වී ඇත. Sign in කරන්න.';
    }
    if (code === 'auth/weak-password') {
      return 'Password එක අවම වශයෙන් අකුරු 6ක් විය යුතුය.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'මෙම domain එක Firebase Authorized Domains වල නැහැ. Firebase Console → Auth → Settings → Authorized domains වල add කරන්න.';
    }
    return (err && err.message) || fallback;
  }

  const DEFAULT_RELAY_URL = 'https://script.google.com/macros/s/AKfycbxZgitmr0HT9cXqI9LfTPiUbo5hRG48ky1SKEJhovs-tlDZ0SyW4bfdFg5mBWg2Hw05jQ/exec';

  function getWebhookUrl() {
    return localStorage.getItem(STORAGE_KEYS.webhook) || cfg.googleSheetWebhookUrl || DEFAULT_RELAY_URL;
  }

  function getWhatsappRelayUrl() {
    return localStorage.getItem('drio_wa_relay_v1') || cfg.whatsappRelayUrl || DEFAULT_RELAY_URL;
  }

  function getOtpVerifyEndpoint() {
    return localStorage.getItem('drio_wa_otp_verify_url_v1') || cfg.whatsappOtpVerifyUrl || getWhatsappRelayUrl() || '';
  }

  function normalizeLkPhone(raw) {
    const digits = String(raw || '').replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.startsWith('94')) return digits;
    if (digits.startsWith('0')) return '94' + digits.slice(1);
    return '94' + digits;
  }

  async function sha256Hex(str) {
    const data = new TextEncoder().encode(String(str || ''));
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function setOtpStatus(msg, isError) {
    let el = document.getElementById('waOtpStatusMsg');
    if (!el) {
      const form = document.getElementById('customerSignupForm');
      if (!form) return;
      el = document.createElement('small');
      el.id = 'waOtpStatusMsg';
      el.style.cssText = 'display:block;margin-top:6px;font-weight:500;';
      form.prepend(el);
    }
    el.textContent = msg || '';
    el.style.color = isError ? '#ef4444' : '#22c55e';
  }

  function generateOtpCode() {
    var n = Math.floor(100000 + Math.random() * 900000);
    return String(n);
  }

  async function sendWhatsappSignupOtp(phoneRaw) {
    const normalized = normalizeLkPhone(phoneRaw);
    if (!normalized || normalized.length < 11) {
      alert('කරුණාකර නිවැරදි Sri Lanka WhatsApp අංකයක් ඇතුළත් කරන්න (උදා: 0771234567).');
      return false;
    }

    const challengeId = 'otp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
    const localCode = generateOtpCode();
    state.waOtpChallengeId = challengeId;
    state.waOtpPhone = normalized;
    state.waOtpExpectedCode = localCode;
    state.waOtpExpiresAt = Date.now() + 5 * 60 * 1000;
    state.waOtpVerified = false;
    state.waOtpAttempts = 0;

    const targetPhone = document.getElementById('otpTargetPhone');
    if (targetPhone) targetPhone.textContent = '+' + normalized;
    document.getElementById('smsStep1Box')?.classList.add('hidden');
    document.getElementById('customerSignupForm')?.classList.remove('hidden');

    const relayUrl = getWhatsappRelayUrl() || getWebhookUrl();
    if (!relayUrl) {
      setOtpStatus('WhatsApp OTP relay URL එක js/data.js හෝ Owner Panel හි සකසා නැත.', true);
      return false;
    }

    try {
      await fetch(relayUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          event: 'SEND_SIGNUP_OTP',
          channel: 'whatsapp_otp',
          challengeId,
          phone: normalized,
          code: localCode,
          expiresInMinutes: 5
        })
      });
      setOtpStatus('OTP code එක +' + normalized + ' WhatsApp වෙත යැව්වා (විනාඩි 5ක් වලංගුයි).', false);
      return true;
    } catch (err) {
      console.error('WhatsApp OTP relay error:', err);
      setOtpStatus('WhatsApp relay එක සමඟ සම්බන්ධ වීමට නොහැකි විය.', true);
      return false;
    }
  }

  async function verifyWhatsappSignupOtp() {
    const input = document.getElementById('signupOtpInput');
    const entered = (input ? input.value : '').trim();
    if (!state.waOtpChallengeId) {
      setOtpStatus('පළමුව Send OTP click කර code එක ලබා ගන්න.', true);
      return false;
    }
    if (Date.now() > state.waOtpExpiresAt) {
      state.waOtpVerified = false;
      setOtpStatus('OTP එක කල් ඉකුත් වී ඇත. Resend click කරන්න.', true);
      return false;
    }
    if (!/^[0-9]{6}$/.test(entered)) {
      setOtpStatus('WhatsApp වෙත ලැබුණු ඉලක්කම් 6 OTP code එක ඇතුළත් කරන්න.', true);
      return false;
    }
    if (state.waOtpAttempts >= 5) {
      state.waOtpVerified = false;
      setOtpStatus('උත්සාහයන් වැඩියි. Resend click කර අලුත් code එකක් ගන්න.', true);
      return false;
    }
    state.waOtpAttempts += 1;

    if (state.waOtpExpectedCode && entered === state.waOtpExpectedCode) {
      state.waOtpVerified = true;
      setOtpStatus('WhatsApp OTP තහවුරු වුණා!', false);
      return true;
    }

    const verifyUrl = getOtpVerifyEndpoint();
    if (!verifyUrl) {
      state.waOtpVerified = false;
      setOtpStatus('OTP code එක වැරදියි හෝ කල් ඉකුත් වී ඇත.', true);
      return false;
    }

    try {
      const codeHash = await sha256Hex(state.waOtpChallengeId + ':' + state.waOtpPhone + ':' + entered);
      await fetch(verifyUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          event: 'VERIFY_SIGNUP_OTP',
          challengeId: state.waOtpChallengeId,
          phone: state.waOtpPhone,
          codeHash
        })
      });
      state.waOtpVerified = false;
      setOtpStatus('OTP code එක වැරදියි හෝ කල් ඉකුත් වී ඇත.', true);
      return false;
    } catch (_) {
      state.waOtpVerified = false;
      setOtpStatus('OTP code එක වැරදියි හෝ කල් ඉකුත් වී ඇත.', true);
      return false;
    }
  }

  async function postRelayNotification(payload) {
    const url = getWebhookUrl() || getWhatsappRelayUrl();
    if (!url) return;
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
    } catch (_) {}
  }

  function getOverrides(key) {
    return loadJson(key, {});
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
        { ...item, deleted: false, updatedAt: firebase.firestore.FieldValue.serverTimestamp() },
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
        { id, deleted: true, updatedAt: firebase.firestore.FieldValue.serverTimestamp() },
        { merge: true }
      );
    }
  }

  function subscribeLiveCatalog() {
    state.catalogUnsubscribes.forEach((u) => typeof u === 'function' && u());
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

  function navigateTo(pageName) {
    const validPages = ['home', 'shoots', 'buy', 'rent', 'prints', 'packages', 'profile', 'control-panel'];
    const target = validPages.includes(pageName) ? pageName : 'home';
    state.page = target;

    document.querySelectorAll('.page-view').forEach((sec) => sec.classList.toggle('active', sec.dataset.page === target));
    document.querySelectorAll('[data-nav-page]').forEach((link) => link.classList.toggle('active', link.dataset.navPage === target));
    document.getElementById('mobileNav')?.classList.remove('open');

    if (window.location.hash !== '#' + target) history.replaceState(null, '', '#' + target);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (target === 'profile') renderProfilePage();
    if (target === 'control-panel') syncAdminPanel();
  }

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem(STORAGE_KEYS.theme, state.theme);
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => btn.classList.toggle('active', btn.dataset.themeChoice === state.theme));
  }

  function applyLanguage(lang) {
    state.lang = lang === 'si' ? 'si' : 'en';
    localStorage.setItem(STORAGE_KEYS.lang, state.lang);
    document.querySelectorAll('[data-lang]').forEach((btn) => btn.classList.toggle('active', btn.dataset.lang === state.lang));
    const dict = (window.DRIO_TRANSLATIONS && window.DRIO_TRANSLATIONS[state.lang]) || {};
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      if (dict[el.dataset.i18n]) el.textContent = dict[el.dataset.i18n];
    });
  }

  function openModal(id) {
    document.getElementById(id)?.classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add('hidden');
  }

  function openBagDrawer() {
    renderBagDrawer();
    document.getElementById('bagBackdrop')?.classList.remove('hidden');
    const drawer = document.getElementById('bagDrawer');
    if (drawer) {
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
    }
  }

  function closeBagDrawer() {
    document.getElementById('bagBackdrop')?.classList.add('hidden');
    const drawer = document.getElementById('bagDrawer');
    if (drawer) {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
    }
  }

  function saveBag() {
    saveJson(STORAGE_KEYS.bag, state.bag);
    updateBagBadges();
  }

  function addItemToBag(item) {
    const existing = state.bag.find((x) => x.key === item.key);
    if (existing) existing.qty += item.qty || 1;
    else state.bag.push({ ...item, qty: item.qty || 1 });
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
    if (!state.bag.length) {
      emptyEl?.classList.remove('hidden');
      itemsContainer?.classList.add('hidden');
      return;
    }
    emptyEl?.classList.add('hidden');
    itemsContainer?.classList.remove('hidden');

    const buyItems = state.bag.filter((i) => i.type !== 'rent');
    const rentItems = state.bag.filter((i) => i.type === 'rent');

    const buySubtotal = buyItems.reduce((s, i) => s + (Number(i.priceLkr) || 0) * (Number(i.qty) || 1), 0);
    const rentSubtotal = rentItems.reduce(
      (s, i) => s + (Number(i.priceLkr) || 0) * (Number(i.qty) || 1) * Math.max(1, state.rentDays),
      0
    );

    const renderRow = (i, isRent) => `
      <div class="bag-item-row">
        <div>
          <strong>${escapeHtml(i.name)}</strong><br/>
          <small>${formatLkr(i.priceLkr)}${isRent ? `/day × ${state.rentDays}d` : ''} × ${i.qty}</small>
        </div>
        <div style="display:flex;gap:4px;align-items:center;">
          <button type="button" class="btn btn-outline btn-sm" data-dec-bag="${escapeHtml(i.key)}">-</button>
          <button type="button" class="btn btn-outline btn-sm" data-inc-bag="${escapeHtml(i.key)}">+</button>
          <button type="button" class="remove-item-btn" data-remove-bag="${escapeHtml(i.key)}">✕</button>
        </div>
      </div>`;

    const buyGroup = document.getElementById('bagBuyGroup');
    const buyList = document.getElementById('bagBuyList');
    if (buyGroup && buyList) {
      buyGroup.classList.toggle('hidden', buyItems.length === 0);
      const subEl = document.getElementById('bagBuySubtotal');
      if (subEl) subEl.textContent = formatLkr(buySubtotal);
      buyList.innerHTML = buyItems.map((i) => renderRow(i, false)).join('');
    }

    const rentGroup = document.getElementById('bagRentGroup');
    const rentList = document.getElementById('bagRentList');
    if (rentGroup && rentList) {
      rentGroup.classList.toggle('hidden', rentItems.length === 0);
      const lblEl = document.getElementById('bagRentDaysLabel');
      if (lblEl) lblEl.textContent = state.rentDays + (state.rentDays === 1 ? ' Day' : ' Days');
      const rSubEl = document.getElementById('bagRentSubtotal');
      if (rSubEl) rSubEl.textContent = formatLkr(rentSubtotal);
      rentList.innerHTML = rentItems.map((i) => renderRow(i, true)).join('');
    }

    document.getElementById('rentalIdSection')?.classList.toggle('hidden', rentItems.length === 0);
    const grandTotalEl = document.getElementById('bagGrandTotal');
    if (grandTotalEl) grandTotalEl.textContent = formatLkr(buySubtotal + rentSubtotal);
  }

  function renderPortfolio() {
    const grid = document.getElementById('portfolioGrid');
    if (!grid) return;
    const items = getGalleryItems().filter((it) => state.portfolioCategory === 'All' || it.category === state.portfolioCategory);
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
      return !q || [p.name, p.brand, p.specs, p.categoryLabel].some((v) => String(v || '').toLowerCase().includes(q));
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
      return !q || [p.name, p.brand, p.specs, p.categoryLabel].some((v) => String(v || '').toLowerCase().includes(q));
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
    const tyCfg = loadJson(STORAGE_KEYS.tyConfig, window.DRIO_THANKYOU_CONFIG || { creationFee: 600, sizes: [] });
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

    const setText = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    setText('tySummarySize', `${selected.label} (Rs. ${rate}/card)`);
    setText('tySummaryQty', String(qty));
    setText('tySummaryRate', `Rs. ${rate}`);
    setText('tySummaryCardsCost', formatLkr(cardsCost));
    setText('tySummaryTotal', formatLkr(cardsCost + fee));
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
      .map(
        (c) => `<article class="comment-card">
          <div class="comment-head"><strong>${escapeHtml(c.authorName || 'Client')}</strong><span>${'⭐'.repeat(Number(c.rating) || 5)}</span></div>
          <p>${escapeHtml(c.text || '')}</p>
        </article>`
      )
      .join('');
  }

  function fillProfileInputs() {
    const p = state.profileData || loadJson(STORAGE_KEYS.profileDraft, {}) || {};
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el && v !== undefined) el.value = v || '';
    };
    setVal('profileFullNameInput', p.fullName || (state.currentUser && state.currentUser.displayName) || '');
    setVal('profilePhoneInput', p.phone || '');
    setVal('profilePostalCodeInput', p.postalCode || '');
    setVal('profileAddressInput', p.address || '');
  }

  async function saveCustomerProfile(patch) {
    const draft = { ...(loadJson(STORAGE_KEYS.profileDraft, {}) || {}), ...(state.profileData || {}), ...patch };
    saveJson(STORAGE_KEYS.profileDraft, draft);
    state.profileData = draft;

    if (fb && state.currentUser) {
      await fb.db.collection('customers').doc(state.currentUser.uid).set(
        {
          uid: state.currentUser.uid,
          email: state.currentUser.email || '',
          fullName: draft.fullName || '',
          phone: draft.phone || '',
          postalCode: draft.postalCode || '',
          address: draft.address || '',
          role: state.isOwner ? 'owner' : 'customer',
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
    syncAuthUI();
  }

  function syncAuthUI() {
    const label = document.getElementById('authHeaderLabel');
    const goOwnerBtn = document.getElementById('goToOwnerControlBtn');
    const ownerEmailLabel = document.getElementById('ownerLoggedEmailLabel');

    if (state.currentUser) {
      const displayName =
        (state.profileData && state.profileData.fullName) ||
        state.currentUser.displayName ||
        state.currentUser.email ||
        'Profile';
      if (label) label.textContent = state.isOwner ? 'Owner' : displayName;
      if (goOwnerBtn) goOwnerBtn.classList.toggle('hidden', !state.isOwner);
      if (ownerEmailLabel) ownerEmailLabel.textContent = state.currentUser.email || OWNER_EMAIL;
      document.getElementById('authGuestView')?.classList.add('hidden');
      document.getElementById('authLoggedInView')?.classList.remove('hidden');
      const nameEl = document.getElementById('authProfileName');
      if (nameEl) nameEl.textContent = displayName;
      const idEl = document.getElementById('authProfileIdentifier');
      if (idEl) idEl.textContent = state.currentUser.email || '';
      const methodEl = document.getElementById('authProfileMethod');
      if (methodEl) methodEl.textContent = state.isOwner ? 'OWNER' : 'EMAIL/GOOGLE';
      const badgeEl = document.getElementById('authProfileApprovalBadge');
      if (badgeEl) badgeEl.textContent = state.isOwner ? 'Verified Owner' : 'Customer';
    } else {
      if (label) label.textContent = 'Account';
      if (goOwnerBtn) goOwnerBtn.classList.add('hidden');
      document.getElementById('authGuestView')?.classList.remove('hidden');
      document.getElementById('authLoggedInView')?.classList.add('hidden');
    }

    fillProfileInputs();
    syncAdminPanel();
    renderProfilePage();
  }

  function syncAdminPanel() {
    const gate = document.getElementById('adminPinGate');
    const panel = document.getElementById('adminPanelContent');
    const allowed = Boolean(state.currentUser && state.isOwner);
    gate?.classList.toggle('hidden', allowed);
    panel?.classList.toggle('hidden', !allowed);
    if (allowed) {
      renderAdminCustomers();
      renderAdminOrders();
      renderAdminLists();
      const whInput = document.getElementById('webhookUrlInput');
      if (whInput) whInput.value = getWebhookUrl();
    }
  }

  function renderAdminCustomers() {
    const tbody = document.getElementById('adminCustomersTbody');
    const countEl = document.getElementById('adminCustomerCount');
    if (countEl) countEl.textContent = String(state.customers.length);
    if (!tbody) return;
    tbody.innerHTML = state.customers
      .map(
        (c) => `<tr>
          <td>${escapeHtml(c.email || c.id)}</td>
          <td>${c.whatsappVerified ? 'WA-OTP' : 'ACCOUNT'}</td>
          <td><strong>${escapeHtml(c.fullName || c.email || c.id)}</strong><br/><small>${escapeHtml(c.address || '')}</small></td>
          <td>${escapeHtml(c.phone || '')}</td>
          <td>${escapeHtml(c.status || 'Active')}</td>
          <td>
            <button type="button" class="btn btn-outline btn-sm" data-cust-status="${escapeHtml(c.id)}" data-val="Approved">Approve</button>
            <button type="button" class="btn btn-outline btn-sm" data-cust-status="${escapeHtml(c.id)}" data-val="Banned">Ban</button>
          </td>
        </tr>`
      )
      .join('');
  }

  function getMergedOrders() {
    const map = new Map();
    (Array.isArray(state.orders) ? state.orders : []).forEach((o) => {
      if (o && o.id) map.set(o.id, o);
    });
    const localOrders = loadJson('drio_local_orders_v1', []);
    (Array.isArray(localOrders) ? localOrders : []).forEach((o) => {
      if (o && o.id && !map.has(o.id)) map.set(o.id, o);
    });
    return Array.from(map.values());
  }

  function renderAdminOrders() {
    const merged = getMergedOrders();
    const tbody = document.getElementById('adminOrdersTbody');
    const countEl = document.getElementById('adminOrderCount');
    if (countEl) countEl.textContent = String(merged.length);

    let buyTotal = 0;
    let rentTotal = 0;
    merged.forEach((o) => {
      const amt = Number(o.totalLkr) || 0;
      if (o.hasRental) rentTotal += amt;
      else buyTotal += amt;
    });
    const setText = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    setText('adminBuyIncome', formatLkr(buyTotal));
    setText('adminRentIncome', formatLkr(rentTotal));
    setText('adminTotalIncome', formatLkr(buyTotal + rentTotal));

    if (!tbody) return;
    tbody.innerHTML = merged
      .map((o) => {
        const photoBadge = o.framePhotoDataUrl
          ? `<div style="margin-top:6px;">
               <img src="${escapeHtml(o.framePhotoDataUrl)}" alt="Frame Photo" style="width:90px;height:90px;object-fit:cover;border-radius:8px;border:1px solid #334155;display:block;margin-bottom:4px;" />
               <a href="${escapeHtml(o.framePhotoDataUrl)}" download="${escapeHtml(o.framePhotoName || (o.id + '-frame.jpg'))}" class="btn btn-outline btn-sm" style="font-size:11px;padding:3px 8px;">⬇️ Download Photo</a>
             </div>`
          : (o.hasFramePhoto ? '<br/><small class="muted">🖼️ Frame Photo Attached (Not synced)</small>' : '');
        const itemsText = (o.items || []).map((i) => escapeHtml(i.name + ' ×' + (i.qty || 1))).join(', ');
        const timeText = o.createdAtIso ? escapeHtml(String(o.createdAtIso).slice(0, 16).replace('T', ' ')) : '-';
        return `<tr>
          <td>${timeText}</td>
          <td><strong>${escapeHtml(o.id)}</strong></td>
          <td>${o.hasRental ? 'Rental' : 'Order'}</td>
          <td><strong>${escapeHtml(o.customerName || '')}</strong><br/><small>${escapeHtml(o.customerPhone || '')}</small>${o.nic ? '<br/><small>NIC: ' + escapeHtml(o.nic) + '</small>' : ''}</td>
          <td>${itemsText}${photoBadge}</td>
          <td>${formatLkr(o.totalLkr)}</td>
          <td><span class="status-pill">${escapeHtml(o.status || 'Pending')}</span></td>
          <td style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Approved">Approve</button>
            <button type="button" class="btn btn-outline btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Dispatched">Dispatch</button>
            <button type="button" class="btn btn-outline btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Completed">Complete</button>
            <button type="button" class="btn btn-outline btn-sm" data-order-status="${escapeHtml(o.id)}" data-next-status="Cancelled">Cancel</button>
            <button type="button" class="btn btn-outline btn-sm" data-open-chat="${escapeHtml(o.id)}">Chat</button>
          </td>
        </tr>`;
      })
      .join('');
  }

  function renderAdminLists() {
    const renderManage = (id, items, editAttr, delAttr, subFn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML =
        items
          .map(
            (i) => `<div class="manage-row" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div><strong>${escapeHtml(i.title || i.name)}</strong> <small class="muted">${escapeHtml(subFn(i))}</small></div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-outline btn-sm" ${editAttr}="${escapeHtml(i.id)}">Edit</button>
                <button type="button" class="btn btn-outline btn-sm" ${delAttr}="${escapeHtml(i.id)}">Remove</button>
              </div>
            </div>`
          )
          .join('') || '<p class="muted">No items.</p>';
    };

    renderManage('adminGalleryList', getGalleryItems(), 'data-edit-gallery', 'data-del-gallery', (i) => i.category || 'Shoot');
    renderManage(
      'adminGearList',
      getGearItems(),
      'data-edit-gear',
      'data-del-gear',
      (i) => `Buy: ${formatLkr(i.buyPrice)} | Rent: ${formatLkr(i.rentPricePerDay)}/d`
    );
    renderManage('adminFramesList', getFrameItems(), 'data-edit-frame', 'data-del-frame', (i) => `${i.size || ''} • ${formatLkr(i.priceLkr)}`);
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
    if (!state.currentUser) {
      gate?.classList.remove('hidden');
      content?.classList.add('hidden');
      return;
    }
    gate?.classList.add('hidden');
    content?.classList.remove('hidden');

    const nameEl = document.getElementById('profilePageName');
    if (nameEl) nameEl.textContent = (state.profileData && state.profileData.fullName) || state.currentUser.displayName || state.currentUser.email;
    const metaEl = document.getElementById('profilePageMeta');
    if (metaEl) metaEl.textContent = `${state.currentUser.email || ''} • ${(state.profileData && state.profileData.phone) || ''}`;

    const allOrders = state.isOwner ? getMergedOrders() : getMergedOrders().filter((o) => !o.customerUid || o.customerUid === state.currentUser.uid || o.customerEmail === state.currentUser.email);
    const filtered = allOrders.filter((o) => state.darazTab === 'all' || normalizeOrderBucket(o.status) === state.darazTab);
    const html = filtered.length
      ? filtered
          .map(
            (o) => `<div class="order-card">
              <div class="order-head"><strong>#${escapeHtml(o.id.slice(0, 8))}</strong><span class="status-pill">${escapeHtml(o.status || 'Placed')}</span></div>
              <div class="order-meta">${formatLkr(o.totalLkr)} • ${escapeHtml(o.fulfillment || 'Pickup')}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
                <button type="button" class="btn btn-outline btn-sm" data-open-chat="${escapeHtml(o.id)}">Open Chat</button>
              </div>
            </div>`
          )
          .join('')
      : '<p class="muted">No orders in this tab.</p>';

    const list = document.getElementById('profilePageOrdersList');
    if (list) list.innerHTML = html;
  }

  function openOrderChat(orderId) {
    if (!fb || !state.currentUser) {
      alert('Live chat සඳහා පළමුව sign in වන්න.');
      openModal('authModal');
      return;
    }
    const chatRoomId = orderId || 'studio-support-' + state.currentUser.uid;
    state.activeChatOrderId = chatRoomId;
    const titleEl = document.getElementById('orderChatTitle');
    if (titleEl) titleEl.textContent = orderId ? 'Order #' + orderId.slice(0, 8) : 'Live Studio Support Chat';
    if (typeof state.chatUnsubscribe === 'function') state.chatUnsubscribe();
    const box = document.getElementById('orderChatMessages');
    if (box) box.innerHTML = '<p class="muted" style="text-align:center;">Loading messages...</p>';
    openModal('orderChatModal');

    state.chatUnsubscribe = fb.db
      .collection('orderChats')
      .doc(chatRoomId)
      .collection('messages')
      .orderBy('createdAt', 'asc')
      .limit(100)
      .onSnapshot(
        (snap) => {
          if (!box) return;
          if (snap.empty) {
            box.innerHTML = '<p class="muted" style="text-align:center;">No messages yet.</p>';
            return;
          }
          box.innerHTML = snap.docs
            .map((d) => {
              const m = d.data();
              const isMe = m.senderUid === state.currentUser.uid;
              return `<div class="chat-msg" style="margin-bottom:8px;padding:8px 12px;border-radius:10px;background:${isMe ? 'rgba(59,130,246,0.14)' : 'rgba(148,163,184,0.14)'};text-align:${isMe ? 'right' : 'left'};">
                <small style="opacity:0.75;display:block;"><strong>${escapeHtml(m.senderRole === 'owner' ? 'Studio Owner' : m.senderEmail || 'Customer')}</strong></small>
                ${m.text ? `<div>${escapeHtml(m.text)}</div>` : ''}
                ${m.imageDataUrl ? `<div style="margin-top:6px;"><img src="${escapeHtml(m.imageDataUrl)}" alt="Chat photo" style="max-width:180px;border-radius:8px;display:block;${isMe ? 'margin-left:auto;' : ''}" /><a href="${escapeHtml(m.imageDataUrl)}" download="chat-photo-${escapeHtml(d.id)}.jpg" style="font-size:11px;display:inline-block;margin-top:3px;">⬇️ Download</a></div>` : ''}
              </div>`;
            })
            .join('');
          box.scrollTop = box.scrollHeight;
        },
        (err) => {
          if (box) box.innerHTML = `<p style="color:#ef4444;text-align:center;">Chat error: ${escapeHtml(err.message || err)}</p>`;
        }
      );
  }

  function clearSubscriptions() {
    [state.ordersUnsubscribe, state.customersUnsubscribe, state.chatUnsubscribe].forEach((u) => typeof u === 'function' && u());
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
        state.profileData = doc.exists ? doc.data() : { email: state.currentUser.email, fullName: state.currentUser.displayName || '' };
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
      () => {}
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

  async function sendGoogleSignupWelcomeEmail(user, isNewUser) {
    if (!user || !user.email) return;
    const relayUrl = getWebhookUrl() || getWhatsappRelayUrl();
    if (!relayUrl) return;
    try {
      await fetch(relayUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'send_welcome_email',
          user: {
            name: user.displayName || user.email.split('@')[0],
            email: user.email,
            provider: 'google',
            isNewUser: Boolean(isNewUser),
            status: evaluateOwnerRole(user) ? 'owner' : 'customer'
          }
        })
      });
    } catch (_) {}
  }

  async function upsertGoogleCustomerDoc(user, isNewUser) {
    if (!fb || !user) return;
    const docRef = fb.db.collection('customers').doc(user.uid);
    let createdBefore = false;
    try {
      const snap = await docRef.get();
      createdBefore = snap.exists;
    } catch (_) {}

    await docRef.set(
      {
        uid: user.uid,
        email: user.email || '',
        fullName: user.displayName || '',
        provider: 'google',
        role: evaluateOwnerRole(user) ? 'owner' : 'customer',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      },
      { merge: true }
    );

    const shouldSendWelcome = Boolean(isNewUser) || !createdBefore;
    if (shouldSendWelcome) {
      await sendGoogleSignupWelcomeEmail(user, shouldSendWelcome);
      postRelayNotification({
        action: 'notify_signup',
        user: {
          name: user.displayName || user.email,
          email: user.email,
          provider: 'google',
          status: evaluateOwnerRole(user) ? 'owner' : 'pending'
        }
      });
    }
  }

  async function signInWithGoogle() {
    if (!fb || !firebase.auth.GoogleAuthProvider) return alert('Google Sign-In available නැහැ.');
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const cred = await fb.auth.signInWithPopup(provider);
      const isNew = Boolean(cred && cred.additionalUserInfo && cred.additionalUserInfo.isNewUser);
      await upsertGoogleCustomerDoc(cred.user, isNew);
      closeModal('authModal');
    } catch (err) {
      const code = (err && err.code) || '';
      if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request') {
        try {
          await fb.auth.signInWithRedirect(provider);
          return;
        } catch (redirErr) {
          alert(formatAuthError(redirErr, 'Google Sign-In redirect failed.'));
          return;
        }
      }
      alert(formatAuthError(err, 'Google Sign-In failed.'));
    }
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const navLink = e.target.closest('[data-nav-page]');
      if (navLink) {
        e.preventDefault();
        return navigateTo(navLink.dataset.navPage);
      }
      if (e.target.closest('#googleSignInBtn, [data-google-signin], .google-signin-btn')) {
        e.preventDefault();
        return signInWithGoogle();
      }

      const themeBtn = e.target.closest('[data-theme-choice]');
      if (themeBtn) return applyTheme(themeBtn.dataset.themeChoice);
      const langBtn = e.target.closest('[data-lang]');
      if (langBtn) return applyLanguage(langBtn.dataset.lang);

      const incBag = e.target.closest('[data-inc-bag]');
      if (incBag) {
        const it = state.bag.find((x) => x.key === incBag.dataset.incBag);
        if (it) {
          it.qty += 1;
          saveBag();
          renderBagDrawer();
        }
        return;
      }
      const decBag = e.target.closest('[data-dec-bag]');
      if (decBag) {
        const it = state.bag.find((x) => x.key === decBag.dataset.decBag);
        if (it) {
          it.qty -= 1;
          if (it.qty <= 0) state.bag = state.bag.filter((x) => x.key !== it.key);
          saveBag();
          renderBagDrawer();
        }
        return;
      }
      const removeBag = e.target.closest('[data-remove-bag]');
      if (removeBag) {
        state.bag = state.bag.filter((i) => i.key !== removeBag.dataset.removeBag);
        saveBag();
        renderBagDrawer();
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

      const delGallery = e.target.closest('[data-del-gallery]');
      if (delGallery)
        return removeCatalogItem('catalogGallery', STORAGE_KEYS.customGallery, 'drio_removed_gallery_v1', delGallery.dataset.delGallery).then(() => {
          renderPortfolio();
          renderAdminLists();
        });
      const delGear = e.target.closest('[data-del-gear]');
      if (delGear)
        return removeCatalogItem('catalogGear', STORAGE_KEYS.customGear, 'drio_removed_gear_v1', delGear.dataset.delGear).then(() => {
          renderBuyGrid();
          renderRentGrid();
          renderAdminLists();
        });
      const delFrame = e.target.closest('[data-del-frame]');
      if (delFrame)
        return removeCatalogItem('catalogFrames', STORAGE_KEYS.customFrames, 'drio_removed_frames_v1', delFrame.dataset.delFrame).then(() => {
          renderFramesGrid();
          renderAdminLists();
        });

      const editFrame = e.target.closest('[data-edit-frame]');
      if (editFrame) {
        const item = getFrameItems().find((x) => x.id === editFrame.dataset.editFrame);
        if (!item) return;
        const name = prompt('Frame Name:', item.name || '');
        if (name === null) return;
        const priceLkr = Number(prompt('Price (LKR):', String(item.priceLkr || 0)));
        if (Number.isNaN(priceLkr)) return;
        const patch = { name: name.trim(), priceLkr };
        saveItemEdit(STORAGE_KEYS.customFrames, 'drio_override_frames_v1', item.id, patch);
        upsertCatalogItem('catalogFrames', STORAGE_KEYS.customFrames, { ...item, ...patch }).catch(() => {});
        renderFramesGrid();
        renderAdminLists();
        return;
      }

      const editGear = e.target.closest('[data-edit-gear]');
      if (editGear) {
        const item = getGearItems().find((x) => x.id === editGear.dataset.editGear);
        if (!item) return;
        const name = prompt('Gear Name:', item.name || '');
        if (name === null) return;
        const buyPrice = Number(prompt('Buy Price (LKR):', String(item.buyPrice || 0)));
        const rentPricePerDay = Number(prompt('Rent Price / Day (LKR):', String(item.rentPricePerDay || 0)));
        if (Number.isNaN(buyPrice) || Number.isNaN(rentPricePerDay)) return;
        const patch = { name: name.trim(), buyPrice, rentPricePerDay, canBuy: buyPrice > 0, canRent: rentPricePerDay > 0 };
        saveItemEdit(STORAGE_KEYS.customGear, 'drio_override_gear_v1', item.id, patch);
        upsertCatalogItem('catalogGear', STORAGE_KEYS.customGear, { ...item, ...patch }).catch(() => {});
        renderBuyGrid();
        renderRentGrid();
        renderAdminLists();
        return;
      }

      const openChatBtn = e.target.closest('[data-open-chat]');
      if (openChatBtn) return openOrderChat(openChatBtn.dataset.openChat);

      const custStatusBtn = e.target.closest('[data-cust-status]');
      if (custStatusBtn && fb && state.isOwner) {
        const uid = custStatusBtn.dataset.custStatus;
        const status = custStatusBtn.dataset.val;
        fb.db.collection('customers').doc(uid).set({ status }, { merge: true }).catch(() => {});
        return;
      }

      const orderStatusBtn = e.target.closest('[data-order-status]');
      if (orderStatusBtn && state.isOwner) {
        const oid = orderStatusBtn.dataset.orderStatus;
        const nextStatus = orderStatusBtn.dataset.nextStatus;
        const localOrders = loadJson('drio_local_orders_v1', []);
        const updatedLocal = localOrders.map((o) => (o && o.id === oid ? { ...o, status: nextStatus } : o));
        saveJson('drio_local_orders_v1', updatedLocal);
        state.orders = state.orders.map((o) => (o && o.id === oid ? { ...o, status: nextStatus } : o));
        if (fb && fb.db) {
          fb.db.collection('orders').doc(oid).set({ status: nextStatus, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
        }
        renderAdminOrders();
        renderProfilePage();
        return;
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

    document.getElementById('restoreDefaultsBtn')?.addEventListener('click', () => {
      [
        'drio_removed_gallery_v1',
        'drio_removed_gear_v1',
        'drio_removed_frames_v1',
        'drio_override_gallery_v1',
        'drio_override_gear_v1',
        'drio_override_frames_v1'
      ].forEach((k) => localStorage.removeItem(k));
      renderPortfolio();
      renderBuyGrid();
      renderRentGrid();
      renderFramesGrid();
      renderAdminLists();
      alert('Default items restored.');
    });

    document.getElementById('openBagBtn')?.addEventListener('click', openBagDrawer);
    document.getElementById('floatingBagPill')?.addEventListener('click', openBagDrawer);
    document.getElementById('closeBagBtn')?.addEventListener('click', closeBagDrawer);
    document.getElementById('bagBackdrop')?.addEventListener('click', closeBagDrawer);
    document.getElementById('openAuthBtn')?.addEventListener('click', () => openModal('authModal'));
    document.getElementById('mobileAuthBtn')?.addEventListener('click', () => openModal('authModal'));
    document.getElementById('closeAuthModalBtn')?.addEventListener('click', () => closeModal('authModal'));
    document.getElementById('closeOrderChatBtn')?.addEventListener('click', () => closeModal('orderChatModal'));
    document.getElementById('goToOwnerControlBtn')?.addEventListener('click', () => {
      closeModal('authModal');
      navigateTo('control-panel');
    });

    document.getElementById('switchToSignupBtn')?.addEventListener('click', () => {
      document.getElementById('loginFlowPane')?.classList.add('hidden');
      document.getElementById('signupFlowPane')?.classList.remove('hidden');
      document.getElementById('smsStep1Box')?.classList.remove('hidden');
      document.getElementById('customerSignupForm')?.classList.add('hidden');
    });
    document.getElementById('switchToLoginBtn')?.addEventListener('click', () => {
      document.getElementById('signupFlowPane')?.classList.add('hidden');
      document.getElementById('loginFlowPane')?.classList.remove('hidden');
    });

    document.getElementById('sendSmsCodeBtn')?.addEventListener('click', () =>
      sendWhatsappSignupOtp(document.getElementById('signupLkPhoneInput')?.value.trim())
    );
    document.getElementById('resendOtpBtn')?.addEventListener('click', () =>
      sendWhatsappSignupOtp(document.getElementById('signupLkPhoneInput')?.value.trim() || state.waOtpPhone)
    );
    document.getElementById('changePhoneBtn')?.addEventListener('click', () => {
      document.getElementById('customerSignupForm')?.classList.add('hidden');
      document.getElementById('smsStep1Box')?.classList.remove('hidden');
    });

    document.getElementById('customerLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!fb) return alert('Firebase Auth initialized වී නැහැ.');
      const email = document.getElementById('loginIdentifierInput').value.trim();
      const pass = document.getElementById('loginPasswordInput').value;
      try {
        await fb.auth.signInWithEmailAndPassword(email, pass);
        closeModal('authModal');
      } catch (err) {
        alert(formatAuthError(err, 'Sign in failed.'));
      }
    });

    document.getElementById('customerSignupForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!fb) return alert('Firebase Auth initialized වී නැහැ.');
      const fullName = document.getElementById('signupFullName').value.trim();
      const email = document.getElementById('signupEmail').value.trim();
      const phone = (document.getElementById('signupLkPhoneInput')?.value || '').trim();
      const postalCode = (document.getElementById('signupPostalCode')?.value || '').trim();
      const address = (document.getElementById('signupAddress')?.value || '').trim();
      const pass = document.getElementById('signupPassword').value;

      const normalizedPhone = normalizeLkPhone(phone);

      try {
        const cred = await fb.auth.createUserWithEmailAndPassword(email, pass);
        const role = evaluateOwnerRole(cred.user) ? 'owner' : 'customer';
        await fb.db.collection('customers').doc(cred.user.uid).set({
          uid: cred.user.uid,
          fullName,
          email,
          phone,
          whatsappPhone: normalizedPhone,
          whatsappVerified: true,
          postalCode,
          address,
          role,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        postRelayNotification({
          action: 'notify_signup',
          user: { name: fullName, email, provider: 'whatsapp_otp', whatsapp: normalizedPhone, address, postalCode, status: role }
        });
        state.waOtpChallengeId = '';
        state.waOtpVerified = false;
        closeModal('authModal');
      } catch (err) {
        alert(formatAuthError(err, 'Sign up failed.'));
      }
    });

    const handleProfileSave = async (e) => {
      e.preventDefault();
      try {
        await saveCustomerProfile({
          fullName: (document.getElementById('profileFullNameInput')?.value || '').trim(),
          phone: (document.getElementById('profilePhoneInput')?.value || '').trim(),
          postalCode: (document.getElementById('profilePostalCodeInput')?.value || '').trim(),
          address: (document.getElementById('profileAddressInput')?.value || '').trim()
        });
        alert('Profile details save වුණා!');
      } catch (err) {
        alert('Profile save error: ' + (err && err.message ? err.message : err));
      }
    };
    document.getElementById('profileSaveForm')?.addEventListener('submit', handleProfileSave);
    document.getElementById('editProfileForm')?.addEventListener('submit', handleProfileSave);
    document.getElementById('saveProfileBtn')?.addEventListener('click', handleProfileSave);

    const signOutHandler = async () => {
      if (fb) await fb.auth.signOut();
      closeModal('authModal');
    };
    document.getElementById('customerSignOutBtn')?.addEventListener('click', signOutHandler);
    document.getElementById('profilePageLogoutBtn')?.addEventListener('click', signOutHandler);
    document.getElementById('adminSignOutBtn')?.addEventListener('click', signOutHandler);

    document.getElementById('quickAddFrameForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('newFrameName').value.trim();
      const size = document.getElementById('newFrameSize').value.trim();
      const priceLkr = Number(document.getElementById('newFramePrice').value) || 0;
      const finish = document.getElementById('newFrameFinish').value.trim();
      const imgUrl = document.getElementById('newFrameImage').value.trim();
      const item = {
        id: 'frame-' + Date.now(),
        name,
        size,
        priceLkr,
        finish: finish || 'Matte',
        image: state.newFrameDataUrl || imgUrl || 'assets/images/portfolio-portrait.jpg'
      };
      await upsertCatalogItem('catalogFrames', STORAGE_KEYS.customFrames, item);
      state.newFrameDataUrl = null;
      e.target.reset();
      renderFramesGrid();
      renderAdminLists();
    });

    document.getElementById('quickAddGearForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('newGearName').value.trim();
      const category = document.getElementById('newGearCategory').value;
      const brand = document.getElementById('newGearBrand').value.trim() || 'DRIO';
      const buyPrice = Number(document.getElementById('newGearBuyPrice').value) || 0;
      const rentPricePerDay = Number(document.getElementById('newGearRentPrice').value) || 0;
      const specs = document.getElementById('newGearSpecs').value.trim();
      const imgUrl = document.getElementById('newGearImage').value.trim();
      const item = {
        id: 'gear-' + Date.now(),
        name,
        category,
        categoryLabel: category,
        brand,
        buyPrice,
        rentPricePerDay,
        canBuy: buyPrice > 0,
        canRent: rentPricePerDay > 0,
        specs,
        image: state.newGearDataUrl || imgUrl || 'assets/images/gear-camera.jpg'
      };
      await upsertCatalogItem('catalogGear', STORAGE_KEYS.customGear, item);
      state.newGearDataUrl = null;
      e.target.reset();
      renderBuyGrid();
      renderRentGrid();
      renderAdminLists();
    });

    document.getElementById('orderChatImageInput')?.addEventListener('change', async (e) => {
      const file = e.target && e.target.files && e.target.files[0];
      if (!file) {
        state.chatImageDataUrl = null;
        return;
      }
      try {
        const dataUrl = await compressChatImage(file, 960, 0.65);
        state.chatImageDataUrl = dataUrl.length < 750000 ? dataUrl : null;
        if (!state.chatImageDataUrl) {
          alert('Photo එක Firestore limit එකට වඩා ලොකුයි. පොඩි photo එකක් තෝරන්න.');
        }
      } catch (_) {
        state.chatImageDataUrl = null;
      }
    });

    document.getElementById('orderChatForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!fb || !state.currentUser || !state.activeChatOrderId) return;
      const input = document.getElementById('orderChatInput');
      const imgInput = document.getElementById('orderChatImageInput');
      const text = input ? input.value.trim() : '';
      const imageDataUrl = state.chatImageDataUrl || '';
      if (!text && !imageDataUrl) return;
      const payload = {
        senderUid: state.currentUser.uid,
        senderEmail: state.currentUser.email || '',
        senderRole: state.isOwner ? 'owner' : 'customer',
        text,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      if (imageDataUrl) payload.imageDataUrl = imageDataUrl;
      await fb.db.collection('orderChats').doc(state.activeChatOrderId).collection('messages').add(payload);
      if (input) input.value = '';
      if (imgInput) imgInput.value = '';
      state.chatImageDataUrl = null;
    });


    document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (document.getElementById('adminEmailInput')?.value || '').trim().toLowerCase();
      const pin = (document.getElementById('adminPinInput')?.value || '').trim();
      const expectedPin = (cfg.ownerPin || localStorage.getItem('drio_owner_pin_v1') || '2026').trim();
      if (email !== OWNER_EMAIL) {
        alert('Owner Email එක වැරදියි. ' + OWNER_EMAIL + ' භාවිතා කරන්න.');
        return;
      }
      if (pin !== expectedPin) {
        alert('Studio PIN එක වැරදියි.');
        return;
      }
      if (fb && fb.auth && (!state.currentUser || (state.currentUser.email || '').toLowerCase() !== OWNER_EMAIL)) {
        await signInWithGoogle();
        return;
      }
      state.isOwner = true;
      syncAdminPanel();
      subscribeFirestoreData();
    });

    document.getElementById('profilePageOpenAuthBtn')?.addEventListener('click', () => openModal('authModal'));

    document.getElementById('saveWebhookBtn')?.addEventListener('click', () => {
      const val = document.getElementById('webhookUrlInput')?.value.trim() || '';
      localStorage.setItem(STORAGE_KEYS.webhook, val);
      const statusEl = document.getElementById('webhookStatusMsg');
      if (statusEl) statusEl.textContent = 'Saved locally.';
    });
  }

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
    fb.auth.getRedirectResult().then((res) => {
      if (res && res.user) {
        const isNew = Boolean(res.additionalUserInfo && res.additionalUserInfo.isNewUser);
        upsertGoogleCustomerDoc(res.user, isNew).catch(() => {});
        closeModal('authModal');
      }
    }).catch(() => {});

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
    getState: () => ({ page: state.page, lang: state.lang, isOwner: state.isOwner, signedIn: Boolean(state.currentUser) }),
    navigateTo,
    openBagDrawer,
    openOrderChat
  };
})();
