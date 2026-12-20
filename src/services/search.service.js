(function (global) {
  'use strict';

  var KNOWN_TERMS = [
    'wardha', 'sawangi', 'meghe', 'sewagram', 'hinganghat', 'arvi', 'deoli', 'seloo',
    'ramnagar', 'civil lines', 'nagpur', 'butibori', 'pune', 'alibaug', 'worli', 'nashik',
    'lonavala', 'plot', 'farm', 'flat', 'home', 'house', 'land', 'acre', 'acreage',
    'cheap', 'budget', 'affordable', 'near', 'highway', 'corner', 'rera', 'na'
  ];

  var CATEGORY_SYNONYMS = {
    home: 'villa',
    house: 'villa',
    bungalow: 'villa',
    villa: 'villa',
    flat: 'tower',
    apartment: 'tower',
    bhk: 'tower',
    tower: 'tower',
    penthouse: 'tower',
    farm: 'estate',
    farmland: 'estate',
    agriculture: 'estate',
    agricultural: 'estate',
    acre: 'estate',
    acreage: 'estate',
    estate: 'estate',
    plot: 'commercial',
    land: 'commercial',
    na: 'commercial',
    commercial: 'commercial',
    shop: 'commercial'
  };

  var CATEGORY_LABELS = {
    villa: { en: 'Home', mr: 'घर' },
    tower: { en: 'Flat', mr: 'फ्लॅट' },
    estate: { en: 'Farm', mr: 'शेतजमीन' },
    commercial: { en: 'Plot', mr: 'प्लॉट' }
  };

  var WARDHA_HUBS = [
    { name: 'Wardha', lat: 20.7453, lng: 78.6022 },
    { name: 'Civil Lines', lat: 20.7385, lng: 78.5998 },
    { name: 'Sawangi', lat: 20.7204, lng: 78.5736 },
    { name: 'Sewagram', lat: 20.7384, lng: 78.6594 },
    { name: 'Ramnagar', lat: 20.7518, lng: 78.6132 },
    { name: 'Hinganghat', lat: 20.5565, lng: 78.8427 },
    { name: 'Arvi', lat: 20.9904, lng: 78.2279 },
    { name: 'Deoli', lat: 20.6606, lng: 78.4819 },
    { name: 'Seloo', lat: 20.8407, lng: 78.7072 },
    { name: 'Nagpur', lat: 21.1458, lng: 79.0882 },
    { name: 'Butibori', lat: 20.9333, lng: 78.9999 }
  ];

  // Realistic Wardha-district starter catalog (used alongside live Supabase rows when database has few Wardha entries)
  var WARDHA_LISTINGS = [
    {
      id: 'wardha-plot-sawangi-01',
      title: 'East-Facing NA Plot, Sawangi Meghe',
      title_mr: 'पूर्वमुखी एनए प्लॉट, सावंगी मेघे',
      typology: 'commercial',
      price_cr: 0.32,
      acres: 0.04,
      sqft: 1800,
      length_ft: 60,
      width_ft: 30,
      beds: 0,
      baths: 0,
      location_name: 'Near Paloti Road, Sawangi Meghe',
      location_name_mr: 'पलोटी रोड जवळ, सावंगी मेघे',
      city: 'Wardha',
      lat: 20.7204,
      lng: 78.5736,
      facade_pigment: '#B23C27',
      lister_name: 'Rajesh Deshmukh',
      lister_role: 'Owner',
      lister_phone: '+91 98220 11402',
      description: 'Clear-title NA residential plot near Meghe Hospital and School of Scholars. 30 ft wide concrete layout road, electricity pole and water line ready.',
      description_mr: 'मेघे हॉस्पिटल आणि स्कूल ऑफ स्कॉलर्स जवळ क्लिअर-टायटल एनए प्लॉट. ३० फूट काँक्रीट रस्ता आणि पाणी-वीज उपलब्ध.',
      primary_image_url: 'assets/properties/estate_wardha.webp',
      gallery_urls: ['assets/properties/estate_wardha.webp', 'assets/properties/commercial_nashik.webp'],
      status: 'approved',
      is_featured: true,
      is_seed: true
    },
    {
      id: 'wardha-home-civil-02',
      title: '3 BHK Independent Home, Civil Lines',
      title_mr: '३ बीएचके स्वतंत्र घर, सिव्हिल लाईन्स',
      typology: 'villa',
      price_cr: 0.78,
      acres: 0.05,
      sqft: 2200,
      length_ft: 55,
      width_ft: 40,
      beds: 3,
      baths: 3,
      location_name: 'Near District Court, Civil Lines',
      location_name_mr: 'जिल्हा न्यायालय जवळ, सिव्हिल लाईन्स',
      city: 'Wardha',
      lat: 20.7385,
      lng: 78.5998,
      facade_pigment: '#56634C',
      lister_name: 'Nitin Kulkarni',
      lister_role: 'Local Broker',
      lister_phone: '+91 94221 44510',
      description: 'Well-maintained family house in quiet tree-lined Civil Lines. Covered car parking, borewell, solar water heater, and immediate possession.',
      description_mr: 'सिव्हिल लाईन्सच्या शांत परिसरातील ३ बीएचके स्वतंत्र घर. पार्किंग, बोरवेल आणि सोलर वॉटर हीटरसह.',
      primary_image_url: 'assets/properties/villa_pune.webp',
      gallery_urls: ['assets/properties/villa_pune.webp', 'assets/properties/villa_alibaug.webp'],
      status: 'approved',
      is_featured: true,
      is_seed: true
    },
    {
      id: 'wardha-farm-sewagram-03',
      title: '4.2 Acre Fertile Farm, Sewagram Road',
      title_mr: '४.२ एकर सुपीक शेतजमीन, सेवाग्राम रोड',
      typology: 'estate',
      price_cr: 0.56,
      acres: 4.2,
      sqft: 182952,
      length_ft: 460,
      width_ft: 398,
      beds: 0,
      baths: 1,
      location_name: 'Sewagram–Seloo Link Road',
      location_name_mr: 'सेवाग्राम-सेलू लिंक रोड',
      city: 'Wardha',
      lat: 20.7495,
      lng: 78.6650,
      facade_pigment: '#56634C',
      lister_name: 'Sunil Patil',
      lister_role: 'Owner',
      lister_phone: '+91 97650 32118',
      description: 'Black-soil irrigated farmland with working well, drip setup, and 180 ft tar-road frontage. Suitable for cotton, soybean, or organic orchard.',
      description_mr: 'विहीर, ठिबक सिंचन आणि १८० फूट डांबरी रोड फ्रंटेजसह काळी कसदार शेतजमीन.',
      primary_image_url: 'assets/properties/retreat_lonavala.webp',
      gallery_urls: ['assets/properties/retreat_lonavala.webp', 'assets/properties/estate_wardha.webp'],
      status: 'approved',
      is_featured: true,
      is_seed: true
    },
    {
      id: 'wardha-flat-ramnagar-04',
      title: '2 BHK Ready Flat, Ramnagar',
      title_mr: '२ बीएचके रेडी फ्लॅट, रामनगर',
      typology: 'tower',
      price_cr: 0.34,
      acres: 0.02,
      sqft: 1050,
      length_ft: 35,
      width_ft: 30,
      beds: 2,
      baths: 2,
      location_name: 'Ramnagar Main Road, Wardha',
      location_name_mr: 'रामनगर मुख्य रस्ता, वर्धा',
      city: 'Wardha',
      lat: 20.7518,
      lng: 78.6132,
      facade_pigment: '#1D1916',
      lister_name: 'Meera Joshi',
      lister_role: 'Local Broker',
      lister_phone: '+91 98901 77820',
      description: 'Corner 2nd-floor apartment with lift, reserved parking, 24×7 water supply, and balcony facing open ground. 5 minutes to Wardha Railway Station.',
      description_mr: 'लिफ्ट, पार्किंग आणि २४ तास पाण्यासह कॉर्नर २ बीएचके फ्लॅट. वर्धा रेल्वे स्टेशनपासून ५ मिनिटांवर.',
      primary_image_url: 'assets/properties/penthouse_worli.webp',
      gallery_urls: ['assets/properties/penthouse_worli.webp', 'assets/properties/villa_pune.webp'],
      status: 'approved',
      is_featured: false,
      is_seed: true
    },
    {
      id: 'wardha-plot-deoli-05',
      title: 'Budget Corner Plot, Deoli',
      title_mr: 'बजेट कॉर्नर प्लॉट, देवळी',
      typology: 'commercial',
      price_cr: 0.14,
      acres: 0.03,
      sqft: 1500,
      length_ft: 50,
      width_ft: 30,
      beds: 0,
      baths: 0,
      location_name: 'Near MIDC Road, Deoli',
      location_name_mr: 'एमआयडीसी रोड जवळ, देवळी',
      city: 'Deoli, Wardha',
      lat: 20.6606,
      lng: 78.4819,
      facade_pigment: '#B23C27',
      lister_name: 'Prakash Sawant',
      lister_role: 'Owner',
      lister_phone: '+91 90112 66405',
      description: 'Affordable RERA-registered layout plot near Deoli MIDC. Ideal for first-time buyers or rental room construction.',
      description_mr: 'देवळी एमआयडीसी जवळ परवडणारा रेरा-नोंदणीकृत कॉर्नर प्लॉट.',
      primary_image_url: 'assets/properties/commercial_nashik.webp',
      gallery_urls: ['assets/properties/commercial_nashik.webp', 'assets/properties/estate_wardha.webp'],
      status: 'approved',
      is_featured: false,
      is_seed: true
    },
    {
      id: 'wardha-plot-hinganghat-06',
      title: 'Residential Plot, Hinganghat Bypass',
      title_mr: 'निवासी प्लॉट, हिंगणघाट बायपास',
      typology: 'commercial',
      price_cr: 0.21,
      acres: 0.04,
      sqft: 1600,
      length_ft: 40,
      width_ft: 40,
      beds: 0,
      baths: 0,
      location_name: 'NH-44 Bypass, Hinganghat',
      location_name_mr: 'एनएच-४४ बायपास, हिंगणघाट',
      city: 'Hinganghat, Wardha',
      lat: 20.5565,
      lng: 78.8427,
      facade_pigment: '#8A4A32',
      lister_name: 'Amit Wankhede',
      lister_role: 'Local Broker',
      lister_phone: '+91 98234 51092',
      description: 'Square 40×40 ft plot inside developing gated layout with street lights, compound gate, and easy highway access.',
      description_mr: 'हिंगणघाट बायपास जवळ ४०×४० चौ.फूट चौरस निवासी प्लॉट.',
      primary_image_url: 'assets/properties/estate_wardha.webp',
      gallery_urls: ['assets/properties/estate_wardha.webp', 'assets/properties/retreat_lonavala.webp'],
      status: 'approved',
      is_featured: false,
      is_seed: true
    },
    {
      id: 'wardha-home-arvi-07',
      title: '2 BHK Family House, Arvi',
      title_mr: '२ बीएचके कुटुंब घर, आर्वी',
      typology: 'villa',
      price_cr: 0.42,
      acres: 0.03,
      sqft: 1450,
      length_ft: 48,
      width_ft: 30,
      beds: 2,
      baths: 2,
      location_name: 'Shree Shyam Nagar, Arvi',
      location_name_mr: 'श्री श्याम नगर, आर्वी',
      city: 'Arvi, Wardha',
      lat: 20.9904,
      lng: 78.2279,
      facade_pigment: '#8A4A32',
      lister_name: 'Suresh Bhoyar',
      lister_role: 'Owner',
      lister_phone: '+91 95450 28831',
      description: 'Newly painted ground-floor house with front verandah, space for first-floor extension, and sweet municipal water connection.',
      description_mr: 'समोरच्या व्हरांड्यासह नवीन रंगकाम केलेले २ बीएचके घर. पहिल्या मजल्याच्या बांधकामाची सोय.',
      primary_image_url: 'assets/properties/villa_alibaug.webp',
      gallery_urls: ['assets/properties/villa_alibaug.webp', 'assets/properties/villa_pune.webp'],
      status: 'approved',
      is_featured: false,
      is_seed: true
    },
    {
      id: 'wardha-farm-seloo-08',
      title: '2.5 Acre Highway Farm, Seloo–Nagpur Rd',
      title_mr: '२.५ एकर हायवे शेतजमीन, सेलू-नागपूर रोड',
      typology: 'estate',
      price_cr: 0.48,
      acres: 2.5,
      sqft: 108900,
      length_ft: 360,
      width_ft: 302,
      beds: 0,
      baths: 0,
      location_name: 'Near Seloo, Wardha–Nagpur Corridor',
      location_name_mr: 'सेलू जवळ, वर्धा-नागपूर महामार्ग',
      city: 'Seloo, Wardha',
      lat: 20.8407,
      lng: 78.7072,
      facade_pigment: '#56634C',
      lister_name: 'Vivek Gadekar',
      lister_role: 'Local Broker',
      lister_phone: '+91 98601 22419',
      description: 'Scenic farm parcel just 45 minutes from Nagpur Zero Mile. Ideal for farmhouse retreat, nursery, or weekend family plot.',
      description_mr: 'नागपूर झिरो माईलपासून ४५ मिनिटांवर निसर्गरम्य शेतजमीन. फार्महाऊस किंवा नर्सरीसाठी उत्तम.',
      primary_image_url: 'assets/properties/retreat_lonavala.webp',
      gallery_urls: ['assets/properties/retreat_lonavala.webp', 'assets/properties/estate_wardha.webp'],
      status: 'approved',
      is_featured: true,
      is_seed: true
    }
  ];

  function levenshtein(a, b) {
    a = String(a || '').toLowerCase();
    b = String(b || '').toLowerCase();
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var matrix = [];
    for (var i = 0; i <= b.length; i++) matrix[i] = [i];
    for (var j = 0; j <= a.length; j++) matrix[0][j] = j;
    for (i = 1; i <= b.length; i++) {
      for (j = 1; j <= a.length; j++) {
        var cost = b.charAt(i - 1) === a.charAt(j - 1) ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + cost,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
    return matrix[b.length][a.length];
  }

  function correctWord(word) {
    var w = word.toLowerCase();
    if (w.length < 3) return w;
    if (CATEGORY_SYNONYMS[w]) return w;
    var best = w;
    var bestDist = w.length <= 4 ? 1 : 2;
    for (var i = 0; i < KNOWN_TERMS.length; i++) {
      var term = KNOWN_TERMS[i];
      if (term.indexOf(' ') !== -1) continue;
      var d = levenshtein(w, term);
      if (d < bestDist || (best === w && d === bestDist)) {
        bestDist = d;
        best = term;
      }
    }
    return best;
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatIndianPrice(priceCr) {
    var cr = Number(priceCr) || 0;
    if (cr < 1) {
      var lakhs = cr * 100;
      return '₹' + (lakhs >= 10 ? lakhs.toFixed(0) : lakhs.toFixed(1)) + ' Lakh';
    }
    return '₹' + cr.toFixed(2) + ' Cr';
  }

  function computeDimensions(prop) {
    if (!prop) return { lengthFt: 40, widthFt: 30, label: '40 × 30 ft' };
    if (prop.length_ft && prop.width_ft) {
      return {
        lengthFt: Math.round(prop.length_ft),
        widthFt: Math.round(prop.width_ft),
        label: Math.round(prop.length_ft) + ' × ' + Math.round(prop.width_ft) + ' ft'
      };
    }
    var sqft = Number(prop.sqft) || 1200;
    var width = Math.max(20, Math.round(Math.sqrt(sqft * 0.72) / 5) * 5);
    var length = Math.max(width, Math.round((sqft / width) / 5) * 5);
    return {
      lengthFt: length,
      widthFt: width,
      label: length + ' × ' + width + ' ft'
    };
  }

  function enrichProperty(prop) {
    var p = Object.assign({}, prop);
    var dims = computeDimensions(p);
    p.length_ft = p.length_ft || dims.lengthFt;
    p.width_ft = p.width_ft || dims.widthFt;
    p.dimension_label = dims.label;
    p.rate_per_sqft = Math.round(((Number(p.price_cr) || 0) * 10000000) / Math.max(1, Number(p.sqft) || 1));
    p.lister_name = p.lister_name || (p.typology === 'commercial' || p.typology === 'estate' ? 'SaleAcre Verified Owner' : 'SaleAcre Partner Broker');
    p.lister_role = p.lister_role || 'Verified Lister';
    if (!Array.isArray(p.gallery_urls) || p.gallery_urls.length === 0) {
      p.gallery_urls = [p.primary_image_url];
    }
    return p;
  }

  function parseQuery(rawQuery) {
    var raw = String(rawQuery || '').toLowerCase().trim();
    if (!raw) return { raw: '', corrected: '', words: [], maxPriceCr: null, cheapIntent: false, category: null, nearHub: null };

    var tokens = raw.replace(/[,.;:!?]/g, ' ').split(/\s+/).filter(Boolean);
    var correctedTokens = tokens.map(correctWord);
    var corrected = correctedTokens.join(' ');

    var cheapIntent = /\b(cheap|budget|affordable|low|economical|under)\b/.test(corrected);
    var maxPriceCr = null;
    var lakhMatch = corrected.match(/(\d+(?:\.\d+)?)\s*(lakh|lakhs|lac|lacs|l)\b/);
    var crMatch = corrected.match(/(\d+(?:\.\d+)?)\s*(cr|crore|crores)\b/);
    if (lakhMatch) maxPriceCr = Number(lakhMatch[1]) / 100;
    else if (crMatch) maxPriceCr = Number(crMatch[1]);

    var category = null;
    for (var i = 0; i < correctedTokens.length; i++) {
      if (CATEGORY_SYNONYMS[correctedTokens[i]]) {
        category = CATEGORY_SYNONYMS[correctedTokens[i]];
        break;
      }
    }

    var nearHub = null;
    for (var h = 0; h < WARDHA_HUBS.length; h++) {
      var hub = WARDHA_HUBS[h];
      if (corrected.indexOf(hub.name.toLowerCase()) !== -1) {
        nearHub = hub;
        break;
      }
    }

    var stopWords = { near: 1, me: 1, in: 1, of: 1, for: 1, the: 1, a: 1, an: 1, cheap: 1, budget: 1, affordable: 1, under: 1, below: 1, lakh: 1, lakhs: 1, cr: 1, crore: 1, and: 1, or: 1, with: 1 };
    var meaningful = correctedTokens.filter(function (t) {
      return !stopWords[t] && !/^\d+(\.\d+)?$/.test(t) && !CATEGORY_SYNONYMS[t];
    });

    return {
      raw: raw,
      corrected: corrected,
      words: meaningful,
      maxPriceCr: maxPriceCr,
      cheapIntent: cheapIntent,
      category: category,
      nearHub: nearHub
    };
  }

  function updateSeoMeta(title, description) {
    if (typeof document === 'undefined') return;
    if (title) document.title = title;
    var descEl = document.querySelector('meta[name="description"]');
    if (descEl && description) descEl.setAttribute('content', description);
    var ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle && title) ogTitle.setAttribute('content', title);
    var ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc && description) ogDesc.setAttribute('content', description);
  }

  global.SaleAcreSearch = {
    CATEGORY_LABELS: CATEGORY_LABELS,
    WARDHA_LISTINGS: WARDHA_LISTINGS,
    WARDHA_HUBS: WARDHA_HUBS,
    levenshtein: levenshtein,
    correctWord: correctWord,
    parseQuery: parseQuery,
    haversineKm: haversineKm,
    formatIndianPrice: formatIndianPrice,
    computeDimensions: computeDimensions,
    enrichProperty: enrichProperty,
    updateSeoMeta: updateSeoMeta
  };

  if (typeof angular !== 'undefined') {
    angular.module('saleacre.search', [])
      .service('SearchService', [function () {
        this.CATEGORY_LABELS = CATEGORY_LABELS;
        this.WARDHA_LISTINGS = WARDHA_LISTINGS;
        this.WARDHA_HUBS = WARDHA_HUBS;
        this.parseQuery = parseQuery;
        this.haversineKm = haversineKm;
        this.formatIndianPrice = formatIndianPrice;
        this.computeDimensions = computeDimensions;
        this.enrichProperty = enrichProperty;
        this.updateSeoMeta = updateSeoMeta;
        this.categoryLabel = function (typology, lang) {
          var entry = CATEGORY_LABELS[typology] || { en: 'Property', mr: 'मालमत्ता' };
          return lang === 'mr' ? entry.mr : entry.en;
        };
      }]);
  }
})(typeof window !== 'undefined' ? window : globalThis);
