/**
 * DRIO Studio — Catalog, Portfolio, Packages & Localization Data (js/data.js)
 */
(function () {
  'use strict';

  const RELAY_URL =
    'https://script.google.com/macros/s/AKfycbzz7DzMO6gl91qjJXs4CSvQaFRQuY4G964iLtPN0Ya7nGIimjFirrpyo6RauTVP6cXTlA/exec';

  window.DRIO_CONFIG = {
    ownerEmail: 'driostudioo@gmail.com',
    whatsappNumber: '94775818552',
    googleSheetWebhookUrl: RELAY_URL,
    whatsappRelayUrl: RELAY_URL,
    whatsappOtpVerifyUrl: RELAY_URL,
    greenApi: {
      apiUrl: 'https://api.green-api.com',
      idInstance: '',
      apiTokenInstance: '',
      ownerWhatsapp: '94775818552',
      disableAppsScriptRelay: true
    },
    firebaseConfig: {
      apiKey: 'AIzaSyAsgPxpcxXnQdPuEEIjivYRUgulODf8DbQ',
      authDomain: 'drio-studio.firebaseapp.com',
      projectId: 'drio-studio',
      storageBucket: 'drio-studio.firebasestorage.app',
      messagingSenderId: '633258501025',
      appId: '1:633258501025:web:a8a4adbda3167476fc61e0',
      measurementId: 'G-T41VCKEDWS'
    }
  };

  window.DRIO_TRANSLATIONS = {
    en: {
      hero_title: 'Capture Moments. Rent Pro Gear.',
      hero_subtitle: 'Studio shoots, camera rentals, custom frames, and thank-you cards in Sri Lanka.'
    },
    si: {
      hero_title: 'මතකයන් සුරකින්න. Pro Gear කුලියට ගන්න.',
      hero_subtitle: 'ශ්‍රී ලංකාවේ Studio shoots, camera rentals, frames සහ thank-you cards.'
    }
  };

  window.DRIO_PORTFOLIO = [
    {
      id: 'shot-1',
      title: 'Outdoor Wedding Editorial',
      category: 'Weddings',
      location: 'Galle Fort',
      camera: 'Sony A7 IV • 85mm f/1.4',
      image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80',
      description: 'Golden hour couple portraits with natural film tones.'
    },
    {
      id: 'shot-2',
      title: 'Studio Portrait Session',
      category: 'Portraits',
      location: 'DRIO Studio',
      camera: 'Canon R6 II • 50mm f/1.2',
      image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=80',
      description: 'Softbox beauty and editorial portrait lighting.'
    },
    {
      id: 'shot-3',
      title: 'Commercial Product Campaign',
      category: 'Commercial',
      location: 'Colombo',
      camera: 'Sony FX3 • 24-70mm GM II',
      image: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=80',
      description: 'Crisp studio lighting for retail and lifestyle launches.'
    }
  ];

  window.DRIO_PRODUCTS = [
    {
      id: 'cam-a7iv',
      name: 'Sony A7 IV Mirrorless Body',
      brand: 'Sony',
      category: 'cameras',
      categoryLabel: 'Cameras',
      specs: '33MP Full-Frame • 4K 60p • Dual CFexpress/SD',
      buyPrice: 785000,
      rentPricePerDay: 14500,
      canBuy: true,
      canRent: true,
      badge: 'Popular',
      image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80'
    },
    {
      id: 'lens-2470gm2',
      name: 'Sony FE 24-70mm f/2.8 GM II',
      brand: 'Sony',
      category: 'lenses',
      categoryLabel: 'Lenses',
      specs: 'Constant f/2.8 • Nano AR II • Weather Sealed',
      buyPrice: 640000,
      rentPricePerDay: 8500,
      canBuy: true,
      canRent: true,
      badge: 'Pro Lens',
      image: 'https://images.unsplash.com/photo-1617005082133-548c4dd27f35?auto=format&fit=crop&w=900&q=80'
    },
    {
      id: 'light-60d',
      name: 'Godox SL-60W / Studio Key Light',
      brand: 'Godox',
      category: 'lighting',
      categoryLabel: 'Lighting',
      specs: '5600K Daylight • Bowens Mount • Quiet Fan',
      buyPrice: 48000,
      rentPricePerDay: 2500,
      canBuy: true,
      canRent: true,
      badge: 'Studio',
      image: 'https://images.unsplash.com/photo-1574717024653-61fd3113856d?auto=format&fit=crop&w=900&q=80'
    }
  ];

  window.DRIO_FRAMES = [
    {
      id: 'frame-a4-oak',
      name: 'A4 Natural Oak Frame',
      size: 'A4 (21 × 29.7 cm)',
      finish: 'Matte acrylic + solid wood border',
      priceLkr: 3200,
      badge: 'Best Seller',
      image: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=900&q=80'
    },
    {
      id: 'frame-12x18-black',
      name: '12×18" Gallery Matte Black Frame',
      size: '12 × 18 Inches',
      finish: 'Archival photo print + wall mount kit',
      priceLkr: 5800,
      badge: 'Gallery',
      image: 'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?auto=format&fit=crop&w=900&q=80'
    }
  ];

  window.DRIO_THANKYOU_CONFIG = {
    creationFee: 600,
    sizes: [
      { id: '4x6', label: '4 × 6 Inches', pricePerCard: 50 },
      { id: '5x7', label: '5 × 7 Inches', pricePerCard: 70 },
      { id: '6x8', label: '6 × 8 Inches', pricePerCard: 95 }
    ]
  };

  window.DRIO_PACKAGES = [
    {
      id: 'pkg-portrait',
      name: 'Signature Portrait Shoot',
      tag: 'Studio / Outdoor',
      priceLkr: 28000,
      features: [
        '1.5 hours shooting session',
        '25 color-graded high-res photos',
        'Online proofing gallery',
        '2 printed 8×12" enlargements'
      ]
    },
    {
      id: 'pkg-event',
      name: 'Event & Highlight Coverage',
      tag: 'Most Booked',
      priceLkr: 65000,
      features: [
        'Up to 5 hours full coverage',
        '150+ edited photos',
        '1-minute social highlight reel',
        'Express 72-hour delivery'
      ]
    }
  ];

  window.DRIO_INITIAL_COMMENTS = [
    {
      authorName: 'Kasun Perera',
      rating: 5,
      text: 'Rented the Sony A7 IV for a weekend shoot—super clean gear and smooth handover.'
    },
    {
      authorName: 'Nethmi Silva',
      rating: 5,
      text: 'Our thank-you cards and framed prints came out crisp and right on time.'
    }
  ];
})();
