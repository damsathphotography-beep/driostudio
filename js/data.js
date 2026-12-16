/**
 * DRIO Studio — Central Configuration & Catalog Data
 * Edit studio contact info, Firebase config, Green-API settings,
 * Google Sheet Webhook URL, Portfolio, Store/Rent Gear, Frames, Cards & Packages.
 */

window.DRIO_CONFIG = {
  studioName: 'DRIO Studio',
  ownerName: 'Sandaru Damsath',
  ownerEmail: 'damsathphotography@gmail.com',
  ownerRole: 'Owner & Lead Photographer',
  ownerPhoto: 'assets/images/owner-sandaru.jpg',
  enableChristmasTheme: true,
  taglineEn: 'Cinema-Grade Photography, Camera Store, Rentals & Print Studio — Embilipitiya',
  taglineSi: 'ඇඹිලිපිටියේ ප්‍රමුඛතම ඡායාරූපකරණ, කැමරා අලෙවි, කුලී සහ රාමු නිර්මාණ සේවාව',
  whatsappDisplay: '077 581 8552',
  whatsappNumber: '94775818552',
  email: 'damsathphotography@gmail.com',
  address: '898, 5th Mile Post, Panamura, Embilipitiya',
  mapQueryUrl: 'https://www.google.com/maps/search/?api=1&query=Panamura+Embilipitiya+Sri+Lanka',
  currency: 'LKR',
  adminPin: '2027Drio',
  // Deployed Google Apps Script Web App URL (/exec) for silent background logging:
  googleSheetWebhookUrl:
    'https://script.google.com/macros/s/AKfycbxBkTzsMR21WoAhz9R_xS6lwUud6pE_3IBsO5xYp7XKXCrh_m_Z-ZNpjduwqZIxhJYt5Q/exec',
  // Firebase Web Configuration
  firebaseConfig: {
    apiKey: 'AIzaSyAsgPxpcxXnQdPuEEIjivYRUgulODf8DbQ',
    authDomain: 'drio-studio.firebaseapp.com',
    projectId: 'drio-studio',
    storageBucket: 'drio-studio.firebasestorage.app',
    messagingSenderId: '633258501025',
    appId: '1:633258501025:web:a8a4adbda3167476fc61e0',
    measurementId: 'G-T41VCKEDWS'
  },
  // Green-API WhatsApp Configuration (add apiTokenInstance when ready to send live WhatsApp OTPs)
  greenApi: {
    idInstance: '710722856019',
    apiTokenInstance: '',
    apiBaseUrl: 'https://api.green-api.com'
  }
};

window.DRIO_THANKYOU_CONFIG = {
  creationFee: 600,
  sizes: [
    { id: '5x7', label: '5 x 7 Inches', pricePerCard: 70, badge: 'Popular' },
    { id: '6x8', label: '6 x 8 Inches', pricePerCard: 80, badge: 'Large' }
  ]
};

window.DRIO_FRAMES = [
  {
    id: 'frame-8x10-ply',
    name: '8 x 10" Plymount Matte Photo Frame',
    size: '8 x 10 Inches',
    finish: 'Borderless Plymount / Matte Lamination',
    priceLkr: 1450,
    image: 'assets/images/portfolio-portrait.jpg',
    badge: 'Studio Favorite'
  },
  {
    id: 'frame-10x12-classic',
    name: '10 x 12" Classic Wood & Glass Frame',
    size: '10 x 12 Inches',
    finish: 'Black / Teak Finish + Anti-Glare Glass',
    priceLkr: 2400,
    image: 'assets/images/portfolio-wedding.jpg',
    badge: 'Best Seller'
  },
  {
    id: 'frame-12x18-wedding',
    name: '12 x 18" Wedding Wall Enlargement Frame',
    size: '12 x 18 Inches',
    finish: 'Gold-Trimmed Luxury Border + UV Print',
    priceLkr: 4200,
    image: 'assets/images/portfolio-wedding.jpg',
    badge: 'Wedding Special'
  },
  {
    id: 'frame-16x24-gallery',
    name: '16 x 24" Grand Gallery Canvas / Box Frame',
    size: '16 x 24 Inches',
    finish: 'Gallery Box Mount + Ready-to-Hang',
    priceLkr: 6800,
    image: 'assets/images/hero-studio.jpg',
    badge: 'Statement Size'
  }
];

