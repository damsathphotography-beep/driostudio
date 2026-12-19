(function () {
  'use strict';

  const STORAGE_KEYS = {
    CART: 'drio_cart_v1',
    LANG: 'drio_lang_v1',
    THEME: 'drio_theme_v1',
    WEBHOOK: 'drio_webhook_url_v1',
    ORDERS: 'drio_orders_v1',
    CUSTOMERS: 'drio_customers_v1',
    CURRENT_CUSTOMER: 'drio_current_customer_v1',
    CUSTOM_GEAR: 'drio_custom_gear_v1',
    CUSTOM_PORTFOLIO: 'drio_custom_portfolio_v1',
    CUSTOM_FRAMES: 'drio_custom_frames_v1',
    CUSTOM_COMMENTS: 'drio_custom_comments_v1',
    DELETED_IDS: 'drio_deleted_ids_v1',
    TY_OVERRIDES: 'drio_ty_overrides_v1',
    RENT_DATES: 'drio_rent_dates_v1'
  };

  const VALID_PAGES = ['home', 'shoots', 'buy', 'rent', 'prints', 'packages', 'profile', 'control-panel'];

  let firebaseApp = null;
  let firebaseAuth = null;
  let firestoreDb = null;

  function initFirebaseServices() {
    const cfg = window.DRIO_CONFIG?.firebaseConfig;
    if (!cfg || !cfg.apiKey || !window.firebase) return;
    try {
      firebaseApp = window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(cfg);
      firebaseAuth = window.firebase.auth();
      firestoreDb = window.firebase.firestore();
    } catch (err) {
      console.warn('Firebase init notice:', err);
    }
  }

  async function syncRecordToFirestore(collectionName, docId, data) {
    if (!firestoreDb || !docId) return;
    try {
      await firestoreDb.collection(collectionName).doc(String(docId)).set(
        {
          ...data,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
    } catch (err) {
      console.warn(`Firestore ${collectionName} sync skipped:`, err);
    }
  }

  async function deleteDocFromFirestore(collectionName, docId) {
    if (!firestoreDb || !docId) return;
    try {
      await firestoreDb.collection(collectionName).doc(String(docId)).delete();
    } catch (err) {
      console.warn(`Firestore ${collectionName} delete skipped:`, err);
    }
  }

  function toGreenApiChatId(phoneOrWa) {
    const digits = String(phoneOrWa || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('94')) return `${digits}@c.us`;
    if (digits.startsWith('0') && digits.length === 10) return `94${digits.slice(1)}@c.us`;
    return `${digits}@c.us`;
  }

  async function sendGreenApiWhatsApp(chatId, message) {
    const g = window.DRIO_CONFIG?.greenApi;
    const instanceId = String(g?.idInstance || '710722856019').trim();
    const tokenInstance = String(g?.apiTokenInstance || '9c298913e5c74987acb1a2a0ceb35b3517bc7d38f7994b8692').trim();
    if (!instanceId || !tokenInstance || !chatId) {
      showToast('WhatsApp config missing (instance/token).');
      return false;
    }
    const baseUrl = String(g?.apiBaseUrl || 'https://api.green-api.com').replace(/\/+$/, '');
    const endpoint = `${baseUrl}/waInstance${instanceId}/sendMessage/${tokenInstance}`;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, message })
      });
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!res.ok || (data && data.error)) {
        const errMsg = data?.message || data?.error || `HTTP ${res.status}`;
        console.warn('Green-API sendMessage error:', res.status, data);
        showToast(`WhatsApp send failed: ${errMsg}`);
        return false;
      }
      return true;
    } catch (err) {
      console.warn('Green-API network/CORS error:', err);
      showToast('WhatsApp request blocked/failed. Check Green-API instance & status.');
      return false;
    }
  }

  const formatLocalISO = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const todayISO = () => formatLocalISO(new Date());

  const addDaysISO = (baseIso, days) => {
    const [y, m, day] = baseIso.split('-').map(Number);
    const d = new Date(y, m - 1, day + days);
    return formatLocalISO(d);
  };

  const state = {
    activePage: 'home',
    lang: localStorage.getItem(STORAGE_KEYS.LANG) || 'en',
    theme: localStorage.getItem(STORAGE_KEYS.THEME) || 'light',
    portfolioCategory: 'All',
    buyCategory: 'all',
    buySearch: '',
    rentCategory: 'all',
    rentSearch: '',
    printsTab: 'both',
    thankYou: {
      sizeId: '5x7',
      qty: 100,
      notes: ''
    },
    signupProvider: 'SMS',
    pendingSmsOtp: '',
    pendingSmsPhone: '',
    pendingCheckoutIdPhoto: '',
    pendingSocialAvatar: '',
    pendingPhotoUpload: '',
    pendingGearUpload: '',
    pendingFrameUpload: '',
    pendingCommentMedia: null,
    pendingFrameOrderPhoto: '',
    darazOrderTab: 'all',
    cart: safeJsonParse(localStorage.getItem(STORAGE_KEYS.CART), []),
    orders: safeJsonParse(localStorage.getItem(STORAGE_KEYS.ORDERS), []),
    customers: safeJsonParse(localStorage.getItem(STORAGE_KEYS.CUSTOMERS), []),
    currentCustomer: safeJsonParse(localStorage.getItem(STORAGE_KEYS.CURRENT_CUSTOMER), null),
    customGear: safeJsonParse(localStorage.getItem(STORAGE_KEYS.CUSTOM_GEAR), []),
    customPortfolio: safeJsonParse(localStorage.getItem(STORAGE_KEYS.CUSTOM_PORTFOLIO), []),
    customFrames: safeJsonParse(localStorage.getItem(STORAGE_KEYS.CUSTOM_FRAMES), []),
    customComments: safeJsonParse(localStorage.getItem(STORAGE_KEYS.CUSTOM_COMMENTS), []),
    deletedIds: safeJsonParse(localStorage.getItem(STORAGE_KEYS.DELETED_IDS), {
      portfolio: [],
      products: [],
      frames: [],
      comments: []
    }),
    tyOverrides: safeJsonParse(localStorage.getItem(STORAGE_KEYS.TY_OVERRIDES), null),
    rentDates: safeJsonParse(localStorage.getItem(STORAGE_KEYS.RENT_DATES), {
      start: todayISO(),
      end: addDaysISO(todayISO(), 1)
    }),
    adminUnlocked: false,
    activeChatOrderId: '',
    activeChatRole: 'customer',
    chatUnsubscribe: null
  };

  const ORDER_STATUS_STEPS = ['Placed', 'Confirming', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];

  function stripHeavyMediaForStorage(list) {
    return (list || []).slice(0, 200).map((c) => {
      if (!c) return c;
      const copy = { ...c };
      if (typeof copy.avatarPhoto === 'string' && copy.avatarPhoto.startsWith('data:')) {
        copy.avatarPhoto = '';
      }
      if (typeof copy.idPhoto === 'string' && copy.idPhoto.startsWith('data:')) {
        copy.idPhoto = '';
      }
      return copy;
    });
  }

  function safeJsonParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatLkr(amount) {
    return `LKR ${Number(amount || 0).toLocaleString('en-LK')}`;
  }

  function isOwnerEmail(email) {
    const expected = (window.DRIO_CONFIG.ownerEmail || window.DRIO_CONFIG.email || '').trim().toLowerCase();
    return Boolean(expected && String(email || '').trim().toLowerCase() === expected);
  }

  function getWebhookUrl() {
    const saved = (localStorage.getItem(STORAGE_KEYS.WEBHOOK) || '').trim();
    return saved || (window.DRIO_CONFIG.googleSheetWebhookUrl || '').trim();
  }

  function getThankYouConfig() {
    const base = window.DRIO_THANKYOU_CONFIG || {
      creationFee: 600,
      sizes: [
        { id: '5x7', label: '5 x 7 Inches', pricePerCard: 70, badge: 'Popular' },
        { id: '6x8', label: '6 x 8 Inches', pricePerCard: 80, badge: 'Large' }
      ]
    };
    if (!state.tyOverrides) return base;
    return {
      creationFee: Number(state.tyOverrides.creationFee ?? base.creationFee),
      sizes: [
        { ...base.sizes[0], pricePerCard: Number(state.tyOverrides.price5x7 ?? 70) },
        { ...base.sizes[1], pricePerCard: Number(state.tyOverrides.price6x8 ?? 80) }
      ]
    };
  }

  function getAllPortfolio() {
    const deleted = new Set(state.deletedIds.portfolio || []);
    return [...state.customPortfolio, ...(window.DRIO_PORTFOLIO || [])].filter((i) => !deleted.has(i.id));
  }

  function getAllProducts() {
    const deleted = new Set(state.deletedIds.products || []);
    return [...state.customGear, ...(window.DRIO_PRODUCTS || [])].filter((i) => !deleted.has(i.id));
  }

  function getAllFrames() {
    const deleted = new Set(state.deletedIds.frames || []);
    return [...state.customFrames, ...(window.DRIO_FRAMES || [])].filter((i) => !deleted.has(i.id));
  }

  function getAllComments() {
    const deleted = new Set(state.deletedIds.comments || []);
    return [...state.customComments, ...(window.DRIO_INITIAL_COMMENTS || [])].filter((i) => !deleted.has(i.id));
  }

  function getRentDays() {
    const start = new Date(state.rentDates.start + 'T00:00:00');
    const end = new Date(state.rentDates.end + 'T00:00:00');
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
    const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff);
  }

  function showToast(message) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 1800);
  }

  function generateOrderId(prefix = 'DRIO') {
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${ymd}-${rand}`;
  }

  function compressImageFile(file, maxWidth = 900, quality = 0.78) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file selected'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function readVideoFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No video'));
      if (file.size <= 2.2 * 1024 * 1024) {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read video'));
        reader.onload = () => resolve({ src: reader.result, persisted: true });
        reader.readAsDataURL(file);
      } else {
        resolve({ src: URL.createObjectURL(file), persisted: false });
      }
    });
  }

  function setupDropzone(dropzoneId, inputId, onFile) {
    const zone = document.getElementById(dropzoneId);
    const input = document.getElementById(inputId);
    if (!zone || !input) return;

    ['dragenter', 'dragover'].forEach((evtName) => {
      zone.addEventListener(evtName, (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach((evtName) => {
      zone.addEventListener(evtName, (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
      });
    });

    zone.addEventListener('drop', (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) onFile(file);
    });

    input.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) onFile(file);
    });
  }

  /* ==================== SEPARATE PAGE ROUTING ==================== */
  function navigateToPage(page, updateHash = true) {
    const target = VALID_PAGES.includes(page) ? page : 'home';
    state.activePage = target;

    document.querySelectorAll('.page-view').forEach((view) => {
      view.classList.toggle('active', view.dataset.page === target);
    });

    document.querySelectorAll('[data-nav-page]').forEach((link) => {
      link.classList.toggle('active', link.dataset.navPage === target);
    });

    document.getElementById('mobileNav').classList.remove('open');

    if (target === 'profile') {
      renderProfilePage();
    }
    if (target === 'control-panel') {
      document.getElementById('webhookUrlInput').value = getWebhookUrl();
      renderAdminCustomers();
      renderAdminOrders();
      renderAdminCatalogLists();
    }

    if (updateHash && window.location.hash !== `#${target}`) {
      history.pushState(null, '', `#${target}`);
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function resolveInitialPage() {
    const rawHash = (window.location.hash || '').replace('#', '').trim().toLowerCase();
    return VALID_PAGES.includes(rawHash) ? rawHash : 'home';
  }

  /* ==================== THEME & BILINGUAL TRANSLATIONS ==================== */
  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    state.theme = resolved;
    localStorage.setItem(STORAGE_KEYS.THEME, resolved);
    document.documentElement.setAttribute('data-theme', resolved);
    document.querySelectorAll('.theme-btn').forEach((btn) => {
      const isActive = btn.dataset.themeChoice === resolved;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  function applyLanguage(lang) {
    state.lang = lang;
    localStorage.setItem(STORAGE_KEYS.LANG, lang);
    const dict = window.DRIO_TRANSLATIONS[lang] || window.DRIO_TRANSLATIONS.en;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key]) el.setAttribute('placeholder', dict[key]);
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
  }

  /* ==================== PORTFOLIO & CLIENT REVIEWS ==================== */
  function renderPortfolio() {
    const grid = document.getElementById('portfolioGrid');
    const items = getAllPortfolio().filter((item) => {
      return state.portfolioCategory === 'All' || item.category === state.portfolioCategory;
    });

    if (!items.length) {
      grid.innerHTML = `<p class="section-subtitle">No photos in this category yet.</p>`;
      return;
    }

    grid.innerHTML = items
      .map(
        (item) => `
        <article class="portfolio-card" data-shot-id="${escapeHtml(item.id)}" tabindex="0">
          <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />
          <div class="portfolio-card-body">
            <span class="portfolio-tag">${escapeHtml(item.category)}</span>
            <h3>${escapeHtml(item.title)}</h3>
            <div class="portfolio-card-meta">${escapeHtml(item.location)} • ${escapeHtml(item.camera)}</div>
          </div>
        </article>
      `
      )
      .join('');
  }

  function openLightbox(shotId) {
    const shot = getAllPortfolio().find((s) => s.id === shotId);
    if (!shot) return;
    document.getElementById('lightboxImg').src = shot.image;
    document.getElementById('lightboxImg').alt = shot.title;
    document.getElementById('lightboxCategory').textContent = shot.category;
    document.getElementById('lightboxTitle').textContent = shot.title;
    document.getElementById('lightboxMeta').textContent = `${shot.location} • ${shot.camera}`;
    document.getElementById('lightboxDesc').textContent = shot.description || '';
    document.getElementById('lightboxBookBtn').dataset.shootType = shot.category;
    document.getElementById('lightboxModal').classList.remove('hidden');
  }

  function renderComments() {
    const feed = document.getElementById('commentsFeed');
    const comments = getAllComments();
    if (!comments.length) {
      feed.innerHTML = `<p class="section-subtitle">No reviews yet. Be the first to share a photo or video!</p>`;
      return;
    }

    feed.innerHTML = comments
      .map((c) => {
        const stars = '⭐'.repeat(Math.min(5, Math.max(1, Number(c.rating || 5))));
        const avatarHtml = c.authorAvatar
          ? `<img src="${escapeHtml(c.authorAvatar)}" alt="" class="comment-avatar" />`
          : '';
        let mediaHtml = '';
        if (c.mediaSrc) {
          if (c.mediaType === 'video') {
            mediaHtml = `<video src="${escapeHtml(c.mediaSrc)}" controls playsinline class="comment-media"></video>`;
          } else {
            mediaHtml = `<img src="${escapeHtml(c.mediaSrc)}" alt="Review media" class="comment-media" loading="lazy" />`;
          }
        }
        return `
          <article class="comment-card">
            <div class="comment-card-head">
              <div class="comment-author">
                ${avatarHtml}
                <div>
                  <strong>${escapeHtml(c.authorName)}</strong>
                  <small>${escapeHtml(c.createdAt || '')}</small>
                </div>
              </div>
              <span class="comment-stars">${stars}</span>
            </div>
            <p>${escapeHtml(c.text)}</p>
            ${mediaHtml}
          </article>
        `;
      })
      .join('');
  }

  /* ==================== SEPARATE BUY & RENT GEAR GRIDS ==================== */
  function filterProductsFor(mode, category, searchText) {
    const q = searchText.trim().toLowerCase();
    return getAllProducts().filter((p) => {
      if (mode === 'buy' && !p.canBuy) return false;
      if (mode === 'rent' && !p.canRent) return false;
      if (category !== 'all' && p.category !== category) return false;
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.categoryLabel} ${p.specs}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderBuyGear() {
    const grid = document.getElementById('buyGrid');
    const filtered = filterProductsFor('buy', state.buyCategory, state.buySearch);

    if (!filtered.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:2.5rem;color:var(--text-muted);">No buy items matched your filter.</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((p) => {
        const buyInCart = getCartQty(p.id, 'buy');
        return `
        <article class="gear-card">
          <div class="gear-media">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" loading="lazy" />
            <div class="gear-badges">
              <span class="badge-pill badge-cat">${escapeHtml(p.categoryLabel)}</span>
              ${p.badge ? `<span class="badge-pill badge-highlight">${escapeHtml(p.badge)}</span>` : ''}
            </div>
          </div>
          <div class="gear-body">
            <span class="gear-brand">${escapeHtml(p.brand)}</span>
            <h3 class="gear-title">${escapeHtml(p.name)}</h3>
            <p class="gear-specs">${escapeHtml(p.specs)}</p>
            <div class="gear-pricing">
              <div class="price-row">
                <span class="price-label buy">BUY PRICE</span>
                <span class="price-val">${formatLkr(p.buyPrice)}</span>
              </div>
            </div>
            <div class="gear-actions single-col">
              <button type="button" class="action-btn action-buy" data-add-id="${escapeHtml(p.id)}" data-add-mode="buy">
                ${buyInCart ? `+ Buy (${buyInCart} added)` : '+ Add to Order'}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join('');
  }

  function renderRentGear() {
    const grid = document.getElementById('rentGrid');
    const days = getRentDays();
    const filtered = filterProductsFor('rent', state.rentCategory, state.rentSearch);

    if (!filtered.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:2.5rem;color:var(--text-muted);">No rental gear matched your filter.</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((p) => {
        const rentInCart = getCartQty(p.id, 'rent');
        return `
        <article class="gear-card">
          <div class="gear-media">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" loading="lazy" />
            <div class="gear-badges">
              <span class="badge-pill badge-cat">${escapeHtml(p.categoryLabel)}</span>
              ${p.badge ? `<span class="badge-pill badge-highlight">${escapeHtml(p.badge)}</span>` : ''}
            </div>
          </div>
          <div class="gear-body">
            <span class="gear-brand">${escapeHtml(p.brand)}</span>
            <h3 class="gear-title">${escapeHtml(p.name)}</h3>
            <p class="gear-specs">${escapeHtml(p.specs)}</p>
            <div class="gear-pricing">
              <div class="price-row">
                <span class="price-label rent">1 DAY RATE</span>
                <span class="price-val">${formatLkr(p.rentPricePerDay)}</span>
              </div>
              <div class="price-row">
                <span class="price-label rent">3 DAYS RATE</span>
                <span class="price-val">${formatLkr(p.rentPricePerDay * 3)}</span>
              </div>
              ${
                days !== 1 && days !== 3
                  ? `<div class="price-row">
                      <span class="price-label rent">${days} DAYS TOTAL</span>
                      <span class="price-val">${formatLkr(p.rentPricePerDay * days)}</span>
                    </div>`
                  : ''
              }
            </div>
            <div class="gear-actions single-col">
              <button type="button" class="action-btn action-rent" data-add-id="${escapeHtml(p.id)}" data-add-mode="rent">
                ${rentInCart ? `+ Rent (${rentInCart} • ${days}d)` : `+ Reserve for ${days} ${days === 1 ? 'Day' : 'Days'}`}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join('');
  }

  /* ==================== THANK YOU CARDS & PHOTO FRAMES ==================== */
  function calculateThankYouTotals() {
    const cfg = getThankYouConfig();
    const qty = Math.max(1, parseInt(state.thankYou.qty, 10) || 0);
    const sizeObj = cfg.sizes.find((s) => s.id === state.thankYou.sizeId) || cfg.sizes[0];
    const rate = Number(sizeObj.pricePerCard || 70);
    const cardsCost = qty * rate;
    const creationFee = Number(cfg.creationFee || 600);
    const total = cardsCost + creationFee;
    return { qty, rate, cardsCost, creationFee, total, sizeObj };
  }

  function renderThankYouSizeButtons() {
    const cfg = getThankYouConfig();
    const container = document.getElementById('tySizeOptions');
    container.innerHTML = cfg.sizes
      .map((s) => {
        const active = s.id === state.thankYou.sizeId ? 'active' : '';
        return `
          <button type="button" class="size-option-card ${active}" data-ty-size="${escapeHtml(s.id)}">
            <span class="size-badge">${escapeHtml(s.badge || 'Standard')}</span>
            <strong>${escapeHtml(s.label)}</strong>
            <span class="size-price">Rs. ${Number(s.pricePerCard)} <small>/ card</small></span>
          </button>`;
      })
      .join('');

    const badge = document.querySelector('.creation-badge');
    if (badge) badge.textContent = `Creation Fee: + Rs. ${cfg.creationFee}`;
    const descP = document.querySelector('.thankyou-header p');
    if (descP) {
      descP.innerHTML = `Custom artwork design fee of <strong>Rs. ${cfg.creationFee}</strong> is included once per order.`;
    }
  }

  function updateThankYouSummaryUI() {
    const calc = calculateThankYouTotals();
    document.getElementById('tySummarySize').textContent = `${calc.sizeObj.label} (Rs. ${calc.rate}/card)`;
    document.getElementById('tySummaryQty').textContent = calc.qty;
    document.getElementById('tySummaryRate').textContent = `Rs. ${calc.rate}`;
    document.getElementById('tySummaryCardsCost').textContent = formatLkr(calc.cardsCost);

    const creationEl = document.querySelector('#thankYouBuilderBlock .ty-breakdown-rows .ty-row:nth-child(3) strong');
    if (creationEl) creationEl.textContent = `+ LKR ${calc.creationFee.toLocaleString('en-LK')}`;

    document.getElementById('tySummaryTotal').textContent = formatLkr(calc.total);
  }

  function addThankYouCardsToBag(openDrawerImmediately = false) {
    const rawQty = parseInt(document.getElementById('tyCardQtyInput').value, 10);
    if (!rawQty || rawQty < 1) {
      showToast('Please enter how many Thank You Cards you need (at least 1).');
      document.getElementById('tyCardQtyInput').focus();
      return;
    }

    state.thankYou.qty = rawQty;
    state.thankYou.notes = document.getElementById('tyCardNotesInput').value.trim();
    const calc = calculateThankYouTotals();
    const sizeLabel = calc.sizeObj.id;
    const noteSuffix = state.thankYou.notes ? ` — Note: ${state.thankYou.notes}` : '';

    const customName = `Thank You Cards (${sizeLabel}) — ${calc.qty} pcs @ Rs. ${calc.rate} + Rs. ${calc.creationFee} Creation${noteSuffix}`;
    const customId = `ty-${sizeLabel}-${calc.qty}-${Date.now()}`;

    state.cart.push({
      productId: customId,
      mode: 'buy',
      qty: 1,
      customItem: {
        name: customName,
        unitPrice: calc.total,
        shortLabel: `Thank You Cards (${sizeLabel}) × ${calc.qty} + Rs. ${calc.creationFee} Creation`
      }
    });

    saveCart();
    renderBag();
    showToast(`Added ${calc.qty} Thank You Cards (${sizeLabel}) — ${formatLkr(calc.total)} to Order!`);

    if (openDrawerImmediately) {
      openBagDrawer();
    }
  }

  function renderFrames() {
    const grid = document.getElementById('framesGrid');
    const frames = getAllFrames();

    if (!frames.length) {
      grid.innerHTML = `<p class="section-subtitle">No photo frames listed currently.</p>`;
      return;
    }

    grid.innerHTML = frames
      .map(
        (f) => `
        <article class="gear-card">
          <div class="gear-media">
            <img src="${escapeHtml(f.image)}" alt="${escapeHtml(f.name)}" loading="lazy" />
            <div class="gear-badges">
              <span class="badge-pill badge-cat">${escapeHtml(f.size)}</span>
              ${f.badge ? `<span class="badge-pill badge-highlight">${escapeHtml(f.badge)}</span>` : ''}
            </div>
          </div>
          <div class="gear-body">
            <span class="gear-brand">DRIO FRAME LAB</span>
            <h3 class="gear-title">${escapeHtml(f.name)}</h3>
            <p class="gear-specs">${escapeHtml(f.finish)}</p>
            <div class="gear-pricing">
              <div class="price-row">
                <span class="price-label buy">FRAME PRICE</span>
                <span class="price-val">${formatLkr(f.priceLkr)}</span>
              </div>
            </div>
            <div class="gear-actions single-col">
              <button type="button" class="action-btn action-buy" data-add-frame="${escapeHtml(f.id)}">
                + Add Frame to Order
              </button>
            </div>
          </div>
        </article>
      `
      )
      .join('');
  }

  function addFrameToBag(frameId) {
    const frame = getAllFrames().find((f) => f.id === frameId);
    if (!frame) return;

    const existing = state.cart.find((i) => i.productId === frame.id && i.mode === 'buy');
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        productId: frame.id,
        mode: 'buy',
        qty: 1,
        customItem: {
          name: frame.name,
          unitPrice: frame.priceLkr,
          shortLabel: frame.name
        }
      });
    }
    saveCart();
    renderBag();
    showToast(`Added "${frame.name}" to Order`);
  }

  function applyPrintsSubTab(tab) {
    state.printsTab = tab;
    document.querySelectorAll('#printsTabSwitch .pill-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.printsTab === tab);
    });
    const tyBlock = document.getElementById('thankYouBuilderBlock');
    const frBlock = document.getElementById('photoFramesBlock');
    if (tab === 'thankyou') {
      tyBlock.classList.remove('hidden');
      frBlock.classList.add('hidden');
    } else if (tab === 'frames') {
      tyBlock.classList.add('hidden');
      frBlock.classList.remove('hidden');
    } else {
      tyBlock.classList.remove('hidden');
      frBlock.classList.remove('hidden');
    }
  }

  /* ==================== PACKAGES RENDERING ==================== */
  function renderPackages() {
    const grid = document.getElementById('packagesGrid');
    grid.innerHTML = (window.DRIO_PACKAGES || [])
      .map(
        (pkg) => `
        <article class="package-card">
          <span class="package-tag">${escapeHtml(pkg.tag)}</span>
          <h3>${escapeHtml(pkg.name)}</h3>
          <div class="package-price">${formatLkr(pkg.priceLkr)}</div>
          <ul class="package-features">
            ${pkg.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
          <button
            type="button"
            class="btn btn-outline btn-full book-pkg-btn"
            data-pkg-name="${escapeHtml(pkg.name)}"
            data-pkg-price="${pkg.priceLkr}"
          >
            Book This Package
          </button>
        </article>
      `
      )
      .join('');
  }

  /* ==================== SMART CUSTOMER SIGN UP, LOGIN & PROFILE ==================== */
  function normalizeLkPhone(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('94') && digits.length >= 11) return `+${digits}`;
    if (digits.startsWith('0') && digits.length === 10) return `+94${digits.slice(1)}`;
    if (digits.length === 9) return `+94${digits}`;
    return `+94${digits}`;
  }

  function renderSmartAccountChooser() {
    const provider = state.signupProvider;
    const listEl = document.getElementById('rememberedAccountsList');
    const titleEl = document.getElementById('chooserTitle');
    const quickInput = document.getElementById('socialEmailOrFbInput');

    if (provider === 'Facebook') {
      titleEl.textContent = 'Choose a Facebook Account:';
      quickInput.placeholder = 'Enter Facebook Name or Email (e.g. nimal@gmail.com)';
    } else {
      titleEl.textContent = 'Choose a Google Account:';
      quickInput.placeholder = 'Enter your Google email (e.g. kasun@gmail.com)';
    }

    const matching = state.customers.filter((c) => c.signupMethod === provider);
    if (matching.length) {
      listEl.innerHTML = matching
        .map(
          (c) => `
          <button type="button" class="remembered-account-chip" data-pick-cust="${escapeHtml(c.customerId)}">
            <span><strong>${escapeHtml(c.fullName)}</strong> <small>${escapeHtml(c.email || c.contactIdentifier)}</small></span>
            <span>Continue →</span>
          </button>`
        )
        .join('');
    } else {
      listEl.innerHTML = `<small style="color:var(--text-muted);">Enter your ${escapeHtml(provider)} details below to sign up quickly.</small>`;
    }

    const loginBox = document.getElementById('quickLoginAccountsBox');
    const loginList = document.getElementById('quickLoginAccountsList');
    if (state.customers.length) {
      loginBox.classList.remove('hidden');
      loginList.innerHTML = state.customers
        .slice(0, 5)
        .map(
          (c) => `
          <button type="button" class="remembered-account-chip" data-quick-login="${escapeHtml(c.customerId)}">
            <span><strong>${escapeHtml(c.fullName)}</strong> <small>(${escapeHtml(c.signupMethod)}: ${escapeHtml(c.email || c.phone || c.contactIdentifier)})</small></span>
            <span>Log In →</span>
          </button>`
        )
        .join('');
    } else {
      loginBox.classList.add('hidden');
    }
  }

  function sendSmsVerificationCode() {
    const rawPhone = document.getElementById('signupLkPhoneInput').value.trim();
    const termsChecked = document.getElementById('signupTermsCheck').checked;
    const digits = rawPhone.replace(/\D/g, '');

    if (digits.length < 9) {
      showToast('Please enter a valid Sri Lankan phone number.');
      document.getElementById('signupLkPhoneInput').focus();
      return;
    }
    if (!termsChecked) {
      showToast('Please agree to the Terms of Use and Privacy Policy.');
      return;
    }

    const formattedPhone = normalizeLkPhone(rawPhone);
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    state.pendingSmsOtp = otp;
    state.pendingSmsPhone = formattedPhone;

    const chatId = toGreenApiChatId(formattedPhone);
    sendGreenApiWhatsApp(
      chatId,
      `DRIO Studio verification code: ${otp}`
    ).then((sent) => {
      if (sent) {
        showToast(`WhatsApp OTP sent to ${formattedPhone}`);
      }
    });

    document.getElementById('smsStep1Box').classList.add('hidden');
    document.getElementById('customerSignupForm').classList.remove('hidden');
    document.getElementById('otpTargetPhone').textContent = formattedPhone;
    document.getElementById('otpDemoHint').textContent = '';
    document.getElementById('signupOtpInput').value = '';
    document.getElementById('signupOtpInput').focus();
    showToast(`Sending WhatsApp code to ${formattedPhone}...`);
  }

  function syncCustomerToUI() {
    if (state.currentCustomer) {
      const updated = state.customers.find((c) => c.customerId === state.currentCustomer.customerId);
      if (updated) {
        state.currentCustomer = updated;
        localStorage.setItem(STORAGE_KEYS.CURRENT_CUSTOMER, JSON.stringify(updated));
      }
    }

    const c = state.currentCustomer;
    const headerLabel = document.getElementById('authHeaderLabel');
    const headerAvatar = document.getElementById('headerProfileAvatar');
    const headerEmoji = document.getElementById('headerProfileEmoji');
    const loggedView = document.getElementById('authLoggedInView');
    const guestView = document.getElementById('authGuestView');
    const ownerCtrlBtn = document.getElementById('goToOwnerControlBtn');

    if (c) {
      const firstName = (c.fullName || 'Account').split(' ')[0];
      headerLabel.textContent = firstName;

      if (c.avatarPhoto) {
        headerAvatar.src = c.avatarPhoto;
        headerAvatar.classList.remove('hidden');
        headerEmoji.classList.add('hidden');
      } else {
        headerAvatar.classList.add('hidden');
        headerEmoji.classList.remove('hidden');
      }

      loggedView.classList.remove('hidden');
      guestView.classList.add('hidden');
      document.getElementById('authModalHeading').textContent = 'My Studio Profile';

      document.getElementById('authProfileMethod').textContent = `${c.signupMethod}`;
      const badgeEl = document.getElementById('authProfileApprovalBadge');
      const status = c.accountStatus || 'Pending';
      badgeEl.textContent =
        status === 'Approved' ? 'Approved ✅' : status === 'Banned' ? 'Banned 🚫' : 'Pending Approval';
      badgeEl.className = `status-badge status-badge--${status.toLowerCase()}`;

      document.getElementById('authProfileName').textContent = c.fullName;
      document.getElementById('authProfileIdentifier').textContent = `${c.email || c.contactIdentifier} • ${c.phone}`;
      const ownerMatch = isOwnerEmail(c.email) || isOwnerEmail(c.contactIdentifier);
      const initialLetter = encodeURIComponent((c.fullName || 'U').trim().charAt(0).toUpperCase() || 'U');
      const fallbackAvatar = ownerMatch
        ? (window.DRIO_CONFIG?.ownerPhoto || 'assets/images/owner-sandaru.jpg')
        : `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><rect width='120' height='120' fill='%23232836'/><text x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' fill='%23f5c451' font-size='48' font-family='sans-serif'>${initialLetter}</text></svg>`;
      document.getElementById('authProfileAvatarImg').src = c.avatarPhoto || fallbackAvatar;

      document.getElementById('editProfileName').value = c.fullName || '';
      document.getElementById('editProfilePhone').value = c.phone || '';
      document.getElementById('editProfileEmail').value = c.email || '';
      document.getElementById('editProfileAddress').value = c.address || '';
      document.getElementById('editProfilePostal').value = c.postalCode || '';
      ownerCtrlBtn.classList.toggle('hidden', !ownerMatch);

      const custNameEl = document.getElementById('custName');
      const custPhoneEl = document.getElementById('custPhone');
      const custEmailEl = document.getElementById('custEmail');
      const shootEmailEl = document.getElementById('shootCustEmail');
      const custAddrEl = document.getElementById('custAddress');
      const custPostEl = document.getElementById('custPostalCode');
      const custNicEl = document.getElementById('custNic');
      const cmtAuthorEl = document.getElementById('commentAuthorInput');

      if (custNameEl && !custNameEl.value) custNameEl.value = c.fullName;
      if (custPhoneEl && !custPhoneEl.value) custPhoneEl.value = c.phone;
      if (custEmailEl && c.email && !custEmailEl.value) custEmailEl.value = c.email;
      if (shootEmailEl && c.email && !shootEmailEl.value) shootEmailEl.value = c.email;
      if (custAddrEl && !custAddrEl.value) custAddrEl.value = c.address || '';
      if (custPostEl && !custPostEl.value) custPostEl.value = c.postalCode || '';
      if (custNicEl && c.nicNumber && !custNicEl.value) custNicEl.value = c.nicNumber;
      if (cmtAuthorEl && !cmtAuthorEl.value) cmtAuthorEl.value = c.fullName;

      if (c.idPhoto && !state.pendingCheckoutIdPhoto) {
        state.pendingCheckoutIdPhoto = c.idPhoto;
        document.getElementById('custIdPhotoPreview').src = c.idPhoto;
        document.getElementById('custIdPhotoStatus').textContent = 'Using ID from your profile ✅';
        document.getElementById('custIdPhotoPreviewWrap').classList.remove('hidden');
      }
    } else {
      headerLabel.textContent = 'Account';
      headerAvatar.classList.add('hidden');
      headerEmoji.classList.remove('hidden');
      loggedView.classList.add('hidden');
      guestView.classList.remove('hidden');
      document.getElementById('authModalHeading').textContent =
        document.getElementById('loginFlowPane').classList.contains('hidden') ? 'Sign up' : 'Log in';
      ownerCtrlBtn.classList.add('hidden');
    }
    renderSmartAccountChooser();
  }

  function saveCustomerRegistration({ signupMethod, fullName, phone, email, contactIdentifier, address, postalCode, password }) {
    const lookupKey = (email || contactIdentifier || phone).toLowerCase();
    const existingIdx = state.customers.findIndex(
      (x) =>
        (x.email || '').toLowerCase() === lookupKey ||
        (x.contactIdentifier || '').toLowerCase() === lookupKey
    );

    if (existingIdx !== -1 && state.customers[existingIdx].accountStatus === 'Banned') {
      showToast('This account has been banned by the Studio Owner.');
      return null;
    }

    const ownerMatch = isOwnerEmail(email) || isOwnerEmail(contactIdentifier);
    const customer = {
      customerId: existingIdx !== -1 ? state.customers[existingIdx].customerId : generateOrderId('CUST'),
      signupMethod,
      fullName,
      phone,
      email,
      contactIdentifier: contactIdentifier || email || phone,
      address,
      postalCode,
      password,
      avatarPhoto: ownerMatch ? window.DRIO_CONFIG.ownerPhoto : (state.pendingSocialAvatar || (existingIdx !== -1 ? state.customers[existingIdx].avatarPhoto || '' : '')),
      nicNumber: existingIdx !== -1 ? state.customers[existingIdx].nicNumber || '' : '',
      idPhoto: existingIdx !== -1 ? state.customers[existingIdx].idPhoto || '' : '',
      accountStatus: ownerMatch ? 'Approved' : 'Pending',
      createdAt: new Date().toLocaleString('en-LK')
    };

    if (existingIdx !== -1) {
      state.customers[existingIdx] = customer;
    } else {
      state.customers.unshift(customer);
    }

    state.currentCustomer = customer;
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
    localStorage.setItem(STORAGE_KEYS.CURRENT_CUSTOMER, JSON.stringify(customer));
    syncRecordToFirestore('customers', customer.customerId, customer);

    sendToGoogleSheet({
      recordType: 'CUSTOMER_SIGNUP',
      customerId: customer.customerId,
      signupMethod: customer.signupMethod,
      fullName: customer.fullName,
      phone: customer.phone,
      email: customer.email,
      contactIdentifier: customer.contactIdentifier,
      nicNumber: customer.nicNumber || '-',
      idPhotoUploaded: Boolean(customer.idPhoto),
      address: customer.address,
      postalCode: customer.postalCode,
      accountStatus: customer.accountStatus
    });

    if (window.emailjs && window.DRIO_CONFIG?.emailjs?.serviceId && window.DRIO_CONFIG?.emailjs?.templateId) {
      try {
        window.emailjs.send(
          window.DRIO_CONFIG.emailjs.serviceId,
          window.DRIO_CONFIG.emailjs.templateId,
          {
            to_email: window.DRIO_CONFIG.ownerEmail || 'damsathphotography@gmail.com',
            customer_name: customer.fullName,
            customer_email: customer.email || '-',
            customer_phone: customer.phone || '-',
            signup_method: customer.signupMethod,
            customer_address: customer.address || '-',
            account_status: customer.accountStatus
          }
        );
      } catch (err) {
        console.warn('EmailJS notify skipped:', err);
      }
    }

    syncCustomerToUI();
    renderAdminCustomers();
    return customer;
  }

  function handleCustomerSignup(e) {
    e.preventDefault();
    const enteredOtp = document.getElementById('signupOtpInput').value.trim();
    if (!state.pendingSmsOtp || enteredOtp !== state.pendingSmsOtp) {
      showToast('Invalid 6-digit verification code. Please check the code.');
      document.getElementById('signupOtpInput').focus();
      return;
    }

    const fullName = document.getElementById('signupFullName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const address = document.getElementById('signupAddress').value.trim();
    const postalCode = document.getElementById('signupPostalCode').value.trim();
    const password = document.getElementById('signupPassword').value;

    const created = saveCustomerRegistration({
      signupMethod: 'SMS +94',
      fullName,
      phone: state.pendingSmsPhone,
      email,
      contactIdentifier: state.pendingSmsPhone,
      address,
      postalCode,
      password
    });

    if (created) {
      state.pendingSmsOtp = '';
      document.getElementById('customerSignupForm').reset();
      document.getElementById('customerSignupForm').classList.add('hidden');
      document.getElementById('smsStep1Box').classList.remove('hidden');
      showToast(`Verified! Welcome ${fullName}. Confirmation sent to ${email}.`);
    }
  }

  function handleSocialSignupSubmit(e) {
    e.preventDefault();
    const identifier = document.getElementById('socialEmailOrFbInput').value.trim();
    const fullName = document.getElementById('socialFullNameInput').value.trim();
    const phone = normalizeLkPhone(document.getElementById('socialPhoneInput').value.trim());
    const address = document.getElementById('socialAddressInput').value.trim();
    const postalCode = document.getElementById('socialPostalInput').value.trim();
    const password = document.getElementById('socialPasswordInput').value;
    const email = identifier.includes('@') ? identifier : '';

    const created = saveCustomerRegistration({
      signupMethod: state.signupProvider,
      fullName,
      phone,
      email,
      contactIdentifier: identifier,
      address,
      postalCode,
      password
    });

    if (created) {
      state.pendingSocialAvatar = '';
      e.target.reset();
      document.getElementById('smartAccountChooser').classList.add('hidden');
      showToast(`Welcome ${fullName}! Signed up via ${state.signupProvider}.`);
    }
  }

  function loginWithCustomerRecord(customer) {
    if (!customer) return;
    if (customer.accountStatus === 'Banned') {
      showToast('Your account is banned. Please contact DRIO Studio Owner.');
      return;
    }
    state.currentCustomer = customer;
    if (isOwnerEmail(customer.email) || isOwnerEmail(customer.contactIdentifier)) {
      state.adminUnlocked = true;
    }
    localStorage.setItem(STORAGE_KEYS.CURRENT_CUSTOMER, JSON.stringify(customer));
    syncCustomerToUI();
    showToast(`Logged in as ${customer.fullName}!`);
  }

  function handleCustomerLogin(e) {
    e.preventDefault();
    const idVal = document.getElementById('loginIdentifierInput').value.trim();
    const idLower = idVal.toLowerCase();
    const normPhone = normalizeLkPhone(idVal);
    const passVal = document.getElementById('loginPasswordInput').value;

    if (isOwnerEmail(idLower) && passVal === (window.DRIO_CONFIG.adminPin || '2027Drio')) {
      let ownerRec = state.customers.find(
        (c) => isOwnerEmail(c.email) || isOwnerEmail(c.contactIdentifier)
      );
      if (!ownerRec) {
        ownerRec = {
          customerId: 'OWNER-SANDARU',
          signupMethod: 'Google',
          fullName: window.DRIO_CONFIG.ownerName || 'Sandaru Damsath',
          phone: window.DRIO_CONFIG.whatsappDisplay,
          email: window.DRIO_CONFIG.ownerEmail,
          contactIdentifier: window.DRIO_CONFIG.ownerEmail,
          address: window.DRIO_CONFIG.address,
          postalCode: '70200',
          password: passVal,
          avatarPhoto: window.DRIO_CONFIG.ownerPhoto,
          nicNumber: '-',
          idPhoto: '',
          accountStatus: 'Approved',
          createdAt: new Date().toLocaleString('en-LK')
        };
        state.customers.unshift(ownerRec);
        localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
      }
      state.adminUnlocked = true;
      loginWithCustomerRecord(ownerRec);
      document.getElementById('customerLoginForm').reset();
      return;
    }

    const match = state.customers.find((c) => {
      const idMatch =
        (c.email || '').toLowerCase() === idLower ||
        (c.contactIdentifier || '').toLowerCase() === idLower ||
        (c.phone || '') === idVal ||
        (normPhone && c.phone === normPhone);
      return idMatch && c.password === passVal;
    });

    if (!match) {
      showToast('Account not found or wrong password.');
      return;
    }
    loginWithCustomerRecord(match);
    document.getElementById('customerLoginForm').reset();
  }

  /* ==================== CART & RENTAL DATES ==================== */
  function saveCart() {
    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(state.cart));
  }

  function getCartQty(productId, mode) {
    const item = state.cart.find((i) => i.productId === productId && i.mode === mode);
    return item ? item.qty : 0;
  }

  function addToCart(productId, mode) {
    const product = getAllProducts().find((p) => p.id === productId);
    if (!product) return;

    const existing = state.cart.find((i) => i.productId === productId && i.mode === mode);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({ productId, mode, qty: 1 });
    }
    saveCart();
    renderBuyGear();
    renderRentGear();
    renderBag();
    showToast(`Added "${product.name}" to Order`);
  }

  function updateCartQty(productId, mode, delta) {
    const idx = state.cart.findIndex((i) => i.productId === productId && i.mode === mode);
    if (idx === -1) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) {
      state.cart.splice(idx, 1);
    }
    saveCart();
    renderBuyGear();
    renderRentGear();
    renderBag();
  }

  function removeFromCart(productId, mode) {
    state.cart = state.cart.filter((i) => !(i.productId === productId && i.mode === mode));
    saveCart();
    renderBuyGear();
    renderRentGear();
    renderBag();
  }

  function syncRentDateInputs() {
    const days = getRentDays();
    const label = `${days} ${days === 1 ? 'Day' : 'Days'}`;

    document.getElementById('globalRentStart').value = state.rentDates.start;
    document.getElementById('globalRentEnd').value = state.rentDates.end;
    document.getElementById('globalRentDaysPill').textContent = label;

    document.getElementById('bagRentStart').value = state.rentDates.start;
    document.getElementById('bagRentEnd').value = state.rentDates.end;
    document.getElementById('bagRentDaysLabel').textContent = label;

    document.querySelectorAll('#rentQuickDurations [data-rent-days]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.rentDays) === days);
    });
  }

  function handleDateChange(newStart, newEnd) {
    let start = newStart || todayISO();
    let end = newEnd || addDaysISO(start, 1);
    if (end <= start) {
      end = addDaysISO(start, 1);
    }
    state.rentDates = { start, end };
    localStorage.setItem(STORAGE_KEYS.RENT_DATES, JSON.stringify(state.rentDates));
    syncRentDateInputs();
    renderRentGear();
    renderBag();
  }

  function computeCartBreakdown() {
    const products = getAllProducts();
    const days = getRentDays();
    const buyItems = [];
    const rentItems = [];
    let buySubtotal = 0;
    let rentSubtotal = 0;

    state.cart.forEach((entry) => {
      if (entry.customItem) {
        const lineTotal = entry.customItem.unitPrice * entry.qty;
        buySubtotal += lineTotal;
        buyItems.push({
          ...entry,
          product: { name: entry.customItem.name },
          unitPrice: entry.customItem.unitPrice,
          lineTotal
        });
        return;
      }

      const product = products.find((p) => p.id === entry.productId);
      if (!product) return;

      if (entry.mode === 'buy' && product.canBuy) {
        const lineTotal = product.buyPrice * entry.qty;
        buySubtotal += lineTotal;
        buyItems.push({ ...entry, product, unitPrice: product.buyPrice, lineTotal });
      } else if (entry.mode === 'rent' && product.canRent) {
        const lineTotal = product.rentPricePerDay * entry.qty * days;
        rentSubtotal += lineTotal;
        rentItems.push({ ...entry, product, unitPrice: product.rentPricePerDay, days, lineTotal });
      }
    });

    return {
      buyItems,
      rentItems,
      buySubtotal,
      rentSubtotal,
      days,
      grandTotal: buySubtotal + rentSubtotal
    };
  }

  function renderBag() {
    const breakdown = computeCartBreakdown();
    const totalCount = state.cart.reduce((sum, i) => sum + i.qty, 0);

    document.getElementById('bagCountBadge').textContent = totalCount;

    const floatingPill = document.getElementById('floatingBagPill');
    if (totalCount > 0) {
      floatingPill.classList.remove('hidden');
      document.getElementById('floatingBagSummary').textContent = `${totalCount} item${totalCount > 1 ? 's' : ''} • ${formatLkr(breakdown.grandTotal)}`;
    } else {
      floatingPill.classList.add('hidden');
    }

    const emptyEl = document.getElementById('bagEmptyState');
    const itemsEl = document.getElementById('bagItemsContainer');

    if (totalCount === 0) {
      emptyEl.classList.remove('hidden');
      itemsEl.classList.add('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    itemsEl.classList.remove('hidden');

    const buyGroup = document.getElementById('bagBuyGroup');
    const rentGroup = document.getElementById('bagRentGroup');
    const rentalIdBox = document.getElementById('rentalIdSection');
    const nicInput = document.getElementById('custNic');

    if (breakdown.buyItems.length) {
      buyGroup.classList.remove('hidden');
      document.getElementById('bagBuySubtotal').textContent = formatLkr(breakdown.buySubtotal);
      document.getElementById('bagBuyList').innerHTML = breakdown.buyItems
        .map(
          (item) => `
          <div class="bag-item">
            <div class="bag-item-info">
              <strong>${escapeHtml(item.product.name)}</strong>
              <span>${formatLkr(item.unitPrice)} × ${item.qty} = ${formatLkr(item.lineTotal)}</span>
            </div>
            <div class="bag-item-controls">
              <button type="button" class="qty-btn" data-qty-id="${escapeHtml(item.productId)}" data-qty-mode="buy" data-delta="-1">−</button>
              <span>${item.qty}</span>
              <button type="button" class="qty-btn" data-qty-id="${escapeHtml(item.productId)}" data-qty-mode="buy" data-delta="1">+</button>
              <button type="button" class="remove-btn" data-rm-id="${escapeHtml(item.productId)}" data-rm-mode="buy" title="Remove">✕</button>
            </div>
          </div>`
        )
        .join('');
    } else {
      buyGroup.classList.add('hidden');
    }

    if (breakdown.rentItems.length) {
      rentGroup.classList.remove('hidden');
      rentalIdBox.classList.remove('hidden');
      nicInput.required = true;
      document.getElementById('bagRentSubtotal').textContent = formatLkr(breakdown.rentSubtotal);
      document.getElementById('bagRentList').innerHTML = breakdown.rentItems
        .map(
          (item) => `
          <div class="bag-item">
            <div class="bag-item-info">
              <strong>${escapeHtml(item.product.name)}</strong>
              <span>${formatLkr(item.unitPrice)}/day × ${item.qty} × ${item.days}d = ${formatLkr(item.lineTotal)}</span>
            </div>
            <div class="bag-item-controls">
              <button type="button" class="qty-btn" data-qty-id="${escapeHtml(item.productId)}" data-qty-mode="rent" data-delta="-1">−</button>
              <span>${item.qty}</span>
              <button type="button" class="qty-btn" data-qty-id="${escapeHtml(item.productId)}" data-qty-mode="rent" data-delta="1">+</button>
              <button type="button" class="remove-btn" data-rm-id="${escapeHtml(item.productId)}" data-rm-mode="rent" title="Remove">✕</button>
            </div>
          </div>`
        )
        .join('');
    } else {
      rentGroup.classList.add('hidden');
      rentalIdBox.classList.add('hidden');
      nicInput.required = false;
    }

    document.getElementById('bagGrandTotal').textContent = formatLkr(breakdown.grandTotal);
  }

  function openBagDrawer() {
    syncCustomerToUI();
    document.getElementById('bagDrawer').classList.add('open');
    document.getElementById('bagDrawer').setAttribute('aria-hidden', 'false');
    document.getElementById('bagBackdrop').classList.remove('hidden');
  }

  function closeBagDrawer() {
    document.getElementById('bagDrawer').classList.remove('open');
    document.getElementById('bagDrawer').setAttribute('aria-hidden', 'true');
    document.getElementById('bagBackdrop').classList.add('hidden');
  }

  /* ==================== SILENT BACKGROUND LOGGING + WHATSAPP ==================== */
  async function sendToGoogleSheet(payload) {
    const url = getWebhookUrl();
    if (!url) {
      return { recorded: false, reason: 'Background sync not set' };
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        const json = await response.json().catch(() => ({ ok: true }));
        return { recorded: Boolean(json.ok !== false), reason: 'Synced' };
      }
      return { recorded: false, reason: `HTTP ${response.status}` };
    } catch {
      try {
        await fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        return { recorded: true, reason: 'Sent' };
      } catch (err2) {
        return { recorded: false, reason: err2.message || 'Network error' };
      }
    }
  }

  function saveOrderLocally(record) {
    state.orders.unshift(record);
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(state.orders.slice(0, 200)));
    syncRecordToFirestore('orders', record.orderId, record);
    renderAdminOrders();
  }

  function openWhatsAppMessage(text) {
    const waUrl = `https://wa.me/${window.DRIO_CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener');
  }


  function buildOwnerWhatsappAlert(eventType, order) {
    const items = [order.buyItemsSummary, order.rentItemsSummary].filter((x) => x && x !== '-').join(' | ');
    if (eventType === 'ORDER_CANCELLED') {
      return [
        '*DRIO STUDIO — ORDER CANCELLED ❌*',
        `Order ID: ${order.orderId}`,
        `Customer: ${order.customerName} (${order.customerPhone})`,
        `Total: ${formatLkr(order.totalLkr)}`,
        `Items: ${items || '-'}`,
        'Status: Cancelled'
      ].join('\n');
    }
    if (eventType === 'ORDER_DELIVERED') {
      return [
        '*DRIO STUDIO — ORDER CONFIRMED / DELIVERED ✅*',
        `Order ID: ${order.orderId}`,
        `Customer: ${order.customerName} (${order.customerPhone})`,
        `Total: ${formatLkr(order.totalLkr)}`
      ].join('\n');
    }
    return [
      `*DRIO STUDIO — NEW ${order.orderType || 'ORDER'} 📦*`,
      `Order ID: ${order.orderId}`,
      `Customer: ${order.customerName} (${order.customerPhone})`,
      `Fulfillment: ${order.fulfillment || '-'}`,
      `Items: ${items || '-'}`,
      `Total: ${formatLkr(order.totalLkr)}`,
      order.notes && order.notes !== '-' ? `Notes: ${order.notes}` : ''
    ].filter(Boolean).join('\n');
  }

  async function notifyOwnerSilently(eventType, order) {
    const ownerChatId = toGreenApiChatId(window.DRIO_CONFIG?.whatsappNumber || '94775818552');
    const msg = buildOwnerWhatsappAlert(eventType, order);

    await sendToGoogleSheet({
      recordType: eventType,
      orderId: order.orderId,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.customerEmail || '-',
      totalLkr: order.totalLkr || 0,
      status: order.status || eventType,
      trackingNumber: order.trackingNumber || '',
      courier: order.courier || '',
      whatsappTarget: window.DRIO_CONFIG?.whatsappNumber || '94775818552',
      ownerEmail: window.DRIO_CONFIG?.ownerEmail || 'damsathphotography@gmail.com',
      whatsappMessage: msg
    });

    await sendGreenApiWhatsApp(ownerChatId, msg);
  }

  function getOrderStatusStepIndex(status) {
    const s = String(status || 'Placed');
    if (s === 'Sent to WhatsApp' || s === 'New Shoot Inquiry') return 0;
    const idx = ORDER_STATUS_STEPS.indexOf(s);
    return idx === -1 ? 0 : idx;
  }


  function mapOrderToDarazBucket(status) {
    const s = String(status || 'Placed').toLowerCase();
    if (s === 'cancelled') return 'cancelled';
    if (s === 'delivered' || s === 'completed') return 'completed';
    if (s === 'shipped' || s === 'out for delivery' || s === 'to receive') return 'to-receive';
    if (s === 'packed' || s === 'packing' || s === 'confirming' || s === 'to ship') return 'to-ship';
    return 'to-pay';
  }

  function renderProfilePage() {
    const guestGate = document.getElementById('profilePageGuestGate');
    const content = document.getElementById('profilePageContent');
    if (!guestGate || !content) return;

    const c = state.currentCustomer;
    if (!c) {
      guestGate.classList.remove('hidden');
      content.classList.add('hidden');
      return;
    }

    guestGate.classList.add('hidden');
    content.classList.remove('hidden');

    document.getElementById('profilePageName').textContent = c.fullName || 'Customer';
    document.getElementById('profilePageMeta').textContent = `${c.email || c.contactIdentifier || ''} • ${c.phone || ''}`;
    const initialLetter = encodeURIComponent((c.fullName || 'U').trim().charAt(0).toUpperCase() || 'U');
    const fallbackAvatar = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><rect width='120' height='120' fill='%23232836'/><text x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' fill='%23f5c451' font-size='48' font-family='sans-serif'>${initialLetter}</text></svg>`;
    document.getElementById('profilePageAvatar').src = c.avatarPhoto || fallbackAvatar;

    document.getElementById('ppEditName').value = c.fullName || '';
    document.getElementById('ppEditPhone').value = c.phone || '';
    document.getElementById('ppEditEmail').value = c.email || '';
    document.getElementById('ppEditAddress').value = c.address || '';
    document.getElementById('ppEditPostal').value = c.postalCode || '';

    const phoneDigits = String(c.phone || '').replace(/\D/g, '').slice(-9);
    const emailLower = String(c.email || '').trim().toLowerCase();
    const myOrders = state.orders.filter((o) => {
      const oPhone = String(o.customerPhone || '').replace(/\D/g, '').slice(-9);
      const oEmail = String(o.customerEmail || '').trim().toLowerCase();
      return (emailLower && oEmail && oEmail === emailLower) || (phoneDigits && oPhone && oPhone === phoneDigits);
    });

    const counts = { all: myOrders.length, 'to-pay': 0, 'to-ship': 0, 'to-receive': 0, completed: 0, cancelled: 0 };
    myOrders.forEach((o) => {
      const b = mapOrderToDarazBucket(o.status);
      counts[b] = (counts[b] || 0) + 1;
    });

    const setCount = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setCount('darazCountAll', counts.all);
    setCount('darazCountPay', counts['to-pay']);
    setCount('darazCountShip', counts['to-ship']);
    setCount('darazCountReceive', counts['to-receive']);
    setCount('darazCountDone', counts.completed);
    setCount('darazCountCancel', counts.cancelled);

    const filtered = state.darazOrderTab === 'all'
      ? myOrders
      : myOrders.filter((o) => mapOrderToDarazBucket(o.status) === state.darazOrderTab);

    const listEl = document.getElementById('profilePageOrdersList');
    if (!filtered.length) {
      listEl.innerHTML = `<div class="quick-add-box"><p class="section-subtitle" style="margin:0;">No orders in this tab yet.</p></div>`;
      return;
    }

    listEl.innerHTML = filtered.map((o) => {
      const status = o.status || 'Placed';
      const bucket = mapOrderToDarazBucket(status);
      const bucketLabel = {
        'to-pay': 'To Pay / Placed',
        'to-ship': 'To Ship (Packing)',
        'to-receive': 'To Receive (Shipped)',
        completed: 'Completed / Delivered',
        cancelled: 'Cancelled'
      }[bucket] || status;
      const items = [o.buyItemsSummary, o.rentItemsSummary].filter((x) => x && x !== '-').join(' / ');
      const canCancel = bucket === 'to-pay' || bucket === 'to-ship';
      const canConfirm = bucket === 'to-receive' || bucket === 'to-ship';
      const frameThumb = o.framePhotoDataUrl
        ? `<div style="margin-top:0.4rem;"><small>Frame Photo Attached:</small><br/><img src="${escapeHtml(o.framePhotoDataUrl)}" alt="Frame photo" style="max-height:110px;border-radius:8px;margin-top:0.2rem;" /></div>`
        : '';
      const trackLine = o.trackingNumber
        ? `<div style="font-size:0.88rem;margin-top:0.35rem;">📦 <strong>${escapeHtml(o.courier || 'Courier')}</strong> — Tracking #: <code>${escapeHtml(o.trackingNumber)}</code> ${o.trackingUrl ? `<a href="${escapeHtml(o.trackingUrl)}" target="_blank" rel="noopener">Track Package ↗</a>` : ''}</div>`
        : `<div style="font-size:0.84rem;color:var(--text-muted);margin-top:0.35rem;">Tracking #: Pending studio update</div>`;

      return `
        <div class="quick-add-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <div>
              <strong>Order <code>${escapeHtml(o.orderId)}</code></strong>
              <small style="color:var(--text-muted);margin-left:0.4rem;">${escapeHtml(o.timestamp || '')}</small>
            </div>
            <span class="status-badge status-badge--${escapeHtml(bucket)}">${escapeHtml(bucketLabel)} (${escapeHtml(status)})</span>
          </div>
          <div style="margin-top:0.4rem;font-size:0.92rem;">${escapeHtml(items || '-')}</div>
          <div style="margin-top:0.25rem;"><strong>Total: ${formatLkr(o.totalLkr)}</strong> • ${escapeHtml(o.fulfillment || '')}</div>
          ${trackLine}
          ${frameThumb}
          <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-top:0.65rem;">
            <button type="button" class="btn btn-outline btn-sm" data-open-chat-order="${escapeHtml(o.orderId)}" data-chat-role="customer">💬 Chat with Studio</button>
            ${canConfirm ? `<button type="button" class="btn btn-primary btn-sm" data-confirm-order="${escapeHtml(o.orderId)}">✅ Confirm Received</button>` : ''}
            ${canCancel ? `<button type="button" class="remove-item-btn" data-cancel-order="${escapeHtml(o.orderId)}">Cancel Order</button>` : ''}
          </div>
        </div>`;
    }).join('');
  }

  function renderCustomerOrders() {
    const wrap = document.getElementById('customerOrdersList');
    if (!wrap) return;
    const c = state.currentCustomer;
    if (!c) {
      wrap.innerHTML = `<p class="section-subtitle">Log in to view your orders, tracking numbers, and chat.</p>`;
      return;
    }

    const phoneDigits = String(c.phone || '').replace(/\D/g, '').slice(-9);
    const emailLower = String(c.email || '').trim().toLowerCase();
    const myOrders = state.orders.filter((o) => {
      const oPhone = String(o.customerPhone || '').replace(/\D/g, '').slice(-9);
      const oEmail = String(o.customerEmail || '').trim().toLowerCase();
      return (emailLower && oEmail && oEmail === emailLower) || (phoneDigits && oPhone && oPhone === phoneDigits);
    });

    if (!myOrders.length) {
      wrap.innerHTML = `<p class="section-subtitle">No orders found under your account yet.</p>`;
      return;
    }

    wrap.innerHTML = myOrders.map((o) => {
      const status = o.status || 'Placed';
      const stepIdx = getOrderStatusStepIndex(status);
      const canCancel = status !== 'Cancelled' && status !== 'Delivered' && status !== 'Shipped';
      const canConfirm = status !== 'Cancelled' && status !== 'Delivered';
      const items = [o.buyItemsSummary, o.rentItemsSummary].filter((x) => x && x !== '-').join(' / ');
      const trackHtml = o.trackingNumber
        ? `<div style="font-size:0.85rem;margin-top:0.35rem;"><strong>Tracking:</strong> <code>${escapeHtml(o.courier || 'Courier')}</code> — <code>${escapeHtml(o.trackingNumber)}</code> ${o.trackingUrl ? `<a href="${escapeHtml(o.trackingUrl)}" target="_blank" rel="noopener">Track ↗</a>` : ''}</div>`
        : `<div style="font-size:0.82rem;color:var(--text-muted);margin-top:0.35rem;">Tracking number: Pending assignment by studio</div>`;

      return `
        <div class="manage-item-row" style="flex-direction:column;align-items:stretch;gap:0.45rem;padding:0.75rem;border:1px solid var(--border-color,#333);border-radius:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
            <div>
              <strong><code>${escapeHtml(o.orderId)}</code></strong>
              <small style="color:var(--text-muted);margin-left:0.35rem;">${escapeHtml(o.timestamp || '')}</small>
            </div>
            <span class="status-badge status-badge--${escapeHtml(status.toLowerCase().replace(/\s+/g, '-'))}">${escapeHtml(status)}</span>
          </div>
          <div style="font-size:0.86rem;">${escapeHtml(items || '-')} — <strong>${formatLkr(o.totalLkr)}</strong></div>
          <div style="font-size:0.78rem;color:var(--text-muted);">Progress: ${ORDER_STATUS_STEPS.slice(0, 5).map((st, i) => (i <= stepIdx && status !== 'Cancelled' ? `● ${st}` : `○ ${st}`)).join(' → ')}</div>
          ${trackHtml}
          <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:0.25rem;">
            <button type="button" class="btn btn-outline btn-sm" data-open-chat-order="${escapeHtml(o.orderId)}" data-chat-role="customer">💬 Chat with Studio</button>
            ${canConfirm ? `<button type="button" class="btn btn-primary btn-sm" data-confirm-order="${escapeHtml(o.orderId)}">✅ Confirm Received</button>` : ''}
            ${canCancel ? `<button type="button" class="remove-item-btn" data-cancel-order="${escapeHtml(o.orderId)}">Cancel Order</button>` : ''}
          </div>
        </div>`;
    }).join('');
  }

  async function cancelCustomerOrder(orderId) {
    const idx = state.orders.findIndex((o) => o.orderId === orderId);
    if (idx === -1) return;
    const currentStatus = state.orders[idx].status || 'Placed';
    if (currentStatus === 'Shipped' || currentStatus === 'Delivered') {
      showToast('Shipped or delivered orders cannot be cancelled directly. Use Chat.');
      return;
    }
    state.orders[idx] = {
      ...state.orders[idx],
      status: 'Cancelled',
      cancelledAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(state.orders.slice(0, 200)));
    await syncRecordToFirestore('orders', orderId, state.orders[idx]);
    await notifyOwnerSilently('ORDER_CANCELLED', state.orders[idx]);
    renderCustomerOrders();
    renderAdminOrders();
    showToast(`Order ${orderId} cancelled. Studio notified on WhatsApp.`);
  }

  async function confirmOrderDelivered(orderId) {
    const idx = state.orders.findIndex((o) => o.orderId === orderId);
    if (idx === -1) return;
    state.orders[idx] = {
      ...state.orders[idx],
      status: 'Delivered',
      deliveredAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(state.orders.slice(0, 200)));
    await syncRecordToFirestore('orders', orderId, state.orders[idx]);
    await notifyOwnerSilently('ORDER_DELIVERED', state.orders[idx]);
    renderCustomerOrders();
    renderAdminOrders();
    showToast(`Order ${orderId} confirmed as Delivered ✅`);
  }

  async function saveAdminOrderTracking(orderId) {
    const idx = state.orders.findIndex((o) => o.orderId === orderId);
    if (idx === -1) return;
    const statusEl = document.querySelector(`[data-order-status-select="${orderId}"]`);
    const courierEl = document.querySelector(`[data-order-courier-input="${orderId}"]`);
    const trackEl = document.querySelector(`[data-order-tracking-input="${orderId}"]`);
    const urlEl = document.querySelector(`[data-order-trackurl-input="${orderId}"]`);

    state.orders[idx] = {
      ...state.orders[idx],
      status: statusEl ? statusEl.value : state.orders[idx].status,
      courier: courierEl ? courierEl.value.trim() : (state.orders[idx].courier || ''),
      trackingNumber: trackEl ? trackEl.value.trim() : (state.orders[idx].trackingNumber || ''),
      trackingUrl: urlEl ? urlEl.value.trim() : (state.orders[idx].trackingUrl || ''),
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(state.orders.slice(0, 200)));
    await syncRecordToFirestore('orders', orderId, state.orders[idx]);
    await sendToGoogleSheet({
      recordType: 'ORDER_TRACKING_UPDATE',
      orderId,
      status: state.orders[idx].status,
      courier: state.orders[idx].courier,
      trackingNumber: state.orders[idx].trackingNumber,
      customerPhone: state.orders[idx].customerPhone,
      customerEmail: state.orders[idx].customerEmail || '-'
    });
    renderAdminOrders();
    renderCustomerOrders();
    showToast(`Updated ${orderId} tracking & status!`);
  }

  function openOrderChatModal(orderId, role = 'customer') {
    const order = state.orders.find((o) => o.orderId === orderId);
    state.activeChatOrderId = orderId;
    state.activeChatRole = role;
    document.getElementById('orderChatTitle').textContent = `Order Chat — ${orderId}`;
    document.getElementById('orderChatSubtitle').textContent = order
      ? `${order.customerName} (${order.customerPhone}) • Status: ${order.status || 'Placed'}`
      : 'Messages sync in real time.';
    document.getElementById('orderChatModal').classList.remove('hidden');

    if (typeof state.chatUnsubscribe === 'function') {
      state.chatUnsubscribe();
      state.chatUnsubscribe = null;
    }

    const listEl = document.getElementById('orderChatMessages');
    const localKey = `drio_order_chat_${orderId}`;
    const renderMsgs = (msgs) => {
      if (!msgs.length) {
        listEl.innerHTML = `<p class="section-subtitle" style="margin:0;">No messages yet. Start the conversation below.</p>`;
        return;
      }
      listEl.innerHTML = msgs.map((m) => {
        const isOwner = m.senderRole === 'owner';
        return `<div style="padding:0.45rem 0.65rem;border-radius:8px;background:${isOwner ? 'rgba(245,196,81,0.18)' : 'rgba(59,130,246,0.14)'};align-self:${isOwner ? 'flex-start' : 'flex-end'};max-width:85%;">
          <div style="font-size:0.75rem;opacity:0.78;"><strong>${escapeHtml(m.senderName || m.senderRole)}</strong> • ${escapeHtml((m.createdAt || '').slice(0, 16).replace('T', ' '))}</div>
          <div style="font-size:0.9rem;">${escapeHtml(m.text)}</div>
        </div>`;
      }).join('');
      listEl.scrollTop = listEl.scrollHeight;
    };

    renderMsgs(safeJsonParse(localStorage.getItem(localKey), []));

    if (firestoreDb) {
      state.chatUnsubscribe = firestoreDb
        .collection('orderChats')
        .doc(String(orderId))
        .collection('messages')
        .orderBy('createdAt', 'asc')
        .onSnapshot((snap) => {
          const msgs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          localStorage.setItem(localKey, JSON.stringify(msgs.slice(-100)));
          renderMsgs(msgs);
        }, () => {});
    }
  }

  async function sendOrderChatMessage(orderId, role, text) {
    const clean = String(text || '').trim();
    if (!clean || !orderId) return;
    const msgObj = {
      senderRole: role,
      senderName: role === 'owner'
        ? (window.DRIO_CONFIG?.ownerName || 'DRIO Studio Owner')
        : (state.currentCustomer?.fullName || 'Customer'),
      text: clean,
      createdAt: new Date().toISOString()
    };
    const localKey = `drio_order_chat_${orderId}`;
    const existing = safeJsonParse(localStorage.getItem(localKey), []);
    existing.push(msgObj);
    localStorage.setItem(localKey, JSON.stringify(existing.slice(-100)));

    if (firestoreDb) {
      try {
        await firestoreDb.collection('orderChats').doc(String(orderId)).collection('messages').add(msgObj);
      } catch (err) {
        console.warn('Order chat firestore write skipped:', err);
      }
    }

    if (role === 'customer') {
      await sendToGoogleSheet({
        recordType: 'ORDER_CHAT_EMAIL_ALERT',
        orderId,
        customerName: msgObj.senderName,
        message: clean,
        ownerEmail: window.DRIO_CONFIG?.ownerEmail || 'damsathphotography@gmail.com'
      });
    }
  }

  async function handleOrderSubmit(e) {
    e.preventDefault();
    if (state.currentCustomer && state.currentCustomer.accountStatus === 'Banned') {
      showToast('Your account has been suspended. Please contact DRIO Studio.');
      return;
    }

    const breakdown = computeCartBreakdown();
    if (!breakdown.buyItems.length && !breakdown.rentItems.length) {
      showToast('Please add at least one item to your order.');
      return;
    }

    const customerName = document.getElementById('custName').value.trim();
    const customerPhone = document.getElementById('custPhone').value.trim();
    const customerEmail = (document.getElementById('custEmail').value || state.currentCustomer?.email || '').trim();
    const fulfillment = document.getElementById('custFulfillment').value;
    const custAddress = document.getElementById('custAddress').value.trim();
    const custPostalCode = document.getElementById('custPostalCode').value.trim();
    const notes = document.getElementById('custNotes').value.trim();
    const customerNic = document.getElementById('custNic').value.trim();
    const hasRent = breakdown.rentItems.length > 0;
    const idPhotoData = state.pendingCheckoutIdPhoto || state.currentCustomer?.idPhoto || '';

    if (!customerName || !customerPhone) {
      showToast('Please enter your name and phone number.');
      return;
    }

    if (hasRent) {
      if (!customerNic) {
        showToast('Rental requires your National ID / Driving License number.');
        document.getElementById('custNic').focus();
        return;
      }
      if (!idPhotoData) {
        showToast('Please upload a clear photo of your ID card to rent gear.');
        return;
      }
    }

    if (hasRent) {
      if (state.currentCustomer) {
        const idx = state.customers.findIndex((c) => c.customerId === state.currentCustomer.customerId);
        if (idx !== -1) {
          state.customers[idx].nicNumber = customerNic;
          state.customers[idx].idPhoto = idPhotoData;
          state.currentCustomer = state.customers[idx];
          localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
          localStorage.setItem(STORAGE_KEYS.CURRENT_CUSTOMER, JSON.stringify(state.currentCustomer));
          syncRecordToFirestore('customers', state.currentCustomer.customerId, state.currentCustomer);
          renderAdminCustomers();
        }
      } else {
        const guestCust = {
          customerId: generateOrderId('RENT-ID'),
          signupMethod: 'Rental Checkout',
          fullName: customerName,
          phone: customerPhone,
          contactIdentifier: customerPhone,
          nicNumber: customerNic,
          address: custAddress || fulfillment,
          postalCode: custPostalCode || '-',
          idPhoto: idPhotoData,
          accountStatus: 'Pending',
          createdAt: new Date().toLocaleString('en-LK')
        };
        state.customers.unshift(guestCust);
        localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
        syncRecordToFirestore('customers', guestCust.customerId, guestCust);
        renderAdminCustomers();
      }
    }

    const submitBtn = document.getElementById('submitOrderBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Opening WhatsApp...';

    const orderId = generateOrderId('DRIO');
    const hasBuy = breakdown.buyItems.length > 0;
    const orderType = hasBuy && hasRent ? 'BUY + RENT' : hasBuy ? 'BUY' : 'RENT';

    const buySummary = breakdown.buyItems
      .map((i) => `${i.product.name} x${i.qty} (${formatLkr(i.lineTotal)})`)
      .join(' | ');
    const rentSummary = breakdown.rentItems
      .map((i) => `${i.product.name} x${i.qty} x ${i.days}d (${formatLkr(i.lineTotal)})`)
      .join(' | ');

    const fullAddressStr = [custAddress, custPostalCode ? `Postal: ${custPostalCode}` : '']
      .filter(Boolean)
      .join(' • ');

    const payload = {
      recordType: 'ORDER',
      orderId,
      orderType,
      customerName,
      customerPhone,
      customerEmail: customerEmail || '-',
      customerNic: hasRent ? customerNic : '-',
      idPhotoStatus: hasRent ? 'Uploaded ✅' : '-',
      fulfillment: fullAddressStr ? `${fulfillment} (${fullAddressStr})` : fulfillment,
      buyItemsSummary: buySummary || '-',
      rentItemsSummary: rentSummary || '-',
      rentStartDate: hasRent ? state.rentDates.start : '-',
      rentEndDate: hasRent ? state.rentDates.end : '-',
      rentDays: hasRent ? breakdown.days : 0,
      buySubtotal: breakdown.buySubtotal,
      rentSubtotal: breakdown.rentSubtotal,
      totalLkr: breakdown.grandTotal,
      notes: notes || '-',
      status: 'Sent to WhatsApp'
    };

    payload.status = 'Placed';
    payload.courier = '';
    payload.trackingNumber = '';
    payload.trackingUrl = '';
    const sheetResult = await sendToGoogleSheet(payload);

    const orderRecord = {
      ...payload,
      timestamp: new Date().toLocaleString('en-LK'),
      sheetSynced: sheetResult.recorded
    };
    saveOrderLocally(orderRecord);
    await notifyOwnerSilently('ORDER_PLACED', orderRecord);
    renderCustomerOrders();

    const lines = [
      `*DRIO STUDIO — NEW ${orderType} ORDER*`,
      `Order ID: ${orderId}`,
      `Customer: ${customerName}`,
      `Phone: ${customerPhone}`,
      `Method: ${fulfillment}`,
      fullAddressStr ? `Delivery Address: ${fullAddressStr}` : '',
      hasRent ? `NIC / ID: ${customerNic} (ID Photo Uploaded ✅)` : '',
      ''
    ].filter((x) => x !== '');

    if (hasBuy) {
      lines.push('*ITEMS TO BUY / PRINT:*');
      breakdown.buyItems.forEach((i) => {
        lines.push(`• ${i.product.name} x${i.qty} — ${formatLkr(i.lineTotal)}`);
      });
      lines.push(`Buy Subtotal: ${formatLkr(breakdown.buySubtotal)}`, '');
    }

    if (hasRent) {
      lines.push(
        `*ITEMS TO RENT (${breakdown.days} ${breakdown.days === 1 ? 'Day' : 'Days'}: ${state.rentDates.start} to ${state.rentDates.end}):*`
      );
      breakdown.rentItems.forEach((i) => {
        lines.push(
          `• ${i.product.name} x${i.qty} (${formatLkr(i.unitPrice)}/day) — ${formatLkr(i.lineTotal)}`
        );
      });
      lines.push(`Rent Subtotal: ${formatLkr(breakdown.rentSubtotal)}`, '');
    }

    lines.push(`*Estimated Grand Total: ${formatLkr(breakdown.grandTotal)}*`);
    if (notes) lines.push(`Notes: ${notes}`);

    state.cart = [];
    saveCart();
    renderBuyGear();
    renderRentGear();
    renderBag();
    closeBagDrawer();

    submitBtn.disabled = false;
    submitBtn.textContent = 'Place Order';

    showToast(`Order ${orderId} placed! Studio notified on WhatsApp.`);
  }

  /* ==================== SHOOT BOOKING MODAL ==================== */
  function openShootModal(packageName = '', priceLkr = 0) {
    document.getElementById('shootPackageInput').value = packageName;
    document.getElementById('shootPackageInput').dataset.price = priceLkr || 0;
    if (!document.getElementById('shootDateInput').value) {
      document.getElementById('shootDateInput').value = addDaysISO(todayISO(), 7);
    }
    document.getElementById('shootModal').classList.remove('hidden');
  }

  async function handleShootBookingSubmit(e) {
    e.preventDefault();
    const customerName = document.getElementById('shootCustName').value.trim();
    const customerPhone = document.getElementById('shootCustPhone').value.trim();
    const customerEmail = (document.getElementById('shootCustEmail').value || state.currentCustomer?.email || '').trim();
    const shootPackage = document.getElementById('shootPackageInput').value.trim();
    const priceLkr = Number(document.getElementById('shootPackageInput').dataset.price || 0);
    const shootDate = document.getElementById('shootDateInput').value;
    const shootLocation = document.getElementById('shootLocationInput').value.trim();
    const notes = document.getElementById('shootNotesInput').value.trim();

    const orderId = generateOrderId('SHOOT');
    const payload = {
      recordType: 'SHOOT_BOOKING',
      orderId,
      orderType: 'SHOOT BOOKING',
      customerName,
      customerPhone,
      customerEmail: customerEmail || '-',
      shootPackage,
      shootDate,
      shootLocation: shootLocation || 'Panamura / TBD',
      totalLkr: priceLkr,
      notes: notes || '-',
      status: 'New Shoot Inquiry'
    };

    const sheetResult = await sendToGoogleSheet(payload);
    saveOrderLocally({
      ...payload,
      buyItemsSummary: shootPackage,
      rentItemsSummary: `${shootDate} @ ${payload.shootLocation}`,
      timestamp: new Date().toLocaleString('en-LK'),
      sheetSynced: sheetResult.recorded
    });

    const msg = [
      '*DRIO STUDIO — PHOTOSHOOT BOOKING*',
      `Booking ID: ${orderId}`,
      `Name: ${customerName}`,
      `Phone: ${customerPhone}`,
      `Package / Type: ${shootPackage}`,
      `Preferred Date: ${shootDate}`,
      `Location: ${payload.shootLocation}`,
      priceLkr ? `Package Rate: ${formatLkr(priceLkr)}` : '',
      notes ? `Notes: ${notes}` : ''
    ]
      .filter(Boolean)
      .join('\n');

    openWhatsAppMessage(msg);
    document.getElementById('shootModal').classList.add('hidden');
    document.getElementById('shootBookingForm').reset();
    showToast(`Shoot booking ${orderId} opened in WhatsApp!`);
  }

  /* ==================== AI PRODUCT IMAGE CREATOR ==================== */
  function createFallbackStudioProductImage(promptText) {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(400, 260, 40, 400, 300, 480);
    grad.addColorStop(0, '#232836');
    grad.addColorStop(1, '#090a0e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 600);

    ctx.strokeStyle = 'rgba(245, 196, 81, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(400, 260, 140, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#141720';
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(295, 195, 210, 130, 18);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(400, 260, 42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f5c451';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIO STUDIO GEAR', 400, 395);

    ctx.fillStyle = '#d1d5db';
    ctx.font = '18px sans-serif';
    const label = (promptText || 'Pro Camera Gear').slice(0, 48);
    ctx.fillText(label, 400, 430);

    return canvas.toDataURL('image/jpeg', 0.88);
  }

  async function handleAiGearGenerate() {
    const promptInput = document.getElementById('aiGearPromptInput').value.trim();
    const gearName = document.getElementById('newGearName').value.trim();
    const promptText = promptInput || gearName;

    if (!promptText) {
      showToast('Type a gear name or description to generate an AI photo.');
      document.getElementById('aiGearPromptInput').focus();
      return;
    }

    const btn = document.getElementById('generateAiGearImgBtn');
    const previewWrap = document.getElementById('aiGearPreviewWrap');
    const previewImg = document.getElementById('aiGearPreviewImg');
    const statusEl = document.getElementById('aiGearPreviewStatus');

    btn.disabled = true;
    btn.textContent = 'Generating...';
    statusEl.textContent = 'Generating AI studio product photo...';
    previewWrap.classList.remove('hidden');

    const fullPrompt = encodeURIComponent(
      `commercial studio product photography of ${promptText}, dark obsidian slate surface, dramatic rim studio lighting, ultra crisp, no text`
    );
    const aiUrl = `https://image.pollinations.ai/prompt/${fullPrompt}?width=800&height=600&nologo=true&seed=${Date.now()}`;

    try {
      const loadedUrl = await new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = setTimeout(() => reject(new Error('timeout')), 14000);
        img.onload = () => {
          clearTimeout(timer);
          try {
            const c = document.createElement('canvas');
            c.width = 800;
            c.height = 600;
            c.getContext('2d').drawImage(img, 0, 0, 800, 600);
            resolve(c.toDataURL('image/jpeg', 0.82));
          } catch {
            resolve(aiUrl);
          }
        };
        img.onerror = () => {
          clearTimeout(timer);
          reject(new Error('load failed'));
        };
        img.src = aiUrl;
      });

      state.pendingGearUpload = loadedUrl;
      previewImg.src = loadedUrl;
      statusEl.textContent = 'AI studio photo ready ✅';
      document.getElementById('newGearFileStatus').textContent = 'AI image attached ✅';
      showToast('AI product image generated!');
    } catch {
      const fallbackData = createFallbackStudioProductImage(promptText);
      state.pendingGearUpload = fallbackData;
      previewImg.src = fallbackData;
      statusEl.textContent = 'Studio mockup generated (offline fallback) ✅';
      document.getElementById('newGearFileStatus').textContent = 'Studio image attached ✅';
      showToast('Created studio product image!');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Generate AI Image';
    }
  }

  /* ==================== OWNER CONTROL PANEL ==================== */
  function renderAdminCustomers() {
    const tbody = document.getElementById('adminCustomersTbody');
    const countEl = document.getElementById('adminCustomerCount');
    if (countEl) countEl.textContent = state.customers.length;
    if (!tbody) return;

    if (!state.customers.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">No customer sign-ups yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.customers
      .map((c) => {
        const status = c.accountStatus || 'Pending';
        const statusClass = `status-badge--${status.toLowerCase()}`;
        const ownerRow = isOwnerEmail(c.contactIdentifier);
        return `
        <tr>
          <td>${escapeHtml(c.createdAt || '')}</td>
          <td><span class="tag tag-rent">${escapeHtml(c.signupMethod)}</span></td>
          <td>
            <strong>${escapeHtml(c.fullName)}</strong><br/>
            <small>${escapeHtml(c.contactIdentifier)}</small><br/>
            <small>${escapeHtml(c.address || '-')} ${c.postalCode ? `(${escapeHtml(c.postalCode)})` : ''}</small>
          </td>
          <td>${escapeHtml(c.phone)}</td>
          <td><span class="status-badge ${statusClass}">${escapeHtml(status)}</span></td>
          <td>
            <div class="action-row-sm">
              <button type="button" class="btn btn-outline btn-sm" data-cust-detail="${escapeHtml(c.customerId)}">Details</button>
              ${
                !ownerRow && status !== 'Approved'
                  ? `<button type="button" class="btn btn-primary btn-sm" data-cust-approve="${escapeHtml(c.customerId)}">Approve</button>`
                  : ''
              }
              ${
                !ownerRow && status !== 'Banned'
                  ? `<button type="button" class="remove-item-btn" data-cust-ban="${escapeHtml(c.customerId)}">Ban</button>`
                  : !ownerRow
                  ? `<button type="button" class="btn btn-outline btn-sm" data-cust-approve="${escapeHtml(c.customerId)}">Unban</button>`
                  : ''
              }
            </div>
          </td>
        </tr>`;
      })
      .join('');
  }

  function setCustomerAccountStatus(customerId, status) {
    const idx = state.customers.findIndex((c) => c.customerId === customerId);
    if (idx === -1) return;
    state.customers[idx].accountStatus = status;
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
    syncRecordToFirestore('customers', customerId, state.customers[idx]);
    syncCustomerToUI();
    renderAdminCustomers();
    showToast(`Account ${state.customers[idx].fullName} marked as ${status}.`);
  }

  function openCustomerDetailsModal(customerId) {
    const c = state.customers.find((x) => x.customerId === customerId);
    if (!c) return;
    document.getElementById('custDetailName').textContent = c.fullName;
    const status = c.accountStatus || 'Pending';

    const avatarBlock = c.avatarPhoto
      ? `<img src="${escapeHtml(c.avatarPhoto)}" alt="Avatar" class="owner-manage-avatar" style="width:68px;height:68px;margin-bottom:0.5rem;" />`
      : '';
    const idPhotoBlock = c.idPhoto
      ? `<div style="margin-top:0.65rem;"><strong>Rental ID Card Photo:</strong><img src="${escapeHtml(c.idPhoto)}" alt="NIC ID" class="id-preview-full" /></div>`
      : `<div class="cust-detail-row"><span>Rental ID Photo</span><strong>Not uploaded yet (required only on rent)</strong></div>`;

    document.getElementById('custDetailBody').innerHTML = `
      ${avatarBlock}
      <div class="cust-detail-row"><span>Account Status</span><strong>${escapeHtml(status)}</strong></div>
      <div class="cust-detail-row"><span>Sign-Up Provider</span><strong>${escapeHtml(c.signupMethod)}</strong></div>
      <div class="cust-detail-row"><span>Email / Facebook</span><strong>${escapeHtml(c.contactIdentifier)}</strong></div>
      <div class="cust-detail-row"><span>Phone / WhatsApp</span><strong>${escapeHtml(c.phone)}</strong></div>
      <div class="cust-detail-row"><span>Delivery Address</span><strong>${escapeHtml(c.address || '-')}</strong></div>
      <div class="cust-detail-row"><span>Postal Code</span><strong>${escapeHtml(c.postalCode || '-')}</strong></div>
      <div class="cust-detail-row"><span>Rental NIC / ID Number</span><strong>${escapeHtml(c.nicNumber || 'Not provided yet')}</strong></div>
      <div class="cust-detail-row"><span>Registered On</span><strong>${escapeHtml(c.createdAt || '-')}</strong></div>
      ${idPhotoBlock}
    `;
    document.getElementById('customerDetailsModal').classList.remove('hidden');
  }

  function renderAdminOrders() {
    const tbody = document.getElementById('adminOrdersTbody');
    const countEl = document.getElementById('adminOrderCount');
    countEl.textContent = state.orders.length;

    let buySum = 0;
    let rentSum = 0;
    let shootSum = 0;
    state.orders.forEach((o) => {
      if (o.orderType === 'TEST SYNC') return;
      if (o.recordType === 'SHOOT_BOOKING') {
        shootSum += Number(o.totalLkr || 0);
      } else {
        buySum += Number(o.buySubtotal || 0);
        rentSum += Number(o.rentSubtotal || 0);
      }
    });
    const grandIncome = buySum + rentSum + shootSum;
    const buyEl = document.getElementById('adminBuyIncome');
    if (buyEl) {
      buyEl.textContent = formatLkr(buySum);
      document.getElementById('adminRentIncome').textContent = formatLkr(rentSum);
      document.getElementById('adminShootIncome').textContent = formatLkr(shootSum);
      document.getElementById('adminTotalIncome').textContent = formatLkr(grandIncome);
    }

    if (!state.orders.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">No orders recorded yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.orders
      .map((o) => {
        const items = [o.buyItemsSummary, o.rentItemsSummary].filter((x) => x && x !== '-').join(' / ');
        const nicLine = o.customerNic && o.customerNic !== '-' ? `<br/><small>NIC: ${escapeHtml(o.customerNic)}</small>` : '';
        const curStatus = o.status || 'Placed';
        const statusOptions = ORDER_STATUS_STEPS.map(
          (st) => `<option value="${st}" ${curStatus === st ? 'selected' : ''}>${st}</option>`
        ).join('');
        return `
          <tr>
            <td>${escapeHtml(o.timestamp || '')}</td>
            <td><code>${escapeHtml(o.orderId)}</code></td>
            <td>${escapeHtml(o.orderType)}</td>
            <td>${escapeHtml(o.customerName)}<br/><small>${escapeHtml(o.customerPhone)}</small>${nicLine}</td>
            <td>${escapeHtml(items)}</td>
            <td>${formatLkr(o.totalLkr)}</td>
            <td>
              <select data-order-status-select="${escapeHtml(o.orderId)}" style="margin-bottom:0.25rem;">${statusOptions}</select>
              <input type="text" placeholder="Courier" value="${escapeHtml(o.courier || '')}" data-order-courier-input="${escapeHtml(o.orderId)}" style="width:95px;margin-bottom:0.2rem;" />
              <input type="text" placeholder="Tracking #" value="${escapeHtml(o.trackingNumber || '')}" data-order-tracking-input="${escapeHtml(o.orderId)}" style="width:120px;margin-bottom:0.2rem;" />
              <input type="text" placeholder="Track URL" value="${escapeHtml(o.trackingUrl || '')}" data-order-trackurl-input="${escapeHtml(o.orderId)}" style="width:120px;" />
            </td>
            <td>
              <div class="action-row-sm" style="flex-direction:column;">
                <button type="button" class="btn btn-primary btn-sm" data-save-order-track="${escapeHtml(o.orderId)}">Save</button>
                <button type="button" class="btn btn-outline btn-sm" data-open-chat-order="${escapeHtml(o.orderId)}" data-chat-role="owner">Chat</button>
              </div>
            </td>
          </tr>`;
      })
      .join('');
  }

  function renderAdminCatalogLists() {
    const galleryList = document.getElementById('adminGalleryList');
    const shots = getAllPortfolio();
    galleryList.innerHTML = shots.length
      ? shots
          .map(
            (s) => `
            <div class="manage-item-row">
              <img src="${escapeHtml(s.image)}" alt="" class="manage-thumb" />
              <div class="manage-item-meta">
                <strong>${escapeHtml(s.title)}</strong>
                <span>${escapeHtml(s.category)} • ${escapeHtml(s.location)}</span>
              </div>
              <button type="button" class="remove-item-btn" data-del-shot="${escapeHtml(s.id)}">Remove</button>
            </div>`
          )
          .join('')
      : `<p class="section-subtitle">No gallery photos.</p>`;

    const commentsList = document.getElementById('adminCommentsList');
    const comments = getAllComments();
    if (commentsList) {
      commentsList.innerHTML = comments.length
        ? comments
            .map(
              (c) => `
              <div class="manage-item-row">
                <div class="manage-item-meta">
                  <strong>${escapeHtml(c.authorName)} (${Number(c.rating || 5)}⭐)</strong>
                  <span>${escapeHtml(c.text)}</span>
                </div>
                <button type="button" class="remove-item-btn" data-del-comment="${escapeHtml(c.id)}">Remove</button>
              </div>`
            )
            .join('')
        : `<p class="section-subtitle">No comments.</p>`;
    }

    const gearList = document.getElementById('adminGearList');
    const gear = getAllProducts();
    gearList.innerHTML = gear.length
      ? gear
          .map((p) => {
            const tags = [
              p.canBuy ? `Buy: ${formatLkr(p.buyPrice)}` : '',
              p.canRent ? `Rent: ${formatLkr(p.rentPricePerDay)}/d` : ''
            ]
              .filter(Boolean)
              .join(' • ');
            return `
            <div class="manage-item-row">
              <img src="${escapeHtml(p.image)}" alt="" class="manage-thumb" />
              <div class="manage-item-meta">
                <strong>${escapeHtml(p.name)}</strong>
                <span>${escapeHtml(p.categoryLabel)} • ${escapeHtml(tags)}</span>
              </div>
              <button type="button" class="remove-item-btn" data-del-gear="${escapeHtml(p.id)}">Remove</button>
            </div>`;
          })
          .join('')
      : `<p class="section-subtitle">No gear items.</p>`;

    const framesList = document.getElementById('adminFramesList');
    const frames = getAllFrames();
    framesList.innerHTML = frames.length
      ? frames
          .map(
            (f) => `
            <div class="manage-item-row">
              <img src="${escapeHtml(f.image)}" alt="" class="manage-thumb" />
              <div class="manage-item-meta">
                <strong>${escapeHtml(f.name)}</strong>
                <span>${escapeHtml(f.size)} • ${formatLkr(f.priceLkr)}</span>
              </div>
              <button type="button" class="remove-item-btn" data-del-frame="${escapeHtml(f.id)}">Remove</button>
            </div>`
          )
          .join('')
      : `<p class="section-subtitle">No photo frames listed.</p>`;

    const tyCfg = getThankYouConfig();
    document.getElementById('editTy5x7Price').value = tyCfg.sizes[0].pricePerCard;
    document.getElementById('editTy6x8Price').value = tyCfg.sizes[1].pricePerCard;
    document.getElementById('editTyCreationFee').value = tyCfg.creationFee;
  }

  function deleteCatalogItem(kind, id) {
    if (kind === 'portfolio') {
      state.customPortfolio = state.customPortfolio.filter((x) => x.id !== id);
      if (!state.deletedIds.portfolio.includes(id)) state.deletedIds.portfolio.push(id);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_PORTFOLIO, JSON.stringify(state.customPortfolio));
      deleteDocFromFirestore('portfolio', id);
      renderPortfolio();
    } else if (kind === 'products') {
      state.customGear = state.customGear.filter((x) => x.id !== id);
      if (!state.deletedIds.products.includes(id)) state.deletedIds.products.push(id);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_GEAR, JSON.stringify(state.customGear));
      deleteDocFromFirestore('products', id);
      renderBuyGear();
      renderRentGear();
    } else if (kind === 'frames') {
      state.customFrames = state.customFrames.filter((x) => x.id !== id);
      if (!state.deletedIds.frames.includes(id)) state.deletedIds.frames.push(id);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_FRAMES, JSON.stringify(state.customFrames));
      deleteDocFromFirestore('frames', id);
      renderFrames();
    } else if (kind === 'comments') {
      state.customComments = state.customComments.filter((x) => x.id !== id);
      if (!state.deletedIds.comments.includes(id)) state.deletedIds.comments.push(id);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_COMMENTS, JSON.stringify(state.customComments));
      deleteDocFromFirestore('comments', id);
      renderComments();
    }
    localStorage.setItem(STORAGE_KEYS.DELETED_IDS, JSON.stringify(state.deletedIds));
    renderAdminCatalogLists();
    showToast('Removed successfully.');
  }

  function exportCsvFile(filename, headers, rows) {
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportOrdersCsv() {
    if (!state.orders.length) {
      showToast('No orders to export yet.');
      return;
    }
    exportCsvFile(
      `drio-studio-orders-${todayISO()}.csv`,
      ['Timestamp', 'Order ID', 'Type', 'Customer', 'Phone', 'NIC', 'Pickup/Delivery', 'Buy Items', 'Rent Items', 'Rent Start', 'Rent End', 'Total LKR', 'Notes'],
      state.orders.map((o) => [
        o.timestamp,
        o.orderId,
        o.orderType,
        o.customerName,
        o.customerPhone,
        o.customerNic || '',
        o.fulfillment || '',
        o.buyItemsSummary || '',
        o.rentItemsSummary || '',
        o.rentStartDate || '',
        o.rentEndDate || '',
        o.totalLkr || 0,
        o.notes || ''
      ])
    );
  }

  function exportCustomersCsv() {
    if (!state.customers.length) {
      showToast('No customer sign-ups to export yet.');
      return;
    }
    exportCsvFile(
      `drio-studio-customers-${todayISO()}.csv`,
      ['Date', 'Customer ID', 'Method', 'Name', 'Phone', 'Email / FB', 'Address', 'Postal Code', 'NIC Number', 'Status'],
      state.customers.map((c) => [
        c.createdAt,
        c.customerId,
        c.signupMethod,
        c.fullName,
        c.phone,
        c.contactIdentifier,
        c.address || '',
        c.postalCode || '',
        c.nicNumber || '-',
        c.accountStatus || 'Pending'
      ])
    );
  }

  /* ==================== EVENT BINDINGS ==================== */
  function bindEvents() {
    // Disable right-click context menu
    document.addEventListener('contextmenu', (e) => e.preventDefault());

    // Block common DevTools & View Source shortcuts

    setupDropzone('frameOrderPhotoDropzone', 'frameOrderPhotoFile', async (file) => {
      try {
        const dataUrl = await compressImageFile(file, 1000, 0.82);
        state.pendingFrameOrderPhoto = dataUrl;
        const preview = document.getElementById('frameOrderPhotoPreview');
        const wrap = document.getElementById('frameOrderPhotoPreviewWrap');
        const statusEl = document.getElementById('frameOrderPhotoStatus');
        const badge = document.getElementById('frameUploadBadge');
        if (preview) preview.src = dataUrl;
        if (wrap) wrap.classList.remove('hidden');
        if (statusEl) statusEl.textContent = `Selected: ${file.name} ✅`;
        if (badge) badge.textContent = 'Photo Ready ✅';
        showToast('Photo attached for your Frame order!');
      } catch {
        showToast('Could not read photo file.');
      }
    });

    document.getElementById('clearFrameOrderPhotoBtn')?.addEventListener('click', () => {
      state.pendingFrameOrderPhoto = '';
      document.getElementById('frameOrderPhotoPreviewWrap')?.classList.add('hidden');
      const badge = document.getElementById('frameUploadBadge');
      if (badge) badge.textContent = 'No photo selected';
    });

    document.getElementById('profilePageOpenAuthBtn')?.addEventListener('click', () => {
      document.getElementById('openAuthBtn')?.click();
    });

    document.getElementById('profilePageRefreshBtn')?.addEventListener('click', () => {
      renderCustomerOrders();
      renderProfilePage();
      showToast('Orders refreshed');
    });

    document.getElementById('profilePageLogoutBtn')?.addEventListener('click', () => {
      document.getElementById('customerSignOutBtn')?.click();
      renderProfilePage();
    });

    document.getElementById('darazOrderTabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-daraz-tab]');
      if (!btn) return;
      document.querySelectorAll('#darazOrderTabs .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.darazOrderTab = btn.dataset.darazTab;
      renderProfilePage();
    });

    document.getElementById('profilePageOrdersList')?.addEventListener('click', (e) => {
      const cancelBtn = e.target.closest('[data-cancel-order]');
      if (cancelBtn) return cancelCustomerOrder(cancelBtn.dataset.cancelOrder);
      const confirmBtn = e.target.closest('[data-confirm-order]');
      if (confirmBtn) return confirmOrderDelivered(confirmBtn.dataset.confirmOrder);
      const chatBtn = e.target.closest('[data-open-chat-order]');
      if (chatBtn) return openOrderChatModal(chatBtn.dataset.openChatOrder, chatBtn.dataset.chatRole || 'customer');
    });

    document.getElementById('profilePageEditForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.currentCustomer) return;
      state.currentCustomer.fullName = document.getElementById('ppEditName').value.trim();
      state.currentCustomer.phone = document.getElementById('ppEditPhone').value.trim();
      state.currentCustomer.email = document.getElementById('ppEditEmail').value.trim();
      state.currentCustomer.address = document.getElementById('ppEditAddress').value.trim();
      state.currentCustomer.postalCode = document.getElementById('ppEditPostal').value.trim();
      const idx = state.customers.findIndex((c) => c.customerId === state.currentCustomer.customerId);
      if (idx !== -1) state.customers[idx] = state.currentCustomer;
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
      localStorage.setItem(STORAGE_KEYS.CURRENT_CUSTOMER, JSON.stringify(state.currentCustomer));
      syncRecordToFirestore('customers', state.currentCustomer.customerId, state.currentCustomer);
      syncCustomerToUI();
      renderProfilePage();
      showToast('Profile details saved!');
    });

    document.addEventListener('keydown', (e) => {
      const key = (e.key || '').toUpperCase();
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && (key === 'I' || key === 'J' || key === 'C')) ||
        (e.ctrlKey && key === 'U')
      ) {
        e.preventDefault();
        return false;
      }
    });
    document.addEventListener('click', (e) => {
      const navEl = e.target.closest('[data-nav-page]');
      if (!navEl) return;
      e.preventDefault();
      navigateToPage(navEl.dataset.navPage);
    });

    window.addEventListener('hashchange', () => {
      navigateToPage(resolveInitialPage(), false);
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('mobileNav').classList.toggle('open');
    });

    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeChoice));
    });
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
    });

    const openAuthModal = () => {
      syncCustomerToUI();
      document.getElementById('authModal').classList.remove('hidden');
      document.getElementById('mobileNav').classList.remove('open');
    };
    document.getElementById('openAuthBtn').addEventListener('click', openAuthModal);
    document.getElementById('mobileAuthBtn').addEventListener('click', openAuthModal);
    document.getElementById('closeAuthModalBtn').addEventListener('click', () => {
      document.getElementById('authModal').classList.add('hidden');
    });

    const setAuthViewMode = (mode) => {
      const isLogin = mode === 'login';
      document.getElementById('signupFlowPane').classList.toggle('hidden', isLogin);
      document.getElementById('loginFlowPane').classList.toggle('hidden', !isLogin);
      if (!state.currentCustomer) {
        document.getElementById('authModalHeading').textContent = isLogin ? 'Log in' : 'Sign up';
      }
    };

    document.getElementById('switchToLoginBtn').addEventListener('click', () => setAuthViewMode('login'));
    document.getElementById('switchToSignupBtn').addEventListener('click', () => setAuthViewMode('signup'));

    document.querySelectorAll('[data-policy-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showToast(
          btn.dataset.policyType === 'terms'
            ? 'DRIO Studio Terms: Valid NIC photo required for gear rentals.'
            : 'DRIO Studio Privacy: Your phone, email & ID are kept strictly for orders & rentals.'
        );
      });
    });

    document.getElementById('sendSmsCodeBtn').addEventListener('click', sendSmsVerificationCode);
    document.getElementById('resendOtpBtn').addEventListener('click', sendSmsVerificationCode);
    document.getElementById('changePhoneBtn').addEventListener('click', () => {
      document.getElementById('customerSignupForm').classList.add('hidden');
      document.getElementById('smsStep1Box').classList.remove('hidden');
    });

    document.querySelectorAll('[data-social-signup]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const providerName = btn.dataset.socialSignup;
        state.signupProvider = providerName;

        if (firebaseAuth) {
          try {
            const provider =
              providerName === 'Facebook'
                ? new window.firebase.auth.FacebookAuthProvider()
                : new window.firebase.auth.GoogleAuthProvider();
            const result = await firebaseAuth.signInWithPopup(provider);
            const user = result.user;
            if (user) {
              document.getElementById('socialEmailOrFbInput').value = user.email || user.displayName || '';
              document.getElementById('socialFullNameInput').value = user.displayName || '';
              state.pendingSocialAvatar = user.photoURL || '';
              showToast(`${providerName} account verified (${user.email || user.displayName}). Complete details below.`);
            }
          } catch (err) {
            if (err.code !== 'auth/popup-closed-by-user') {
              showToast(`Enter ${providerName} details below to continue.`);
            }
          }
        }

        document.getElementById('smartAccountChooser').classList.remove('hidden');
        renderSmartAccountChooser();
      });
    });

    document.getElementById('rememberedAccountsList').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-pick-cust]');
      if (!chip) return;
      const cust = state.customers.find((c) => c.customerId === chip.dataset.pickCust);
      loginWithCustomerRecord(cust);
    });

    document.getElementById('socialQuickCompleteForm').addEventListener('submit', handleSocialSignupSubmit);

    document.getElementById('quickLoginAccountsList').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-quick-login]');
      if (!chip) return;
      const cust = state.customers.find((c) => c.customerId === chip.dataset.quickLogin);
      loginWithCustomerRecord(cust);
    });

    document.getElementById('customerSignupForm').addEventListener('submit', handleCustomerSignup);
    document.getElementById('customerLoginForm').addEventListener('submit', handleCustomerLogin);

    setupDropzone('profileAvatarDropzone', 'profileAvatarFile', async (file) => {
      if (!state.currentCustomer) return;
      try {
        const dataUrl = await compressImageFile(file, 480, 0.8);
        state.currentCustomer.avatarPhoto = dataUrl;
        const idx = state.customers.findIndex((c) => c.customerId === state.currentCustomer.customerId);
        if (idx !== -1) state.customers[idx].avatarPhoto = dataUrl;
        localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
        localStorage.setItem(STORAGE_KEYS.CURRENT_CUSTOMER, JSON.stringify(state.currentCustomer));
        syncRecordToFirestore('customers', state.currentCustomer.customerId, state.currentCustomer);
        syncCustomerToUI();
        renderAdminCustomers();
        showToast('Profile photo updated!');
      } catch {
        showToast('Could not load image file.');
      }
    });

    document.getElementById('profileUpdateForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.currentCustomer) return;
      state.currentCustomer.fullName = document.getElementById('editProfileName').value.trim();
      state.currentCustomer.phone = document.getElementById('editProfilePhone').value.trim();
      state.currentCustomer.email = document.getElementById('editProfileEmail').value.trim();
      state.currentCustomer.address = document.getElementById('editProfileAddress').value.trim();
      state.currentCustomer.postalCode = document.getElementById('editProfilePostal').value.trim();

      const idx = state.customers.findIndex((c) => c.customerId === state.currentCustomer.customerId);
      if (idx !== -1) state.customers[idx] = state.currentCustomer;
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
      localStorage.setItem(STORAGE_KEYS.CURRENT_CUSTOMER, JSON.stringify(state.currentCustomer));
      syncRecordToFirestore('customers', state.currentCustomer.customerId, state.currentCustomer);
      syncCustomerToUI();
      renderAdminCustomers();
      // showToast('Profile details saved!');
    });

    document.getElementById('goToOwnerControlBtn').addEventListener('click', () => {
      document.getElementById('authModal').classList.add('hidden');
      if (
        state.currentCustomer &&
        (isOwnerEmail(state.currentCustomer.email) || isOwnerEmail(state.currentCustomer.contactIdentifier))
      ) {
        state.adminUnlocked = true;
        document.getElementById('ownerLoggedEmailLabel').textContent =
          state.currentCustomer.email || state.currentCustomer.contactIdentifier;
        document.getElementById('adminPinGate').classList.add('hidden');
        document.getElementById('adminPanelContent').classList.remove('hidden');
      }
      navigateToPage('control-panel');
    });

    document.getElementById('customerSignOutBtn').addEventListener('click', () => {
      state.currentCustomer = null;
      state.pendingCheckoutIdPhoto = '';
      localStorage.removeItem(STORAGE_KEYS.CURRENT_CUSTOMER);
      if (firebaseAuth) {
        firebaseAuth.signOut().catch(() => {});
      }
      syncCustomerToUI();
      showToast('Logged out.');
    });

    setupDropzone('custIdDropzone', 'custIdPhotoFile', async (file) => {
      try {
        const dataUrl = await compressImageFile(file, 720, 0.78);
        state.pendingCheckoutIdPhoto = dataUrl;
        document.getElementById('custIdPhotoPreview').src = dataUrl;
        document.getElementById('custIdPhotoStatus').textContent = 'ID photo attached ✅';
        document.getElementById('custIdPhotoPreviewWrap').classList.remove('hidden');
      } catch {
        showToast('Could not read ID image file.');
      }
    });

    document.getElementById('portfolioFilters').addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-btn');
      if (!btn) return;
      document.querySelectorAll('#portfolioFilters .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.portfolioCategory = btn.dataset.category;
      renderPortfolio();
    });
    document.getElementById('portfolioGrid').addEventListener('click', (e) => {
      const card = e.target.closest('.portfolio-card');
      if (card) openLightbox(card.dataset.shotId);
    });

    setupDropzone('commentMediaDropzone', 'commentMediaFile', async (file) => {
      const preview = document.getElementById('commentMediaPreview');
      try {
        if (file.type.startsWith('video/')) {
          const vid = await readVideoFile(file);
          state.pendingCommentMedia = { type: 'video', src: vid.src, persisted: vid.persisted };
          preview.innerHTML = `<video src="${escapeHtml(vid.src)}" controls playsinline></video>`;
        } else {
          const imgSrc = await compressImageFile(file, 800, 0.78);
          state.pendingCommentMedia = { type: 'image', src: imgSrc, persisted: true };
          preview.innerHTML = `<img src="${escapeHtml(imgSrc)}" alt="Upload preview" />`;
        }
        preview.classList.remove('hidden');
      } catch {
        showToast('Could not read uploaded photo/video.');
      }
    });

    document.getElementById('commentForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const authorName = document.getElementById('commentAuthorInput').value.trim();
      const rating = Number(document.getElementById('commentRatingSelect').value || 5);
      const text = document.getElementById('commentTextInput').value.trim();
      const media = state.pendingCommentMedia;

      const commentObj = {
        id: `cmt-${Date.now()}`,
        authorName,
        authorAvatar: state.currentCustomer?.avatarPhoto || '',
        rating,
        text,
        mediaType: media ? media.type : '',
        mediaSrc: media ? media.src : '',
        createdAt: todayISO()
      };

      state.customComments.unshift(commentObj);
      const persistList = state.customComments
        .filter((c) => !(c.mediaType === 'video' && String(c.mediaSrc).startsWith('blob:')))
        .slice(0, 60);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_COMMENTS, JSON.stringify(persistList));
      if (commentObj.mediaType !== 'video' || !String(commentObj.mediaSrc).startsWith('blob:')) {
        syncRecordToFirestore('comments', commentObj.id, commentObj);
      }

      state.pendingCommentMedia = null;
      document.getElementById('commentMediaPreview').classList.add('hidden');
      document.getElementById('commentMediaPreview').innerHTML = '';
      e.target.reset();
      renderComments();
      renderAdminCatalogLists();
      showToast('Thank you! Your comment is live.');
    });

    document.getElementById('buyCategoryFilters').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip-btn');
      if (!btn) return;
      document.querySelectorAll('#buyCategoryFilters .chip-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.buyCategory = btn.dataset.cat;
      renderBuyGear();
    });
    document.getElementById('buySearchInput').addEventListener('input', (e) => {
      state.buySearch = e.target.value;
      renderBuyGear();
    });
    document.getElementById('buyGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-id]');
      if (btn) addToCart(btn.dataset.addId, 'buy');
    });

    document.getElementById('rentCategoryFilters').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip-btn');
      if (!btn) return;
      document.querySelectorAll('#rentCategoryFilters .chip-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.rentCategory = btn.dataset.cat;
      renderRentGear();
    });
    document.getElementById('rentSearchInput').addEventListener('input', (e) => {
      state.rentSearch = e.target.value;
      renderRentGear();
    });
    document.getElementById('rentGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-id]');
      if (btn) addToCart(btn.dataset.addId, 'rent');
    });

    document.getElementById('rentQuickDurations').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rent-days]');
      if (!btn) return;
      const days = Number(btn.dataset.rentDays || 1);
      handleDateChange(state.rentDates.start, addDaysISO(state.rentDates.start, days));
    });

    document.getElementById('globalRentStart').addEventListener('change', (e) => {
      handleDateChange(e.target.value, state.rentDates.end);
    });
    document.getElementById('globalRentEnd').addEventListener('change', (e) => {
      handleDateChange(state.rentDates.start, e.target.value);
    });
    document.getElementById('bagRentStart').addEventListener('change', (e) => {
      handleDateChange(e.target.value, state.rentDates.end);
    });
    document.getElementById('bagRentEnd').addEventListener('change', (e) => {
      handleDateChange(state.rentDates.start, e.target.value);
    });

    document.getElementById('printsTabSwitch').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-prints-tab]');
      if (btn) applyPrintsSubTab(btn.dataset.printsTab);
    });
    document.getElementById('tySizeOptions').addEventListener('click', (e) => {
      const card = e.target.closest('.size-option-card');
      if (!card) return;
      state.thankYou.sizeId = card.dataset.tySize;
      renderThankYouSizeButtons();
      updateThankYouSummaryUI();
    });
    document.getElementById('tyCardQtyInput').addEventListener('input', (e) => {
      state.thankYou.qty = e.target.value;
      updateThankYouSummaryUI();
    });
    document.getElementById('tyAddToBagBtn').addEventListener('click', () => addThankYouCardsToBag(false));
    document.getElementById('tyBuyNowBtn').addEventListener('click', () => addThankYouCardsToBag(true));
    document.getElementById('framesGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-frame]');
      if (btn) addFrameToBag(btn.dataset.addFrame);
    });

    document.getElementById('openBagBtn').addEventListener('click', openBagDrawer);
    document.getElementById('floatingBagPill').addEventListener('click', openBagDrawer);
    document.getElementById('closeBagBtn').addEventListener('click', closeBagDrawer);
    document.getElementById('bagBackdrop').addEventListener('click', closeBagDrawer);

    document.getElementById('bagDrawerBody').addEventListener('click', (e) => {
      const qtyBtn = e.target.closest('[data-qty-id]');
      if (qtyBtn) {
        updateCartQty(qtyBtn.dataset.qtyId, qtyBtn.dataset.qtyMode, Number(qtyBtn.dataset.delta));
        return;
      }
      const rmBtn = e.target.closest('[data-rm-id]');
      if (rmBtn) removeFromCart(rmBtn.dataset.rmId, rmBtn.dataset.rmMode);
    });

    document.getElementById('checkoutForm').addEventListener('submit', handleOrderSubmit);

    document.getElementById('packagesGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.book-pkg-btn');
      if (btn) openShootModal(btn.dataset.pkgName, btn.dataset.pkgPrice);
    });
    document.getElementById('closeLightboxBtn').addEventListener('click', () => {
      document.getElementById('lightboxModal').classList.add('hidden');
    });
    document.getElementById('lightboxBookBtn').addEventListener('click', (e) => {
      document.getElementById('lightboxModal').classList.add('hidden');
      openShootModal(`${e.target.dataset.shootType || 'Custom'} Photoshoot`, 0);
    });
    document.getElementById('closeShootModalBtn').addEventListener('click', () => {
      document.getElementById('shootModal').classList.add('hidden');
    });
    document.getElementById('shootBookingForm').addEventListener('submit', handleShootBookingSubmit);

    document.querySelectorAll('[data-copy-target]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const text = document.getElementById(btn.dataset.copyTarget)?.textContent || '';
        try {
          await navigator.clipboard.writeText(text);
          showToast('Copied to clipboard!');
        } catch {
          showToast(text);
        }
      });
    });

    document.getElementById('adminLoginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('adminEmailInput').value.trim().toLowerCase();
      const pin = document.getElementById('adminPinInput').value.trim();
      const expectedEmail = (window.DRIO_CONFIG.ownerEmail || window.DRIO_CONFIG.email || '').trim().toLowerCase();
      const expectedPin = window.DRIO_CONFIG.adminPin || '2027Drio';

      if (email !== expectedEmail) {
        showToast('Access denied — only the Owner email can sign in.');
        return;
      }
      if (pin !== expectedPin) {
        showToast('Incorrect Studio PIN.');
        return;
      }

      state.adminUnlocked = true;
      document.getElementById('ownerLoggedEmailLabel').textContent = expectedEmail;
      document.getElementById('adminPinGate').classList.add('hidden');
      document.getElementById('adminPanelContent').classList.remove('hidden');
      renderAdminCustomers();
      renderAdminOrders();
      renderAdminCatalogLists();
      showToast('Signed in to Owner Control Panel.');
    });

    document.getElementById('adminSignOutBtn').addEventListener('click', () => {
      state.adminUnlocked = false;
      document.getElementById('adminPinInput').value = '';
      document.getElementById('adminPanelContent').classList.add('hidden');
      document.getElementById('adminPinGate').classList.remove('hidden');
      showToast('Owner Control Panel locked.');
    });

    document.querySelectorAll('[data-admin-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        document.querySelectorAll('[data-admin-tab]').forEach((b) => b.classList.remove('active'));
        tabBtn.classList.add('active');
        const target = tabBtn.dataset.adminTab;
        const paneMap = {
          customers: 'adminTabCustomers',
          orders: 'adminTabOrders',
          gallery: 'adminTabGallery',
          gear: 'adminTabGear',
          prints: 'adminTabPrints',
          sheets: 'adminTabSheets'
        };
        Object.entries(paneMap).forEach(([key, id]) => {
          document.getElementById(id).classList.toggle('hidden', key !== target);
        });
      });
    });

    document.getElementById('adminCustomersTbody').addEventListener('click', (e) => {
      const detBtn = e.target.closest('[data-cust-detail]');
      if (detBtn) return openCustomerDetailsModal(detBtn.dataset.custDetail);

      const appBtn = e.target.closest('[data-cust-approve]');
      if (appBtn) return setCustomerAccountStatus(appBtn.dataset.custApprove, 'Approved');

      const banBtn = e.target.closest('[data-cust-ban]');
      if (banBtn) return setCustomerAccountStatus(banBtn.dataset.custBan, 'Banned');
    });

    document.getElementById('closeCustDetailsBtn').addEventListener('click', () => {
      document.getElementById('customerDetailsModal').classList.add('hidden');
    });

    setupDropzone('newPhotoDropzone', 'newPhotoFile', async (file) => {
      state.pendingPhotoUpload = await compressImageFile(file, 1000, 0.8);
      document.getElementById('newPhotoFileStatus').textContent = `Uploaded: ${file.name} ✅`;
    });

    setupDropzone('newGearDropzone', 'newGearFile', async (file) => {
      state.pendingGearUpload = await compressImageFile(file, 900, 0.8);
      document.getElementById('newGearFileStatus').textContent = `Uploaded: ${file.name} ✅`;
      document.getElementById('aiGearPreviewImg').src = state.pendingGearUpload;
      document.getElementById('aiGearPreviewStatus').textContent = 'Photo ready ✅';
      document.getElementById('aiGearPreviewWrap').classList.remove('hidden');
    });

    setupDropzone('newFrameDropzone', 'newFrameFile', async (file) => {
      state.pendingFrameUpload = await compressImageFile(file, 900, 0.8);
      document.getElementById('newFrameFileStatus').textContent = `Uploaded: ${file.name} ✅`;
    });

    document.getElementById('generateAiGearImgBtn').addEventListener('click', handleAiGearGenerate);

    document.getElementById('quickAddPhotoForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const imageSrc = state.pendingPhotoUpload || document.getElementById('newPhotoImage').value.trim();
      if (!imageSrc) {
        showToast('Please drag & drop a photo or paste an image URL.');
        return;
      }
      const newShot = {
        id: `shot-custom-${Date.now()}`,
        title: document.getElementById('newPhotoTitle').value.trim(),
        category: document.getElementById('newPhotoCategory').value,
        camera: document.getElementById('newPhotoCamera').value.trim() || 'DRIO Studio Pro Rig',
        location: document.getElementById('newPhotoLocation').value.trim() || 'Embilipitiya',
        image: imageSrc,
        description: 'Captured by DRIO Studio, Panamura, Embilipitiya.'
      };
      state.customPortfolio.unshift(newShot);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_PORTFOLIO, JSON.stringify(state.customPortfolio));
      syncRecordToFirestore('portfolio', newShot.id, newShot);
      state.pendingPhotoUpload = '';
      document.getElementById('newPhotoFileStatus').textContent = 'No file chosen yet';
      renderPortfolio();
      renderAdminCatalogLists();
      e.target.reset();
      showToast(`Uploaded "${newShot.title}" to Gallery!`);
    });

    document.getElementById('quickAddGearForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const buyPrice = Number(document.getElementById('newGearBuyPrice').value || 0);
      const rentPrice = Number(document.getElementById('newGearRentPrice').value || 0);
      if (buyPrice <= 0 && rentPrice <= 0) {
        showToast('Enter a Buy Price and/or Rent/Day Price.');
        return;
      }
      const cat = document.getElementById('newGearCategory').value;
      const catMap = {
        cameras: 'Camera',
        lenses: 'Lens',
        flashes: 'Flash & Strobe',
        lights: 'Studio Lights',
        batteries: 'Batteries & Power',
        accessories: 'Camera Gear'
      };
      const imageSrc =
        state.pendingGearUpload ||
        document.getElementById('newGearImage').value.trim() ||
        'assets/images/gear-camera.jpg';

      const newProduct = {
        id: `custom-${Date.now()}`,
        name: document.getElementById('newGearName').value.trim(),
        category: cat,
        categoryLabel: catMap[cat] || 'Camera Gear',
        brand: document.getElementById('newGearBrand').value.trim() || 'DRIO Store',
        image: imageSrc,
        badge: 'New Arrival',
        canBuy: buyPrice > 0,
        buyPrice,
        canRent: rentPrice > 0,
        rentPricePerDay: rentPrice,
        stockStatus: 'In Stock',
        specs: document.getElementById('newGearSpecs').value.trim() || 'Available at DRIO Studio Panamura'
      };
      state.customGear.unshift(newProduct);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_GEAR, JSON.stringify(state.customGear));
      syncRecordToFirestore('products', newProduct.id, newProduct);
      state.pendingGearUpload = '';
      document.getElementById('newGearFileStatus').textContent = 'Or generate one with AI below';
      document.getElementById('aiGearPreviewWrap').classList.add('hidden');
      renderBuyGear();
      renderRentGear();
      renderAdminCatalogLists();
      e.target.reset();
      showToast(`Added "${newProduct.name}" to Store/Rent!`);
    });

    document.getElementById('updateThankYouPricesForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.tyOverrides = {
        price5x7: Number(document.getElementById('editTy5x7Price').value || 70),
        price6x8: Number(document.getElementById('editTy6x8Price').value || 80),
        creationFee: Number(document.getElementById('editTyCreationFee').value || 600)
      };
      localStorage.setItem(STORAGE_KEYS.TY_OVERRIDES, JSON.stringify(state.tyOverrides));
      syncRecordToFirestore('config', 'thankYouOverrides', state.tyOverrides);
      renderThankYouSizeButtons();
      updateThankYouSummaryUI();
      showToast('Updated Thank You Card prices!');
    });

    document.getElementById('quickAddFrameForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const imageSrc =
        state.pendingFrameUpload ||
        document.getElementById('newFrameImage').value.trim() ||
        'assets/images/portfolio-portrait.jpg';
      const newFrame = {
        id: `frame-custom-${Date.now()}`,
        name: document.getElementById('newFrameName').value.trim(),
        size: document.getElementById('newFrameSize').value.trim(),
        finish: document.getElementById('newFrameFinish').value.trim() || 'Studio Laminated Frame',
        priceLkr: Number(document.getElementById('newFramePrice').value || 0),
        image: imageSrc,
        badge: 'Studio Frame'
      };
      state.customFrames.unshift(newFrame);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_FRAMES, JSON.stringify(state.customFrames));
      syncRecordToFirestore('frames', newFrame.id, newFrame);
      state.pendingFrameUpload = '';
      document.getElementById('newFrameFileStatus').textContent = 'Optional';
      renderFrames();
      renderAdminCatalogLists();
      e.target.reset();
      showToast(`Added "${newFrame.name}"!`);
    });

    document.getElementById('adminGalleryList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-shot]');
      if (btn) deleteCatalogItem('portfolio', btn.dataset.delShot);
    });
    document.getElementById('adminCommentsList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-comment]');
      if (btn) deleteCatalogItem('comments', btn.dataset.delComment);
    });
    document.getElementById('adminGearList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-gear]');
      if (btn) deleteCatalogItem('products', btn.dataset.delGear);
    });
    document.getElementById('adminFramesList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-frame]');
      if (btn) deleteCatalogItem('frames', btn.dataset.delFrame);
    });

    document.getElementById('saveWebhookBtn').addEventListener('click', () => {
      const val = document.getElementById('webhookUrlInput').value.trim();
      localStorage.setItem(STORAGE_KEYS.WEBHOOK, val);
      document.getElementById('webhookStatusMsg').textContent = val
        ? '✅ Saved! Silent background sync is active.'
        : 'Cleared saved Webhook URL.';
    });

    document.getElementById('testWebhookBtn').addEventListener('click', async () => {
      const msgEl = document.getElementById('webhookStatusMsg');
      const val = document.getElementById('webhookUrlInput').value.trim();
      if (!val) {
        msgEl.textContent = '⚠️ Paste your Apps Script /exec URL first.';
        return;
      }
      localStorage.setItem(STORAGE_KEYS.WEBHOOK, val);
      msgEl.textContent = 'Sending test row...';

      const res = await sendToGoogleSheet({
        recordType: 'ORDER',
        orderId: generateOrderId('TEST'),
        orderType: 'TEST SYNC',
        customerName: 'DRIO Studio Test',
        customerPhone: window.DRIO_CONFIG.whatsappDisplay,
        customerNic: '-',
        idPhotoStatus: '-',
        fulfillment: 'Studio Manager Test',
        buyItemsSummary: 'Thank You Cards (5x7) Test',
        rentItemsSummary: '-',
        rentStartDate: '-',
        rentEndDate: '-',
        rentDays: 0,
        buySubtotal: 7600,
        rentSubtotal: 0,
        totalLkr: 7600,
        notes: 'Connection test',
        status: 'Test OK'
      });

      msgEl.textContent = res.recorded
        ? '✅ Test row sent! Check your sheet Orders_Rentals & Income_Summary tabs.'
        : `⚠️ Could not reach URL (${res.reason}). Check Deploy access is "Anyone".`;
    });

    document.getElementById('restoreDefaultsBtn').addEventListener('click', () => {
      state.deletedIds = { portfolio: [], products: [], frames: [], comments: [] };
      localStorage.setItem(STORAGE_KEYS.DELETED_IDS, JSON.stringify(state.deletedIds));
      renderPortfolio();
      renderComments();
      renderBuyGear();
      renderRentGear();
      renderFrames();
      renderAdminCatalogLists();
      showToast('Restored all default catalog items.');
    });

    document.getElementById('exportCsvBtn').addEventListener('click', exportOrdersCsv);
    document.getElementById('exportCustomersCsvBtn').addEventListener('click', exportCustomersCsv);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeBagDrawer();
        document.getElementById('lightboxModal').classList.add('hidden');
        document.getElementById('shootModal').classList.add('hidden');
        document.getElementById('authModal').classList.add('hidden');
        document.getElementById('customerDetailsModal').classList.add('hidden');
      }
    });
  }

  /* ==================== CHRISTMAS SNOWFALL CANVAS ==================== */
  function initChristmasSnow() {
    const canvas = document.getElementById('snowCanvas');
    if (!canvas || !window.DRIO_CONFIG?.enableChristmasTheme) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakeCount = width < 720 ? 14 : 26;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.6 + Math.random() * 2.8,
      speedY: 0.45 + Math.random() * 0.9,
      speedX: (Math.random() - 0.5) * 0.45,
      alpha: 0.35 + Math.random() * 0.45,
      crystal: Math.random() > 0.65
    }));

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    function drawCrystal(x, y, r, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.translate(x, y);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 1.4, 0);
        ctx.lineTo(r * 1.4, 0);
        ctx.stroke();
        ctx.rotate(Math.PI / 3);
      }
      ctx.restore();
    }

    let lastFrame = 0;
    function tick(now) {
      if (now - lastFrame < 42) {
        requestAnimationFrame(tick);
        return;
      }
      lastFrame = now;
      ctx.clearRect(0, 0, width, height);
      const isDark = state.theme === 'dark';

      for (const f of flakes) {
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(f.y * 0.015) * 0.25;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        const color = isDark
          ? `rgba(255, 255, 255, ${f.alpha})`
          : `rgba(120, 155, 200, ${Math.min(0.65, f.alpha + 0.1)})`;

        if (f.crystal) {
          drawCrystal(f.x, f.y, f.r, color);
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        }
      }
      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  /* ==================== INIT ==================== */
  function init() {
    initFirebaseServices();
    document.getElementById('currentYear').textContent = new Date().getFullYear();
    if (!state.rentDates.start || !state.rentDates.end || state.rentDates.end <= state.rentDates.start) {
      const start = state.rentDates.start || todayISO();
      state.rentDates = { start, end: addDaysISO(start, 1) };
      localStorage.setItem(STORAGE_KEYS.RENT_DATES, JSON.stringify(state.rentDates));
    }

    applyTheme(state.theme);
    applyLanguage(state.lang);
    syncRentDateInputs();
    syncCustomerToUI();
    renderPortfolio();
    renderComments();
    renderBuyGear();
    renderRentGear();
    renderFrames();
    renderThankYouSizeButtons();
    applyPrintsSubTab('both');
    updateThankYouSummaryUI();
    renderPackages();
    renderBag();
    bindEvents();
    initChristmasSnow();

    if (firestoreDb) {
      const mergeRemoteCatalog = (remoteDocs, defaultsList, customKey, remoteKey, renderFn) => {
        const defaultIds = new Set((defaultsList || []).map((d) => d.id));
        const remoteMap = new Map();
        remoteDocs.forEach((doc) => {
          if (doc && doc.id) remoteMap.set(doc.id, doc);
        });

        // Default items removed from Firestore are treated as deleted
        const nextDeleted = new Set(state.deletedIds[remoteKey] || []);
        defaultIds.forEach((id) => {
          if (!remoteMap.has(id)) {
            nextDeleted.add(id);
          } else {
            nextDeleted.delete(id);
          }
        });
        state.deletedIds[remoteKey] = Array.from(nextDeleted);
        localStorage.setItem(STORAGE_KEYS.DELETED_IDS, JSON.stringify(state.deletedIds));

        const customItems = Array.from(remoteMap.values())
          .filter((d) => !defaultIds.has(d.id))
          .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

        state[customKey] = customItems;
        localStorage.setItem(STORAGE_KEYS[customKey === 'customFrames' ? 'CUSTOM_FRAMES' : customKey === 'customGear' ? 'CUSTOM_GEAR' : 'CUSTOM_PORTFOLIO'], JSON.stringify(customItems));
        renderFn();
        if (state.activePage === 'control-panel') renderAdminCatalogLists();
      };

      firestoreDb.collection('frames').onSnapshot(
        (snap) => {
          if (snap.empty && !state.customFrames.length) return;
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          mergeRemoteCatalog(docs, window.DRIO_FRAMES, 'customFrames', 'frames', renderFrames);
        },
        (err) => console.warn('Firestore frames listener notice:', err)
      );

      firestoreDb.collection('products').onSnapshot(
        (snap) => {
          if (snap.empty && !state.customGear.length) return;
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          mergeRemoteCatalog(docs, window.DRIO_PRODUCTS, 'customGear', 'products', () => {
            renderBuyGear();
            renderRentGear();
          });
        },
        (err) => console.warn('Firestore products listener notice:', err)
      );

      firestoreDb.collection('portfolio').onSnapshot(
        (snap) => {
          if (snap.empty && !state.customPortfolio.length) return;
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          mergeRemoteCatalog(docs, window.DRIO_PORTFOLIO, 'customPortfolio', 'portfolio', renderPortfolio);
        },
        (err) => console.warn('Firestore portfolio listener notice:', err)
      );

      firestoreDb.collection('config').doc('thankYouOverrides').onSnapshot(
        (docSnap) => {
          if (docSnap.exists) {
            state.tyOverrides = docSnap.data();
            localStorage.setItem(STORAGE_KEYS.TY_OVERRIDES, JSON.stringify(state.tyOverrides));
            renderThankYouSizeButtons();
            updateThankYouSummaryUI();
          }
        },
        (err) => console.warn('Firestore config listener notice:', err)
      );

      firestoreDb.collection('comments').limit(100).onSnapshot(
        (snap) => {
          if (snap.empty && !state.customComments.length) return;
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          const defaultIds = new Set((window.DRIO_INITIAL_COMMENTS || []).map((c) => c.id));
          const customComments = docs
            .filter((c) => !defaultIds.has(c.id))
            .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
          state.customComments = customComments;
          localStorage.setItem(STORAGE_KEYS.CUSTOM_COMMENTS, JSON.stringify(customComments.slice(0, 60)));
          renderComments();
          if (state.activePage === 'control-panel') renderAdminCatalogLists();
        },
        (err) => console.warn('Firestore comments listener notice:', err)
      );
    }

    if (firestoreDb && firebaseAuth) {
      const loadAndWatchCustomers = () => {
        firestoreDb.collection('customers').limit(200).onSnapshot(
          (snap) => {
            const remoteCusts = snap.docs.map((d) => d.data()).filter(Boolean);
            const byId = new Map();
            remoteCusts.forEach((rc) => {
              const key = String(rc.customerId || rc.email || rc.phone || Math.random());
              byId.set(key, rc);
            });
            state.customers.forEach((lc) => {
              const key = String(lc.customerId || lc.email || lc.phone || Math.random());
              if (!byId.has(key)) byId.set(key, lc);
            });
            state.customers = Array.from(byId.values());
            localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(stripHeavyMediaForStorage(state.customers)));
            syncCustomerToUI();
            renderAdminCustomers();
          },
          (err) => console.warn('Firestore customers listener notice:', err)
        );
      };

      firebaseAuth.onAuthStateChanged((user) => {
        if (user && isOwnerEmail(user.email)) {
          loadAndWatchCustomers();
        }
      });
    }

    navigateToPage(resolveInitialPage(), false);
  }

  document.addEventListener('DOMContentLoaded', init);
})();