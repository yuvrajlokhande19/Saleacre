(function () {
  'use strict';

  var TRANSLATIONS = {
    en: {
      'brand.tagline': 'Architectural Realty',
      'nav.explore': 'Explore',
      'nav.map': 'Map View',
      'nav.sell': 'List Property',
      'nav.saved': 'Portfolio',
      'nav.admin': 'Admin',
      'nav.signin': 'Sign In',
      'nav.signout': 'Sign Out',
      'nav.refreshCache': 'Reload Cache',
      'hero.titleLead': 'Curated Spaces,',
      'hero.titleAccent': 'Mapped with Precision.',
      'hero.subtitle': 'Discover verified architectural homes, coastal villas, and acreage estates across India with live location search, CARTO spatial mapping, and optional 3D inspection.',
      'hero.searchPlaceholder': 'Search property title, city, or place (e.g. Alibaug, Worli, Pune)...',
      'hero.searchPlacesBtn': 'Find Location on Map',
      'hero.ctaMap': 'Explore Map',
      'hero.ctaSell': 'List a Home',
      'hero.watchFilm': 'Watch Brand Film',
      'stats.listings': 'Active Estates',
      'stats.cities': 'Regions Covered',
      'stats.acres': 'Total Acres',
      'filter.all': 'All Spaces',
      'filter.villa': 'Modern Villas',
      'filter.tower': 'Skyline Penthouses',
      'filter.estate': 'Acreage & Estates',
      'filter.commercial': 'Commercial Hubs',
      'sort.label': 'Sort',
      'sort.featured': 'Featured First',
      'sort.priceAsc': 'Price: Low to High',
      'sort.priceDesc': 'Price: High to Low',
      'sort.areaDesc': 'Largest Acreage',
      'card.inspect': 'Inspect Home',
      'card.viewMap': 'On Map',
      'card.save': 'Save',
      'card.saved': 'Saved',
      'card.acres': 'Acres',
      'card.sqft': 'sq.ft',
      'card.beds': 'Beds',
      'card.baths': 'Baths',
      'state.loading': 'Loading curated properties...',
      'state.emptyTitle': 'No matching properties found',
      'state.emptyDesc': 'Try clearing your search or switching category filters.',
      'state.clearFilters': 'Reset Filters',
      'state.errorTitle': 'Unable to load properties',
      'state.retry': 'Retry Connection',
      'map.kicker': 'Spatial Discovery',
      'map.title': 'Interactive Property & Location Map',
      'map.searchPlaceholder': 'Search any city, locality, or landmark...',
      'map.searchBtn': 'Search Place',
      'map.resetZoom': 'Fit All Pins',
      'map.reloadTiles': 'Refresh Map Tiles',
      'sell.kicker': 'Broker & Owner Studio',
      'sell.title': 'List Your Property on SaleAcre',
      'sell.subtitle': 'Upload property photography, search or tap the map to pin exact coordinates, and submit for live publication.',
      'sell.fieldTitle': 'Property Title',
      'sell.fieldTitleMr': 'Marathi Title (Optional)',
      'sell.fieldType': 'Architectural Typology',
      'sell.fieldPrice': 'Asking Price (INR Crores)',
      'sell.fieldAcres': 'Land Area (Acres)',
      'sell.fieldSqft': 'Built-Up Area (Sq.Ft)',
      'sell.fieldBeds': 'Bedrooms',
      'sell.fieldBaths': 'Bathrooms',
      'sell.fieldLocation': 'Address / Locality',
      'sell.fieldCity': 'City',
      'sell.fieldImage': 'Property Photograph (WebP/JPG/PNG, max 5MB)',
      'sell.fieldDesc': 'Architectural Notes',
      'sell.pigment': 'Sanzo Wada Facade Accent (for optional 3D view)',
      'sell.mapPickerTitle': 'Select Exact Location on Map',
      'sell.mapPickerHint': 'Search a locality or click/drag the pin directly on the map.',
      'sell.submit': 'Publish Property Listing',
      'sell.loginRequired': 'Please sign in as a Broker or Citizen to publish a property listing.',
      'modal.tabPhoto': 'Property Photo',
      'modal.tab3d': 'Additional 3D View',
      'modal.brief': 'Architectural Brief',
      'modal.emiTitle': 'Estimated Monthly Payment',
      'modal.downPayment': 'Down Payment',
      'modal.tenure': 'Loan Tenure',
      'modal.offerTitle': 'Submit Purchase Offer or Book Site Visit',
      'modal.offerSubmit': 'Submit Official Offer',
      'modal.visitSubmit': 'Schedule Private Tour',
      'auth.kicker': 'Unified Portal Access',
      'auth.title': 'Single Sign-In for Citizens, Brokers & Admin',
      'auth.subtitle': 'One secure account gateway powered by Supabase Auth with role-based permissions.',
      'auth.tabLogin': 'Sign In',
      'auth.tabRegister': 'Create Account',
      'auth.email': 'Email Address',
      'auth.password': 'Password',
      'auth.fullName': 'Full Name',
      'auth.role': 'Account Role',
      'auth.roleCitizen': 'Citizen (Buyer / Property Owner)',
      'auth.roleBroker': 'Broker (Real Estate Partner)',
      'auth.license': 'RERA / Broker License ID',
      'auth.loginBtn': 'Sign In to SaleAcre',
      'auth.registerBtn': 'Create Account',
      'auth.adminNote': 'Administrator access is strictly provisioned server-side by verified email.',
      'saved.kicker': 'Your Portfolio',
      'saved.title': 'Saved Estates & Inquiries',
      'saved.shortlist': 'Shortlisted Homes',
      'saved.inquiries': 'Your Offers & Site Visits',
      'saved.emptySaved': 'No saved properties yet. Tap the bookmark icon on any listing.',
      'saved.emptyOffers': 'No offers or site visits submitted yet.',
      'admin.kicker': 'Governance & Moderation',
      'admin.title': 'Admin Control Center',
      'admin.pendingListings': 'Listing Moderation Queue',
      'admin.users': 'User Roles & Broker Verification',
      'admin.approve': 'Approve',
      'admin.reject': 'Reject',
      'admin.verifyBroker': 'Verify Broker',
      'role.admin': 'Admin',
      'role.broker': 'Broker',
      'role.citizen': 'Citizen',
      'status.approved': 'Approved',
      'status.pending': 'Pending Review',
      'status.rejected': 'Rejected',
      'status.sold': 'Sold'
    },
    mr: {
      'brand.tagline': 'वास्तुशिल्प रिअल इस्टेट',
      'nav.explore': 'एक्सप्लोर',
      'nav.map': 'नकाशा',
      'nav.sell': 'मालमत्ता जोडा',
      'nav.saved': 'पोर्टफोलिओ',
      'nav.admin': 'अॅडमिन',
      'nav.signin': 'लॉगिन',
      'nav.signout': 'लॉगआउट',
      'nav.refreshCache': 'कॅशे रीलोड',
      'hero.titleLead': 'निवडक वास्तू,',
      'hero.titleAccent': 'अचूक नकाशावर.',
      'hero.subtitle': 'संपूर्ण भारतातील प्रमाणित घरे, समुद्रकिनारी व्हिला आणि शेतजमिनी शोधा — थेट लोकेशन शोध, CARTO नकाशा आणि पर्यायी 3D दृश्यासह.',
      'hero.searchPlaceholder': 'घर, शहर किंवा ठिकाण शोधा (उदा. अलिबाग, वरळी, पुणे)...',
      'hero.searchPlacesBtn': 'नकाशावर ठिकाण शोधा',
      'hero.ctaMap': 'नकाशा पहा',
      'hero.ctaSell': 'घर विक्रीस ठेवा',
      'hero.watchFilm': 'ब्रँड व्हिडिओ पहा',
      'stats.listings': 'सक्रिय मालमत्ता',
      'stats.cities': 'शहरे व विभाग',
      'stats.acres': 'एकूण एकर',
      'filter.all': 'सर्व मालमत्ता',
      'filter.villa': 'आधुनिक व्हिला',
      'filter.tower': 'पेंटहाऊस',
      'filter.estate': 'एकर इस्टेट',
      'filter.commercial': 'व्यावसायिक हब',
      'sort.label': 'क्रमवारी',
      'sort.featured': 'वैशिष्ट्यपूर्ण',
      'sort.priceAsc': 'किंमत: कमी ते जास्त',
      'sort.priceDesc': 'किंमत: जास्त ते कमी',
      'sort.areaDesc': 'सर्वात मोठे क्षेत्रफळ',
      'card.inspect': 'तपशील पहा',
      'card.viewMap': 'नकाशावर',
      'card.save': 'जतन करा',
      'card.saved': 'जतन केले',
      'card.acres': 'एकर',
      'card.sqft': 'चौ.फूट',
      'card.beds': 'बेडरूम्स',
      'card.baths': 'बाथरूम्स',
      'state.loading': 'मालमत्ता लोड होत आहेत...',
      'state.emptyTitle': 'जुळणारी मालमत्ता आढळली नाही',
      'state.emptyDesc': 'कृपया शोध बदला किंवा फिल्टर रीसेट करा.',
      'state.clearFilters': 'फिल्टर रीसेट करा',
      'state.errorTitle': 'मालमत्ता लोड करता आल्या नाहीत',
      'state.retry': 'पुन्हा प्रयत्न करा',
      'map.kicker': 'स्थानिक शोध',
      'map.title': 'परस्परसंवादी मालमत्ता आणि ठिकाण नकाशा',
      'map.searchPlaceholder': 'कोणतेही शहर किंवा परिसर शोधा...',
      'map.searchBtn': 'ठिकाण शोधा',
      'map.resetZoom': 'सर्व पिन पहा',
      'map.reloadTiles': 'नकाशा कॅशे रीलोड',
      'sell.kicker': 'ब्रोकर आणि मालक स्टुडिओ',
      'sell.title': 'SaleAcre वर मालमत्ता नोंदवा',
      'sell.subtitle': 'मालमत्तेचा फोटो अपलोड करा, नकाशावर अचूक ठिकाण निवडा आणि प्रकाशित करा.',
      'sell.fieldTitle': 'मालमत्तेचे नाव',
      'sell.fieldTitleMr': 'मराठी नाव (पर्यायी)',
      'sell.fieldType': 'मालमत्तेचा प्रकार',
      'sell.fieldPrice': 'अपेक्षित किंमत (₹ कोटी)',
      'sell.fieldAcres': 'जमीन क्षेत्र (एकर)',
      'sell.fieldSqft': 'बांधकाम क्षेत्र (चौ.फूट)',
      'sell.fieldBeds': 'बेडरूम्स',
      'sell.fieldBaths': 'बाथरूम्स',
      'sell.fieldLocation': 'पत्ता / परिसर',
      'sell.fieldCity': 'शहर',
      'sell.fieldImage': 'मालमत्तेचा फोटो (WebP/JPG/PNG, कमाल 5MB)',
      'sell.fieldDesc': 'वास्तुशिल्प माहिती',
      'sell.pigment': 'वाडा रंगसंगती (पर्यायी 3D दृश्यासाठी)',
      'sell.mapPickerTitle': 'नकाशावर अचूक ठिकाण निवडा',
      'sell.mapPickerHint': 'ठिकाण शोधा किंवा नकाशावर थेट क्लिक/ड्रॅग करून पिन सेट करा.',
      'sell.submit': 'मालमत्ता प्रकाशित करा',
      'sell.loginRequired': 'मालमत्ता जोडण्यासाठी कृपया ब्रोकर किंवा नागरिक म्हणून लॉगिन करा.',
      'modal.tabPhoto': 'मालमत्तेचा फोटो',
      'modal.tab3d': 'पर्यायी 3D दृश्य',
      'modal.brief': 'वास्तुशिल्प विवरण',
      'modal.emiTitle': 'अंदाजित मासिक हप्ता (EMI)',
      'modal.downPayment': 'डाऊन पेमेंट',
      'modal.tenure': 'कर्ज कालावधी',
      'modal.offerTitle': 'खरेदी ऑफर किंवा भेट निश्चित करा',
      'modal.offerSubmit': 'ऑफर पाठवा',
      'modal.visitSubmit': 'खाजगी भेट बुक करा',
      'auth.kicker': 'एकत्रित प्रवेश प्रणाली',
      'auth.title': 'नागरिक, ब्रोकर आणि अॅडमिनसाठी सिंगल लॉगिन',
      'auth.subtitle': 'Supabase द्वारे सुरक्षित भूमिका-आधारित लॉगिन प्रणाली.',
      'auth.tabLogin': 'लॉगिन',
      'auth.tabRegister': 'नवीन खाते',
      'auth.email': 'ईमेल पत्ता',
      'auth.password': 'पासवर्ड',
      'auth.fullName': 'पूर्ण नाव',
      'auth.role': 'खाते प्रकार',
      'auth.roleCitizen': 'नागरिक (खरेदीदार / मालमत्ता मालक)',
      'auth.roleBroker': 'ब्रोकर (रिअल इस्टेट भागीदार)',
      'auth.license': 'RERA / ब्रोकर परवाना क्रमांक',
      'auth.loginBtn': 'SaleAcre मध्ये लॉगिन करा',
      'auth.registerBtn': 'खाते तयार करा',
      'auth.adminNote': 'अॅडमिन प्रवेश केवळ सर्व्हरद्वारे प्रमाणित ईमेलसाठी राखीव आहे.',
      'saved.kicker': 'तुमचा पोर्टफोलिओ',
      'saved.title': 'जतन केलेल्या मालमत्ता आणि ऑफर्स',
      'saved.shortlist': 'निवडलेली घरे',
      'saved.inquiries': 'तुमच्या ऑफर्स आणि भेटी',
      'saved.emptySaved': 'अद्याप कोणतीही मालमत्ता जतन केलेली नाही.',
      'saved.emptyOffers': 'अद्याप कोणतीही ऑफर किंवा भेट नोंदवलेली नाही.',
      'admin.kicker': 'नियंत्रण व पडताळणी',
      'admin.title': 'अॅडमिन नियंत्रण केंद्र',
      'admin.pendingListings': 'मालमत्ता मंजुरी रांग',
      'admin.users': 'वापरकर्ता भूमिका आणि ब्रोकर पडताळणी',
      'admin.approve': 'मंजूर करा',
      'admin.reject': 'नाकारा',
      'admin.verifyBroker': 'ब्रोकर प्रमाणित करा',
      'role.admin': 'अॅडमिन',
      'role.broker': 'ब्रोकर',
      'role.citizen': 'नागरिक',
      'status.approved': 'मंजूर',
      'status.pending': 'पडताळणी प्रलंबित',
      'status.rejected': 'नाकारलेले',
      'status.sold': 'विक्री पूर्ण'
    }
  };

  angular.module('saleacre.i18n', [])
    .service('I18nService', ['$window', function ($window) {
      var currentLang = 'en';
      try {
        var saved = $window.localStorage.getItem('saleacre_lang');
        if (saved === 'mr' || saved === 'en') currentLang = saved;
      } catch (e) {
        // Ignore storage restrictions
      }

      this.getLang = function () {
        return currentLang;
      };

      this.setLang = function (lang) {
        currentLang = lang === 'mr' ? 'mr' : 'en';
        try {
          $window.localStorage.setItem('saleacre_lang', currentLang);
        } catch (e) {
          // Ignore
        }
        if ($window.document && $window.document.documentElement) {
          $window.document.documentElement.lang = currentLang;
        }
        return currentLang;
      };

      this.translate = function (key) {
        var dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
        return dict[key] || TRANSLATIONS.en[key] || key;
      };

      this.localizeProperty = function (prop, field) {
        if (!prop) return '';
        if (currentLang === 'mr' && prop[field + '_mr']) {
          return prop[field + '_mr'];
        }
        return prop[field] || '';
      };

      this.getSupportedLanguages = function () {
        return ['en', 'mr'];
      };
    }])
    .filter('t', ['I18nService', function (I18nService) {
      var filterFn = function (key) {
        return I18nService.translate(key);
      };
      filterFn.$stateful = true;
      return filterFn;
    }]);
})();