window.DRIO_TRANSLATIONS = {
  en: {
    navHome: 'Home',
    navPortfolio: 'Shoots',
    navBuy: 'Buy Gear',
    navRent: 'Rent Gear',
    navPrints: 'Frames & Cards',
    navPackages: 'Packages',
    cartBtn: 'Order',
    heroBadge: 'Embilipitiya • Panamura',
    heroTitle1: 'Capture Stories.',
    heroTitle2: 'Equip Every Frame.',
    heroDesc:
      'Signature wedding, pre-shoot & portrait photography, photo framing, custom thank you cards, plus pro cameras, lenses, flashes & lights to buy or rent.',
    heroCtaBuy: 'Buy Camera Gear',
    heroCtaRent: 'Rent Pro Gear',
    heroCtaPrints: 'Frames & Thank You Cards',
    statShoots: 'Shoots Captured',
    statGear: 'Buy & Rent Gear',
    statSupport: 'Direct WhatsApp Orders',
    homeSummaryEyebrow: 'EXPLORE DRIO STUDIO',
    homeSummaryTitle: 'Everything You Need, One Tap Away',
    homeSummarySub: 'Pick a service below to open its dedicated page cleanly.',
    portfolioEyebrow: 'PHOTOGRAPHY PORTFOLIO',
    portfolioTitle: 'Moments Crafted at DRIO Studio',
    portfolioSubtitle:
      'Explore our latest weddings, golden-hour pre-shoots, and studio portraits. Tap any frame to inspect specs or book.',
    buyEyebrow: 'CAMERA & GEAR STORE',
    buyTitle: 'Buy Brand-New & Certified Gear',
    buySubtitle:
      'Select cameras, lenses, speedlight flashes, batteries, and studio lighting to purchase. Add items to your Order Bag and send straight to WhatsApp.',
    rentEyebrow: 'PRO GEAR RENTAL HUB',
    rentTitle: 'Rent Cameras, Lenses & Lighting',
    rentSubtitle:
      'Pick your shoot dates below to see exact daily and multi-day rental rates, then reserve directly via WhatsApp.',
    printsEyebrow: 'STUDIO PRINT & DESIGN LAB',
    printsTitle: 'Photo Framing & Custom Thank You Cards',
    printsSubtitle:
      'Order custom-designed wedding/event Thank You Cards or premium wall-ready Photo Frames crafted right here in Panamura.',
    searchPlaceholder: 'Search Sony, Canon, 85mm, Godox flash, battery, tripod...',
    packagesEyebrow: 'BOOK A PHOTOSHOOT',
    packagesTitle: 'Signature Shoot Packages & Studio Info',
    packagesSubtitle:
      'Transparent studio & outdoor packages tailored around Embilipitiya, Udawalawe, and islandwide destinations.',
    contactEyebrow: 'VISIT OR MESSAGE US',
    contactTitle: 'DRIO Studio — Panamura, Embilipitiya',
    contactSubtitle:
      'Pick up rented gear, collect photo frames & thank you cards, or plan your upcoming shoot.',
    bagTitle: 'Your Order',
    bagEmptyTitle: 'Your order is empty',
    bagEmptyDesc: 'Add cameras, gear, photo frames, or thank you cards to send your order to WhatsApp.',
    checkoutBtn: 'Send Order to WhatsApp (077 581 8552)',
    adminOpen: 'Studio Manager'
  },
  si: {
    navHome: 'මුල් පිටුව',
    navPortfolio: 'ඡායාරූප',
    navBuy: 'මිලදී ගන්න',
    navRent: 'කුලියට ගන්න',
    navPrints: 'රාමු සහ කාඩ්',
    navPackages: 'පැකේජ',
    cartBtn: 'ඇණවුම',
    heroBadge: 'ඇඹිලිපිටිය • පනාමුර',
    heroTitle1: 'සුන්දර මතකයන්.',
    heroTitle2: 'නිවැරදි කැමරා උපාංග.',
    heroDesc:
      'DRIO Studio වෙතින් Wedding, Pre-shoot සහ Studio ඡායාරූපකරණය, Photo Frame, Thank You Cards සමඟ කැමරා, ලෙන්ස්, ෆ්ලෑෂර්, බැටරි සහ ලයිට් මිලදී ගැනීමට හෝ කුලියට ගැනීමට පහසුකම.',
    heroCtaBuy: 'කැමරා මිලදී ගන්න',
    heroCtaRent: 'කැමරා කුලියට ගන්න',
    heroCtaPrints: 'Photo Frame & Thank You Cards',
    statShoots: 'සාර්ථක ඡායාරූපකරණ',
    statGear: 'මිලදී ගැනීම සහ කුලී',
    statSupport: 'WhatsApp ඇණවුම් සේවාව',
    homeSummaryEyebrow: 'DRIO STUDIO සේවාවන්',
    homeSummaryTitle: 'ඔබට අවශ්‍ය සේවාව තෝරන්න',
    homeSummarySub: 'පහත සේවාවක් ක්ලික් කර එම පිටුවට පහසුවෙන් පිවිසෙන්න.',
    portfolioEyebrow: 'අපගේ ඡායාරූප එකතුව',
    portfolioTitle: 'DRIO Studio විශේෂ ඡායාරූප',
    portfolioSubtitle:
      'අපගේ Wedding, Pre-shoot සහ Studio ඡායාරූප නරඹන්න. ඕනෑම ඡායාරූපයක් ක්ලික් කර විස්තර බලන්න.',
    buyEyebrow: 'කැමරා සහ උපාංග අලෙවිසැල',
    buyTitle: 'කැමරා, ලෙන්ස්, ෆ්ලෑෂර් සහ බැටරි මිලදී ගන්න',
    buySubtitle:
      'ඔබට මිලදී ගැනීමට අවශ්‍ය උපාංග තෝරා Order Bag එකට දමා WhatsApp හරහා ඇණවුම් කරන්න.',
    rentEyebrow: 'කැමරා උපාංග කුලී සේවාව',
    rentTitle: 'කැමරා, ලෙන්ස් සහ ලයිට් කුලියට ගන්න',
    rentSubtitle:
      'ඔබට උපාංග අවශ්‍ය දින තෝරා ගාස්තු බලා WhatsApp හරහා පහසුවෙන් වෙන්කරවා ගන්න.',
    printsEyebrow: 'PHOTO FRAMES & THANK YOU CARDS',
    printsTitle: 'Photo Frame සහ Thank You Cards නිර්මාණය',
    printsSubtitle:
      'ඔබේ Wedding හෝ උත්සවය සඳහා Thank You Cards (5x7 හෝ 6x8) සහ උසස් තත්ත්වයේ Photo Frames ඇණවුම් කරන්න.',
    searchPlaceholder: 'Sony, Canon, 85mm, Godox flash, battery, light සොයන්න...',
    packagesEyebrow: 'ඡායාරූප පැකේජ',
    packagesTitle: 'විශේෂ ඡායාරූපකරණ පැකේජ සහ විස්තර',
    packagesSubtitle:
      'ඇඹිලිපිටිය, උඩවලව සහ දිවයින පුරා ඕනෑම ස්ථානයක ඡායාරූපකරණ සඳහා පැකේජ.',
    contactEyebrow: 'අප හා සම්බන්ධ වන්න',
    contactTitle: 'DRIO Studio — පනාමුර, ඇඹිලිපිටිය',
    contactSubtitle:
      'කුලියට ගන්නා උපාංග, Photo Frames සහ Thank You Cards ලබා ගැනීමට අප වෙත පිවිසෙන්න.',
    bagTitle: 'ඔබේ ඇණවුම් ලැයිස්තුව',
    bagEmptyTitle: 'තවම කිසිවක් තෝරා නැත',
    bagEmptyDesc: 'මිලදී ගැනීමට, කුලියට ගැනීමට, Frame හෝ Thank You Cards තෝරා WhatsApp වෙත යවන්න.',
    checkoutBtn: 'WhatsApp වෙත ඇණවුම යවන්න (077 581 8552)',
    adminOpen: 'Studio Manager'
  }
};

