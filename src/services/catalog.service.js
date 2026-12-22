(function (global) {
  'use strict';

  /**
   * 100 Realistic Vidarbha & Maharashtra Properties Catalog
   * Used for traffic/cluster performance testing and local-first discovery
   * alongside live Supabase database rows (deduplicated strictly by title + city).
   */
  var PHOTO_SETS = {
    commercial: [
      ['assets/properties/estate_wardha.webp', 'assets/properties/commercial_nashik.webp', 'assets/properties/retreat_lonavala.webp'],
      ['assets/properties/commercial_nashik.webp', 'assets/properties/estate_wardha.webp', 'assets/properties/villa_pune.webp']
    ],
    villa: [
      ['assets/properties/villa_pune.webp', 'assets/properties/villa_alibaug.webp', 'assets/properties/estate_wardha.webp'],
      ['assets/properties/villa_alibaug.webp', 'assets/properties/villa_pune.webp', 'assets/properties/retreat_lonavala.webp']
    ],
    tower: [
      ['assets/properties/penthouse_worli.webp', 'assets/properties/villa_pune.webp', 'assets/properties/commercial_nashik.webp']
    ],
    estate: [
      ['assets/properties/retreat_lonavala.webp', 'assets/properties/estate_wardha.webp', 'assets/properties/villa_alibaug.webp'],
      ['assets/properties/estate_wardha.webp', 'assets/properties/retreat_lonavala.webp', 'assets/properties/commercial_nashik.webp']
    ]
  };

  var LISTERS = [
    { name: 'Rajesh Deshmukh', role: 'Owner', phone: '+91 98220 11402' },
    { name: 'Nitin Kulkarni', role: 'Local Broker', phone: '+91 94221 44510' },
    { name: 'Sunil Patil', role: 'Owner', phone: '+91 97650 32118' },
    { name: 'Meera Joshi', role: 'Local Broker', phone: '+91 98901 77820' },
    { name: 'Prakash Sawant', role: 'Owner', phone: '+91 90112 66405' },
    { name: 'Amit Wankhede', role: 'Local Broker', phone: '+91 98234 51092' },
    { name: 'Suresh Bhoyar', role: 'Owner', phone: '+91 95450 28831' },
    { name: 'Vivek Gadekar', role: 'Local Broker', phone: '+91 98601 22419' },
    { name: 'Sneha Ingole', role: 'Local Broker', phone: '+91 94230 91204' },
    { name: 'Mahesh Raut', role: 'Owner', phone: '+91 97641 55308' }
  ];

  // Real Vidarbha & Maharashtra locations with realistic plot rate ranges (INR/sq.ft)
  var LOCATIONS = [
    // Wardha District (primary focus — 36 entries)
    { city: 'Wardha', area: 'Sawangi Meghe, Paloti Road', areaMr: 'सावंगी मेघे, पलोटी रोड', lat: 20.7204, lng: 78.5736, baseRate: 2100 },
    { city: 'Wardha', area: 'Civil Lines, Near Court', areaMr: 'सिव्हिल लाईन्स, न्यायालय जवळ', lat: 20.7385, lng: 78.5998, baseRate: 3400 },
    { city: 'Wardha', area: 'Sewagram Road', areaMr: 'सेवाग्राम रोड', lat: 20.7384, lng: 78.6594, baseRate: 1450 },
    { city: 'Wardha', area: 'Ramnagar Main Road', areaMr: 'रामनगर मुख्य रस्ता', lat: 20.7518, lng: 78.6132, baseRate: 2450 },
    { city: 'Wardha', area: 'Bachelor Road', areaMr: 'बॅचलर रोड', lat: 20.7440, lng: 78.6062, baseRate: 2700 },
    { city: 'Wardha', area: 'Borgaon Meghe', areaMr: 'बोरगाव मेघे', lat: 20.7130, lng: 78.5910, baseRate: 1600 },
    { city: 'Wardha', area: 'Nalwadi Layout', areaMr: 'नलवाडी लेआउट', lat: 20.7615, lng: 78.6042, baseRate: 1750 },
    { city: 'Wardha', area: 'Master Colony', areaMr: 'मास्टर कॉलनी', lat: 20.7341, lng: 78.6121, baseRate: 2200 },
    { city: 'Hinganghat, Wardha', area: 'NH-44 Bypass Road', areaMr: 'एनएच-४४ बायपास रोड', lat: 20.5565, lng: 78.8427, baseRate: 1250 },
    { city: 'Hinganghat, Wardha', area: 'Wani Road Layout', areaMr: 'वणी रोड लेआउट', lat: 20.5482, lng: 78.8310, baseRate: 1100 },
    { city: 'Arvi, Wardha', area: 'Shree Shyam Nagar', areaMr: 'श्री श्याम नगर', lat: 20.9904, lng: 78.2279, baseRate: 920 },
    { city: 'Deoli, Wardha', area: 'MIDC Link Road', areaMr: 'एमआयडीसी लिंक रोड', lat: 20.6606, lng: 78.4819, baseRate: 850 },
    { city: 'Seloo, Wardha', area: 'Wardha–Nagpur Corridor', areaMr: 'वर्धा-नागपूर महामार्ग', lat: 20.8407, lng: 78.7072, baseRate: 1050 },
    { city: 'Pulgaon, Wardha', area: 'Station Road', areaMr: 'स्टेशन रोड', lat: 20.7280, lng: 78.3280, baseRate: 980 },
    { city: 'Samudrapur, Wardha', area: 'Samruddhi Link Road', areaMr: 'समृद्धी लिंक रोड', lat: 20.6410, lng: 78.9520, baseRate: 760 },
    { city: 'Ashti, Wardha', area: 'Talegaon Road', areaMr: 'तळेगाव रोड', lat: 21.1965, lng: 78.1870, baseRate: 690 },
    // Nagpur District (Vidarbha hub)
    { city: 'Nagpur', area: 'Wardha Road, MIHAN', areaMr: 'वर्धा रोड, मिहान', lat: 21.0558, lng: 79.0512, baseRate: 3900 },
    { city: 'Nagpur', area: 'Manish Nagar', areaMr: 'मनीष नगर', lat: 21.0920, lng: 79.0715, baseRate: 4600 },
    { city: 'Nagpur', area: 'Dharampeth', areaMr: 'धरमपेठ', lat: 21.1422, lng: 79.0620, baseRate: 7800 },
    { city: 'Nagpur', area: 'Besa–Pipla Road', areaMr: 'बेसा-पिपळा रोड', lat: 21.0842, lng: 79.1045, baseRate: 3100 },
    { city: 'Nagpur', area: 'Butibori MIDC Phase 2', areaMr: 'बुटीबोरी एमआयडीसी', lat: 20.9333, lng: 78.9999, baseRate: 1450 },
    { city: 'Nagpur', area: 'Hingna Road', areaMr: 'हिंगणा रोड', lat: 21.1068, lng: 78.9830, baseRate: 2650 },
    // Rest of Vidarbha
    { city: 'Amravati', area: 'Camp Road', areaMr: 'कॅम्प रोड', lat: 20.9374, lng: 77.7796, baseRate: 2800 },
    { city: 'Amravati', area: 'Dastur Nagar', areaMr: 'दस्तूर नगर', lat: 20.9225, lng: 77.7680, baseRate: 2350 },
    { city: 'Chandrapur', area: 'Tukum Extension', areaMr: 'तुकुम विस्तार', lat: 19.9723, lng: 79.2980, baseRate: 2150 },
    { city: 'Yavatmal', area: 'Waghapur Road', areaMr: 'वाघापूर रोड', lat: 20.3888, lng: 78.1204, baseRate: 1850 },
    { city: 'Akola', area: 'Jatharpeth', areaMr: 'जठारपेठ', lat: 20.7002, lng: 77.0082, baseRate: 2450 },
    { city: 'Buldhana', area: 'Chikhli Road', areaMr: 'चिखली रोड', lat: 20.5292, lng: 76.1842, baseRate: 1650 },
    { city: 'Washim', area: 'Risod Highway', areaMr: 'रिसोड महामार्ग', lat: 20.1119, lng: 77.1319, baseRate: 1420 },
    { city: 'Bhandara', area: 'NH-53 Bypass', areaMr: 'एनएच-५३ बायपास', lat: 21.1702, lng: 79.6500, baseRate: 1580 },
    { city: 'Gondia', area: 'Civil Lines Gondia', areaMr: 'सिव्हिल लाईन्स गोंदिया', lat: 21.4624, lng: 80.1920, baseRate: 1820 },
    { city: 'Gadchiroli', area: 'Complex Area', areaMr: 'कॉम्प्लेक्स एरिया', lat: 20.1809, lng: 80.0040, baseRate: 1320 },
    // Key Maharashtra cities
    { city: 'Pune', area: 'Hinjewadi Phase 2', areaMr: 'हिंजवडी फेज २', lat: 18.5913, lng: 73.7389, baseRate: 6800 },
    { city: 'Pune', area: 'Wagholi East', areaMr: 'वाघोली पूर्व', lat: 18.5808, lng: 73.9787, baseRate: 4900 },
    { city: 'Nashik', area: 'Pathardi Phata', areaMr: 'पाथर्डी फाटा', lat: 19.9565, lng: 73.7705, baseRate: 3600 },
    { city: 'Chhatrapati Sambhajinagar', area: 'Beed Bypass', areaMr: 'बीड बायपास', lat: 19.8458, lng: 75.3433, baseRate: 3100 },
    { city: 'Kolhapur', area: 'Tarabai Park', areaMr: 'ताराबाई पार्क', lat: 16.7160, lng: 74.2433, baseRate: 4200 },
    { city: 'Satara', area: 'Shahupuri', areaMr: 'शाहूपुरी', lat: 17.6805, lng: 74.0183, baseRate: 3150 },
    { city: 'Alibaug', area: 'Kihim Coastal Belt', areaMr: 'किहीम किनारा', lat: 18.7165, lng: 72.8758, baseRate: 5400 },
    { city: 'Lonavala', area: 'Tungarli Hills', areaMr: 'तुंगार्ली हिल्स', lat: 18.7652, lng: 73.4103, baseRate: 5100 },
    { city: 'Mumbai', area: 'Powai Lakeview', areaMr: 'पवई लेकव्ह्यू', lat: 19.1197, lng: 72.9051, baseRate: 24500 },
    { city: 'Thane', area: 'Ghodbunder Road', areaMr: 'घोडबंदर रोड', lat: 19.2572, lng: 72.9760, baseRate: 13200 },
    { city: 'Navi Mumbai', area: 'Kharghar Sector 20', areaMr: 'खारघर सेक्टर २०', lat: 19.0473, lng: 73.0699, baseRate: 10800 },
    { city: 'Sangli', area: 'Vishrambag', areaMr: 'विश्रामबाग', lat: 16.8457, lng: 74.6015, baseRate: 3250 },
    { city: 'Solapur', area: 'Vijapur Road', areaMr: 'विजापूर रोड', lat: 17.6380, lng: 75.8990, baseRate: 2700 },
    { city: 'Jalgaon', area: 'Ring Road', areaMr: 'रिंग रोड', lat: 21.0077, lng: 75.5626, baseRate: 2400 },
    { city: 'Latur', area: 'Barshi Road', areaMr: 'बार्शी रोड', lat: 18.4088, lng: 76.5604, baseRate: 2100 },
    { city: 'Nanded', area: 'Taroda Naka', areaMr: 'तरोडा नाका', lat: 19.1680, lng: 77.3120, baseRate: 2250 },
    { city: 'Ahmednagar', area: 'Savedi', areaMr: 'सावेडी', lat: 19.1180, lng: 74.7390, baseRate: 2900 },
    { city: 'Ratnagiri', area: 'Maruti Mandir', areaMr: 'मारुती मंदिर', lat: 16.9902, lng: 73.3120, baseRate: 3450 },
    { city: 'Mahabaleshwar', area: 'Panchgani Tableland Rd', areaMr: 'पाचगणी टेबललँड रोड', lat: 17.9240, lng: 73.7998, baseRate: 4950 }
  ];

  // Deterministic pseudo-random helper so catalog stays consistent across reloads
  function seeded(i) {
    var x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function buildCatalog400() {
    var items = [];
    var total = 400;

    var titleTemplates = {
      commercial: [
        { en: 'East-Facing NA Plot', mr: 'पूर्वमुखी एनए प्लॉट' },
        { en: 'Corner Residential Plot', mr: 'कॉर्नर निवासी प्लॉट' },
        { en: 'RERA Gated Layout Plot', mr: 'रेरा गेटेड लेआउट प्लॉट' },
        { en: 'Road-Touch Ready Plot', mr: 'रोड-टच रेडी प्लॉट' }
      ],
      villa: [
        { en: '3 BHK Independent Home', mr: '३ बीएचके स्वतंत्र घर' },
        { en: '2 BHK Family House', mr: '२ बीएचके कुटुंब घर' },
        { en: 'Duplex Courtyard Home', mr: 'डुप्लेक्स अंगण घर' },
        { en: 'New Ground-Floor House', mr: 'नवीन तळमजला घर' }
      ],
      tower: [
        { en: '2 BHK Ready Flat', mr: '२ बीएचके रेडी फ्लॅट' },
        { en: '3 BHK Balcony Apartment', mr: '३ बीएचके बाल्कनी फ्लॅट' },
        { en: '1 BHK Compact Flat', mr: '१ बीएचके कॉम्पॅक्ट फ्लॅट' },
        { en: 'Corner Lift-Access Flat', mr: 'लिफ्टसह कॉर्नर फ्लॅट' }
      ],
      estate: [
        { en: 'Irrigated Black-Soil Farm', mr: 'बागायती काळी शेतजमीन' },
        { en: 'Highway-Touch Farmland', mr: 'हायवे-टच शेतजमीन' },
        { en: 'Organic Orchard Parcel', mr: 'सेंद्रिय फळबाग जमीन' },
        { en: 'Farmhouse Ready Acreage', mr: 'फार्महाऊस योग्य शेतजमीन' }
      ]
    };

    var typologies = ['commercial', 'villa', 'commercial', 'estate', 'tower'];

    for (var i = 0; i < total; i++) {
      // Weight first 80 items heavily toward Wardha district, remaining across all Vidarbha & Maharashtra
      var loc = i < 80
        ? LOCATIONS[i % 16]
        : LOCATIONS[16 + ((i - 80) % (LOCATIONS.length - 16))];

      var typology = typologies[i % typologies.length];
      var tList = titleTemplates[typology];
      var tmpl = tList[Math.floor(seeded(i + 1) * tList.length)];
      var lister = LISTERS[i % LISTERS.length];
      var galleryPool = PHOTO_SETS[typology];
      var gallery = galleryPool[i % galleryPool.length];

      // Slight deterministic coordinate offset so multiple listings near a hub cluster at zoom out and spread cleanly at zoom in
      var latOffset = (seeded(i * 3 + 7) - 0.5) * 0.045;
      var lngOffset = (seeded(i * 5 + 13) - 0.5) * 0.045;
      var lat = Number((loc.lat + latOffset).toFixed(6));
      var lng = Number((loc.lng + lngOffset).toFixed(6));

      var sqft, acres, lengthFt, widthFt, beds, baths, priceCr;
      if (typology === 'commercial') {
        widthFt = [30, 35, 40, 45][i % 4];
        lengthFt = [40, 45, 50, 60][Math.floor(seeded(i + 11) * 4)];
        sqft = widthFt * lengthFt;
        acres = Number((sqft / 43560).toFixed(2));
        beds = 0; baths = 0;
        priceCr = Number(Math.max(0.11, (sqft * loc.baseRate * (0.85 + seeded(i) * 0.35)) / 10000000).toFixed(2));
      } else if (typology === 'villa') {
        widthFt = [30, 35, 40, 50][i % 4];
        lengthFt = [45, 50, 55, 60][Math.floor(seeded(i + 19) * 4)];
        sqft = widthFt * lengthFt;
        acres = Number((sqft / 43560).toFixed(2));
        beds = tmpl.en.indexOf('2 BHK') !== -1 ? 2 : 3;
        baths = beds;
        priceCr = Number(Math.max(0.28, (sqft * loc.baseRate * 1.45 * (0.9 + seeded(i) * 0.28)) / 10000000).toFixed(2));
      } else if (typology === 'tower') {
        widthFt = [28, 30, 35, 40][i % 4];
        lengthFt = [30, 32, 38, 42][Math.floor(seeded(i + 23) * 4)];
        sqft = tmpl.en.indexOf('1 BHK') !== -1 ? 650 : (tmpl.en.indexOf('3 BHK') !== -1 ? 1480 : 1080);
        acres = 0.02;
        beds = tmpl.en.indexOf('1 BHK') !== -1 ? 1 : (tmpl.en.indexOf('3 BHK') !== -1 ? 3 : 2);
        baths = Math.max(1, beds);
        priceCr = Number(Math.max(0.19, (sqft * loc.baseRate * 1.35 * (0.9 + seeded(i) * 0.25)) / 10000000).toFixed(2));
      } else {
        acres = Number((1.5 + Math.floor(seeded(i + 31) * 14) * 0.5).toFixed(1));
        sqft = Math.round(acres * 43560);
        widthFt = Math.round(Math.sqrt(sqft * 0.8));
        lengthFt = Math.round(sqft / widthFt);
        beds = 0; baths = 1;
        // Vidarbha farmland realistic ~₹8L to ₹28L per acre depending on road access & district
        var perAcreLakh = (loc.city.indexOf('Wardha') !== -1 || loc.city === 'Nagpur') ? (12 + seeded(i) * 14) : (8 + seeded(i) * 12);
        priceCr = Number(Math.max(0.18, (acres * perAcreLakh) / 100).toFixed(2));
      }

      var shortArea = loc.area.split(',')[0];
      var title = tmpl.en + ' · ' + shortArea + ' #' + (i + 1);
      var titleMr = tmpl.mr + ' · ' + loc.areaMr.split(',')[0] + ' #' + (i + 1);

      var pigment = typology === 'villa' ? '#B23C27' : (typology === 'estate' ? '#56634C' : (typology === 'tower' ? '#1D1916' : '#8A4A32'));
      var desc = typology === 'estate'
        ? acres + ' acres of clear-title land near ' + loc.area + ', ' + loc.city + '. Road access, water source nearby, suitable for farming, orchard, or long-term appreciation.'
        : (typology === 'commercial'
          ? 'Clear-title ' + lengthFt + '×' + widthFt + ' ft plot in ' + loc.area + ', ' + loc.city + '. Concrete layout road, electricity pole nearby, ready for immediate registration.'
          : (beds + ' BHK ' + (typology === 'villa' ? 'independent residence' : 'apartment') + ' at ' + loc.area + ', ' + loc.city + '. Good natural light, water supply, and clear ownership papers.'));

      items.push({
        id: 'sa-vidarbha-' + String(i + 1).padStart(3, '0'),
        title: title,
        title_mr: titleMr,
        typology: typology,
        price_cr: priceCr,
        acres: acres,
        sqft: sqft,
        length_ft: lengthFt,
        width_ft: widthFt,
        beds: beds,
        baths: baths,
        location_name: loc.area,
        location_name_mr: loc.areaMr,
        city: loc.city,
        lat: lat,
        lng: lng,
        facade_pigment: pigment,
        lister_name: lister.name,
        lister_role: lister.role,
        lister_phone: lister.phone,
        description: desc,
        description_mr: loc.areaMr + ' येथे क्लिअर-टायटल मालमत्ता. नकाशावर अचूक ठिकाण व लांबी-रुंदी उपलब्ध.',
        primary_image_url: gallery[0],
        gallery_urls: gallery,
        status: 'approved',
        is_featured: i < 10,
        is_seed: true
      });
    }

    return items;
  }

  var CATALOG_400 = buildCatalog400();

  global.SaleAcreCatalog = {
    getListings: function () { return CATALOG_400; },
    count: function () { return CATALOG_400.length; }
  };

  if (typeof angular !== 'undefined') {
    angular.module('saleacre.catalog', [])
      .service('CatalogService', [function () {
        this.getListings = function () { return CATALOG_400; };
        this.count = function () { return CATALOG_400.length; };
      }]);
  }
})(typeof window !== 'undefined' ? window : globalThis);