window.DRIO_PORTFOLIO = [
  {
    id: 'shot-1',
    title: 'Kandyan Golden Hour Wedding',
    category: 'Weddings',
    location: 'Embilipitiya • Chandrika Wewa',
    camera: 'Sony A7 IV • 85mm f/1.4 GM',
    image: 'assets/images/portfolio-wedding.jpg',
    description:
      'Warm sunset editorial wedding portraits captured with natural backlit rim light and subtle off-camera fill flash.'
  },
  {
    id: 'shot-2',
    title: 'Low-Key Editorial Studio Portrait',
    category: 'Portraits',
    location: 'DRIO Studio • Panamura',
    camera: 'Canon EOS R6 II • 50mm f/1.2L',
    image: 'assets/images/portfolio-portrait.jpg',
    description:
      'Crisp single-key softbox with hair rim separation inside our Panamura studio lighting bay.'
  },
  {
    id: 'shot-3',
    title: 'Off-Camera Strobe & Lighting Session',
    category: 'Pre-Shoots',
    location: 'Udawalawe & Panamura Studio',
    camera: 'Sony A7 IV • Godox AD200Pro + Trigger',
    image: 'assets/images/gear-lighting.jpg',
    description:
      'High-speed sync strobe and COB LED modifiers sculpted for outdoor golden-hour pre-shoots and night receptions.'
  },
  {
    id: 'shot-4',
    title: 'Cinema Studio & Lighting Set',
    category: 'Studio & Events',
    location: 'DRIO Studio • Main Bay',
    camera: 'FX3 Cinema Line • 24-70mm f/2.8',
    image: 'assets/images/hero-studio.jpg',
    description:
      'Full-frame cinema rigs, COB LED modifiers, and wireless strobe setups ready for commercial shoots & rentals.'
  }
];

window.DRIO_PRODUCTS = [
  {
    id: 'cam-sony-a7iv',
    name: 'Sony Alpha A7 IV Mirrorless Body',
    category: 'cameras',
    categoryLabel: 'Camera',
    brand: 'Sony',
    image: 'assets/images/gear-camera.jpg',
    badge: 'Best Seller',
    canBuy: true,
    buyPrice: 745000,
    canRent: true,
    rentPricePerDay: 9500,
    stockStatus: 'In Stock',
    specs: '33MP Full-Frame • 4K 60p 10-bit • Dual Card Slots • Includes 1x NP-FZ100 Battery'
  },
  {
    id: 'cam-canon-r6ii',
    name: 'Canon EOS R6 Mark II Body',
    category: 'cameras',
    categoryLabel: 'Camera',
    brand: 'Canon',
    image: 'assets/images/gear-camera.jpg',
    badge: 'Pro Hybrid',
    canBuy: true,
    buyPrice: 715000,
    canRent: true,
    rentPricePerDay: 9000,
    stockStatus: 'In Stock',
    specs: '24.2MP Full-Frame • 40fps Electronic Shutter • 4K 60p Oversampled • Dual UHS-II'
  },
  {
    id: 'cam-sony-zve10',
    name: 'Sony ZV-E10 + 16-50mm Kit',
    category: 'cameras',
    categoryLabel: 'Camera',
    brand: 'Sony',
    image: 'assets/images/gear-camera.jpg',
    badge: 'Creator Pick',
    canBuy: true,
    buyPrice: 235000,
    canRent: true,
    rentPricePerDay: 4000,
    stockStatus: 'In Stock',
    specs: '24.2MP APS-C • Flip Screen • Product Showcase AF • Ideal for Vlogs & Reels'
  },
  {
    id: 'lens-70-200',
    name: '70-200mm f/2.8 GM OSS II Telephoto',
    category: 'lenses',
    categoryLabel: 'Lens',
    brand: 'Sony E-Mount',
    image: 'assets/images/gear-lens.jpg',
    badge: 'Wedding King',
    canBuy: true,
    buyPrice: 820000,
    canRent: true,
    rentPricePerDay: 6500,
    stockStatus: 'In Stock',
    specs: 'Constant f/2.8 Aperture • Optical SteadyShot • Fast Quad XD Linear AF Motors'
  },
  {
    id: 'lens-85-14',
    name: 'Sigma 85mm f/1.4 DG DN Art Lens',
    category: 'lenses',
    categoryLabel: 'Lens',
    brand: 'Sony / L-Mount',
    image: 'assets/images/gear-lens.jpg',
    badge: 'Portrait Favorite',
    canBuy: true,
    buyPrice: 345000,
    canRent: true,
    rentPricePerDay: 4000,
    stockStatus: 'In Stock',
    specs: 'Ultra-sharp f/1.4 Prime • Creamy Portrait Bokeh • Weather-Sealed Barrel'
  },
  {
    id: 'lens-50-18',
    name: '50mm f/1.8 STM / FE Prime Lens',
    category: 'lenses',
    categoryLabel: 'Lens',
    brand: 'Canon RF / Sony FE',
    image: 'assets/images/gear-lens.jpg',
    badge: 'Value Prime',
    canBuy: true,
    buyPrice: 78000,
    canRent: true,
    rentPricePerDay: 1800,
    stockStatus: 'In Stock',
    specs: 'Compact Nifty-Fifty • Crisp Low-Light Portraits • Silent Stepping AF Motor'
  },
  {
    id: 'flash-godox-v1',
    name: 'Godox V1 Round-Head TTL Flasher',
    category: 'flashes',
    categoryLabel: 'Flash & Strobe',
    brand: 'Godox (Sony / Canon)',
    image: 'assets/images/gear-lighting.jpg',
    badge: 'Top Rated',
    canBuy: true,
    buyPrice: 88000,
    canRent: true,
    rentPricePerDay: 2200,
    stockStatus: 'In Stock',
    specs: '76Ws Magnetic Round Head • Li-Ion Battery (480 Full Flashes) • Built-in 2.4G Wireless'
  },
  {
    id: 'flash-godox-ad200',
    name: 'Godox AD200Pro Pocket Strobe + Trigger',
    category: 'flashes',
    categoryLabel: 'Flash & Strobe',
    brand: 'Godox',
    image: 'assets/images/gear-lighting.jpg',
    badge: 'Outdoor Strobe',
    canBuy: true,
    buyPrice: 124000,
    canRent: true,
    rentPricePerDay: 3500,
    stockStatus: 'In Stock',
    specs: '200Ws High-Speed Sync 1/8000s • Bare Bulb & Speedlight Heads • Includes XPro Trigger'
  },
  {
    id: 'light-cob-200',
    name: 'Studio 200W Bi-Color COB LED + Octabox',
    category: 'lights',
    categoryLabel: 'Studio Lights',
    brand: 'Amaran / Godox',
    image: 'assets/images/gear-lighting.jpg',
    badge: 'Video & Studio',
    canBuy: true,
    buyPrice: 112000,
    canRent: true,
    rentPricePerDay: 3200,
    stockStatus: 'In Stock',
    specs: '2700K–6500K CRI 96+ • Bowens Mount 90cm Softbox + Heavy Light Stand Included'
  },
  {
    id: 'light-rgb-tube',
    name: 'RGB Pixel LED Light Tube Pair (2x)',
    category: 'lights',
    categoryLabel: 'Studio Lights',
    brand: 'DRIO Studio Gear',
    image: 'assets/images/gear-lighting.jpg',
    badge: 'Event & Music',
    canBuy: true,
    buyPrice: 46000,
    canRent: true,
    rentPricePerDay: 2000,
    stockStatus: 'In Stock',
    specs: '360° RGB Colors • Built-in Rechargeable Battery • App Control + Magnetic Mount'
  },
  {
    id: 'bat-npfz100',
    name: 'NP-FZ100 / LP-E6NH Pro Camera Battery + Dual Charger',
    category: 'batteries',
    categoryLabel: 'Batteries & Power',
    brand: 'Sony / Canon / KingMa',
    image: 'assets/images/gear-accessories.jpg',
    badge: 'Essential',
    canBuy: true,
    buyPrice: 16500,
    canRent: true,
    rentPricePerDay: 800,
    stockStatus: 'In Stock',
    specs: '2280mAh High-Capacity Cell • USB-C Fast Dual Slot LCD Charger • Zero Memory Effect'
  },
  {
    id: 'bat-vmount-99',
    name: '99Wh Mini V-Mount Battery (USB-C PD + D-Tap)',
    category: 'batteries',
    categoryLabel: 'Batteries & Power',
    brand: 'SmallRig / ZGCine',
    image: 'assets/images/gear-accessories.jpg',
    badge: 'All-Day Power',
    canBuy: true,
    buyPrice: 54000,
    canRent: true,
    rentPricePerDay: 1800,
    stockStatus: 'In Stock',
    specs: 'Powers Cameras, Monitors & COB Lights • OLED Voltage Display • Airline Safe 99Wh'
  },
  {
    id: 'acc-gimbal-rs3',
    name: '3-Axis Motorized Camera Gimbal Stabilizer',
    category: 'accessories',
    categoryLabel: 'Camera Gear',
    brand: 'DJI RS Series',
    image: 'assets/images/gear-accessories.jpg',
    badge: 'Smooth Video',
    canBuy: true,
    buyPrice: 168000,
    canRent: true,
    rentPricePerDay: 3500,
    stockStatus: 'In Stock',
    specs: '3kg Payload • Automated Axis Locks • Native Vertical Shooting Mode'
  },
  {
    id: 'acc-tripod-bag',
    name: 'Carbon Travel Tripod + 128GB V60 SD Card Kit',
    category: 'accessories',
    categoryLabel: 'Camera Gear',
    brand: 'K&F Concept / Lexar',
    image: 'assets/images/gear-accessories.jpg',
    badge: 'Bundle Deal',
    canBuy: true,
    buyPrice: 38500,
    canRent: true,
    rentPricePerDay: 1200,
    stockStatus: 'In Stock',
    specs: '360° Ball Head • 165cm Max Height • High-Speed 250MB/s UHS-II SDXC Card'
  }
];

window.DRIO_PACKAGES = [
  {
    id: 'pkg-wedding',
    name: 'Full Wedding & Homecoming Coverage',
    tag: 'Most Popular',
    priceLkr: 145000,
    features: [
      '2 Pro Photographers + Full-Frame Cameras',
      'Unlimited Edited High-Res Digital Gallery',
      '12x24 Story Album (40 Pages) + Framed Enlargement',
      'Studio Flash & Rim Lighting Setup for Reception'
    ]
  },
  {
    id: 'pkg-preshoot',
    name: 'Golden Hour Pre-Shoot / Engagement',
    tag: 'Outdoor / Udawalawe',
    priceLkr: 48000,
    features: [
      '3–4 Hours Location Shoot (Panamura / Udawalawe / Hills)',
      '50+ Signature Color-Graded Retouched Photos',
      'Online Private Gallery + Print-Ready Files',
      'Optional Drone & Smoke/Lighting Add-ons'
    ]
  },
  {
    id: 'pkg-studio',
    name: 'Studio Portrait / Birthday / Product Shoot',
    tag: 'Panamura Studio',
    priceLkr: 18500,
    features: [
      '1.5 Hour Private Studio Session at 898, 5th Mile Post',
      'Multi-Light COB + Softbox Studio Setup',
      '20 Retouched High-Resolution Photographs',
      'Fast 48-Hour WhatsApp & Cloud Delivery'
    ]
  }
];

window.DRIO_INITIAL_COMMENTS = [
  {
    id: 'cmt-1',
    authorName: 'Kavinda & Dilshi',
    rating: 5,
    text: 'Best wedding photography team in Embilipitiya! Sandaru captured every moment beautifully and delivered our 12x18 framed enlargement and Thank You Cards right on time.',
    mediaType: 'image',
    mediaSrc: 'assets/images/portfolio-wedding.jpg',
    createdAt: '2026-12-10'
  },
  {
    id: 'cmt-2',
    authorName: 'Tharindu Jayasinghe',
    rating: 5,
    text: 'Rented the Sony A7 IV + 85mm lens and Godox V1 flash for a 3-day event. Gear was super clean and battery backup lasted all day!',
    mediaType: 'image',
    mediaSrc: 'assets/images/gear-camera.jpg',
    createdAt: '2026-12-13'
  }
];