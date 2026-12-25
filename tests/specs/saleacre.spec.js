describe('SaleAcre AngularJS Application Suite', function () {
  'use strict';

  beforeEach(module('saleacreApp'));

  describe('Security & AppConfig', function () {
    it('uses Vandar Blue & Ecru (wada-167) with light white default and hides private keys', inject(function (AppConfig) {
      var serialized = JSON.stringify(AppConfig);
      expect(AppConfig.DEFAULT_PALETTE).toBe('wada-167');
      expect(AppConfig.DEFAULT_THEME_MODE).toBe('light');
      expect(serialized).not.toContain('service_role');
      expect(serialized).not.toContain('cb1_');
      expect(AppConfig.TILE_PROXY_URL).toContain('/functions/v1/carto-tile-proxy');
    }));
  });

  describe('I18nService (English & Marathi)', function () {
    it('switches languages and localizes property titles', inject(function (I18nService) {
      I18nService.setLang('en');
      expect(I18nService.translate('nav.explore')).toBe('Explore');
      expect(I18nService.translate('footer.developedBy')).toContain('UV');

      I18nService.setLang('mr');
      expect(I18nService.translate('nav.explore')).toBe('शोधा');

      var prop = { title: 'Kaze Villa', title_mr: 'काझे व्हिला' };
      expect(I18nService.localizeProperty(prop, 'title')).toBe('काझे व्हिला');

      I18nService.setLang('en');
      expect(I18nService.localizeProperty(prop, 'title')).toBe('Kaze Villa');
    }));
  });

  describe('SearchService (Wardha Fuzzy Search & 2D Dims)', function () {
    it('corrects misspellings and parses natural-language intents', inject(function (SearchService) {
      var parsed = SearchService.parseQuery('cheap ploat near nagpur');
      expect(parsed.cheapIntent).toBe(true);
      expect(parsed.category).toBe('commercial');
      expect(parsed.nearHub && parsed.nearHub.name).toBe('Nagpur');

      var typo = SearchService.parseQuery('wwadha farm');
      expect(typo.corrected).toContain('wardha');
      expect(typo.category).toBe('estate');
    }));

    it('formats Indian prices in Lakh and Cr and computes 2D dimensions', inject(function (SearchService) {
      expect(SearchService.formatIndianPrice(0.32)).toBe('₹32 Lakh');
      expect(SearchService.formatIndianPrice(1.18)).toBe('₹1.18 Cr');
      var dims = SearchService.computeDimensions({ length_ft: 60, width_ft: 30, sqft: 1800 });
      expect(dims.label).toBe('60 × 30 ft');
    }));
  });

  describe('CatalogService (400 Unique Vidarbha & Maharashtra Properties + 3 NA Layouts)', function () {
    it('provides 403 unique listings with multi-image galleries, Wardha focus, and 3 rich NA Layouts', inject(function (CatalogService) {
      var list = CatalogService.getListings();
      expect(list.length).toBe(403);
      var seen = {};
      var wardhaCount = 0;
      var layoutCount = 0;
      list.forEach(function (p) {
        var key = (p.title + '|' + p.city).toLowerCase();
        expect(seen[key]).toBeUndefined();
        seen[key] = true;
        expect(Array.isArray(p.gallery_urls)).toBe(true);
        expect(p.gallery_urls.length).toBeGreaterThanOrEqual(2);
        if (p.city && p.city.toLowerCase().indexOf('wardha') !== -1) wardhaCount++;
        if (p.is_layout) {
          layoutCount++;
          expect(p.layout_data && Array.isArray(p.layout_data.outerPoints)).toBe(true);
          expect(p.layout_data.outerPoints.length).toBeGreaterThanOrEqual(3);
          expect(Array.isArray(p.layout_data.zones)).toBe(true);
          expect(p.layout_data.zones.length).toBeGreaterThanOrEqual(4);
        }
      });
      expect(wardhaCount).toBeGreaterThanOrEqual(80);
      expect(layoutCount).toBeGreaterThanOrEqual(3);
    }));
  });

  describe('Layout3DService (On-demand 3D Layout Viewer)', function () {
    it('exposes mount, destroy, setAutoRotate, and resetCamera APIs', inject(function (Layout3DService) {
      expect(typeof Layout3DService.mount).toBe('function');
      expect(typeof Layout3DService.destroy).toBe('function');
      expect(typeof Layout3DService.setAutoRotate).toBe('function');
      expect(typeof Layout3DService.resetCamera).toBe('function');
    }));
  });

  describe('LandmarksService (Nearby Essentials & Heritage)', function () {
    it('returns real Wardha & Vidarbha landmarks with estimated road distances', inject(function (LandmarksService) {
      var list = LandmarksService.getNearby(20.7453, 78.6022, 6);
      expect(list.length).toBe(6);
      var cats = list.map(function (l) { return l.category; });
      expect(cats).toContain('bus');
      expect(cats).toContain('rail');
      expect(cats).toContain('market');
      expect(cats).toContain('heritage');
      expect(list[0].distanceText).toMatch(/^~\d/);
    }));
  });

  describe('LoggerService (Structured Logging & Circuit Breaker)', function () {
    it('redacts sensitive keys and opens circuit after 3 failures', inject(function (LoggerService) {
      var entry = LoggerService.info('auth_attempt', { email: 'test@example.com', password: 'secret', otpToken: '123456' });
      expect(entry.meta.email).toBe('test@example.com');
      expect(entry.meta.password).toBeUndefined();
      expect(entry.meta.otpToken).toBeUndefined();

      LoggerService.recordFailure('geo_test');
      LoggerService.recordFailure('geo_test');
      expect(LoggerService.isCircuitOpen('geo_test')).toBe(false);
      LoggerService.recordFailure('geo_test');
      expect(LoggerService.isCircuitOpen('geo_test')).toBe(true);
      LoggerService.recordSuccess('geo_test');
      expect(LoggerService.isCircuitOpen('geo_test')).toBe(false);
    }));
  });

  describe('SupabaseService OTP Auth APIs', function () {
    it('exposes Email OTP and Mobile Phone OTP methods', inject(function (SupabaseService) {
      expect(typeof SupabaseService.sendEmailOtp).toBe('function');
      expect(typeof SupabaseService.verifyEmailOtp).toBe('function');
      expect(typeof SupabaseService.sendPhoneOtp).toBe('function');
      expect(typeof SupabaseService.verifyPhoneOtp).toBe('function');
    }));
  });

  describe('ValidationService', function () {
    it('sanitizes XSS angle brackets, expressions, and generates crypto referral codes', inject(function (ValidationService) {
      expect(ValidationService.sanitizeText('  <script>alert(1)</script>Villa  ', 30)).toBe('Villa');
      expect(ValidationService.sanitizeText('abcdefghij', 5)).toBe('abcde');
      expect(ValidationService.containsDangerousExpression('<script>alert(1)</script>')).toBe(true);
      expect(ValidationService.containsDangerousExpression('{{7*7}}')).toBe(true);
      expect(ValidationService.containsDangerousExpression('Sawangi Meghe, Wardha')).toBe(false);
      expect(ValidationService.generateCryptoCode('SA')).toMatch(/^SA-[A-Z0-9]{6}$/);
    }));

    it('rejects admin self-registration and enforces broker license', inject(function (ValidationService) {
      var adminAttempt = ValidationService.validateAuth({
        email: 'user@example.com',
        password: 'password123',
        fullName: 'Test User',
        requestedRole: 'admin'
      }, true);
      expect(adminAttempt.valid).toBe(false);
      expect(adminAttempt.errors.requestedRole).toBeDefined();

      var brokerNoLic = ValidationService.validateAuth({
        email: 'broker@example.com',
        password: 'password123',
        fullName: 'Broker Name',
        requestedRole: 'broker',
        brokerLicense: ''
      }, true);
      expect(brokerNoLic.valid).toBe(false);
      expect(brokerNoLic.errors.brokerLicense).toBeDefined();

      var validCitizen = ValidationService.validateAuth({
        email: 'citizen@example.com',
        password: 'password123',
        fullName: 'Citizen Name',
        requestedRole: 'citizen'
      }, true);
      expect(validCitizen.valid).toBe(true);
    }));

    it('validates property listing fields and coordinates', inject(function (ValidationService) {
      var invalid = ValidationService.validateProperty({
        title: 'Hi',
        typology: 'castle',
        priceCr: -1,
        acres: 0,
        sqft: 20,
        locationName: '',
        city: '',
        lat: 200,
        lng: 72,
        facadePigment: 'red'
      });
      expect(invalid.valid).toBe(false);
      expect(invalid.errors.title).toBeDefined();
      expect(invalid.errors.coords).toBeDefined();

      var valid = ValidationService.validateProperty({
        title: 'Alibaug Limestone Villa',
        typology: 'villa',
        priceCr: 8.4,
        acres: 1.8,
        sqft: 5400,
        beds: 4,
        baths: 5,
        locationName: 'Alibaug Coast, MH',
        city: 'Alibaug',
        lat: 18.6414,
        lng: 72.8722,
        facadePigment: '#B64F27'
      });
      expect(valid.valid).toBe(true);
    }));
  });

  describe('CacheService & Privacy Consent', function () {
    it('respects Required Only vs All Data consent toggles', inject(function (CacheService) {
      CacheService.setConsent({ dataCache: true, locationPersonalization: true });
      CacheService.set('test_key', { count: 42 }, 60000);
      expect(CacheService.get('test_key', false).data.count).toBe(42);

      CacheService.saveLocation(19.01, 72.81, 'Mumbai');
      expect(CacheService.getSavedLocation().city || CacheService.getSavedLocation().label).toBe('Mumbai');

      // Switching to Required Only purges optional cache & location
      CacheService.setConsent({ dataCache: false, locationPersonalization: false });
      expect(CacheService.get('test_key', true)).toBeNull();
      expect(CacheService.getSavedLocation()).toBeNull();
    }));
  });

  describe('ExploreCtrl', function () {
    var scope, ctrl;
    var sampleProps = [
      { id: '1', title: 'Kaze Villa', title_mr: 'काझे व्हिला', typology: 'villa', price_cr: 8.4, acres: 1.8, city: 'Alibaug', location_name: 'Alibaug Coast', status: 'approved', is_featured: true },
      { id: '2', title: 'Worli Penthouse', title_mr: 'वरळी पेंटहाऊस', typology: 'tower', price_cr: 19.5, acres: 0.4, city: 'Mumbai', location_name: 'Worli Sea Face', status: 'approved', is_featured: false },
      { id: '3', title: 'Pending Plot', typology: 'estate', price_cr: 2.0, acres: 5.0, city: 'Wardha', location_name: 'Wardha', status: 'pending', is_featured: false }
    ];

    beforeEach(inject(function ($rootScope, $controller) {
      scope = $rootScope.$new();
      ctrl = $controller('ExploreCtrl', { $scope: scope });
    }));

    it('filters out non-approved listings and supports search and category filters', function () {
      expect(ctrl.filteredProperties(sampleProps).length).toBe(2);
      ctrl.setCategory('tower');
      expect(ctrl.filteredProperties(sampleProps).length).toBe(1);
      ctrl.setCategory('all');
      ctrl.searchQuery = 'वरळी';
      expect(ctrl.filteredProperties(sampleProps).length).toBe(1);
    });
  });

  describe('MainCtrl & AdminCtrl', function () {
    var scope, mainCtrl, adminCtrl;

    beforeEach(inject(function ($rootScope, $controller) {
      scope = $rootScope.$new();
      mainCtrl = $controller('MainCtrl', { $scope: scope });
      scope.main = mainCtrl;
      var childScope = scope.$new();
      adminCtrl = $controller('AdminCtrl', { $scope: childScope });
    }));

    it('defaults to wada-167 palette and supports light/dark/system theme modes', function () {
      expect(mainCtrl.activePalette).toBe('wada-167');
      mainCtrl.setThemeMode('dark');
      expect(mainCtrl.resolvedDark).toBe(true);
      mainCtrl.setThemeMode('light');
      expect(mainCtrl.resolvedDark).toBe(false);
    });

    it('opens property modal with primary photo tab and numeric offerCr', function () {
      mainCtrl.openModal({ id: '1', title: 'Kaze', price_cr: 8.4 });
      expect(mainCtrl.modalTab).toBe('photo');
      expect(typeof mainCtrl.inquiryForm.offerCr).toBe('number');
      expect(mainCtrl.inquiryForm.offerCr).toBe(8.4);
    });

    it('computes admin financial metrics across properties and brokers', function () {
      mainCtrl.properties = [
        { id: '1', price_cr: 10, sqft: 5000, status: 'approved' },
        { id: '2', price_cr: 5, sqft: 2500, status: 'pending' }
      ];
      mainCtrl.brokers = [
        { id: 'b1', commission_rate_pct: 1.5, avg_rate_sqft: 20000, total_volume_cr: 100, verified: true },
        { id: 'b2', commission_rate_pct: 2.5, avg_rate_sqft: 10000, total_volume_cr: 50, verified: true }
      ];
      var m = adminCtrl.metrics();
      expect(m.totalPropCr).toBe(15);
      expect(m.pendingCount).toBe(1);
      expect(m.totalBrokerVolumeCr).toBe(150);
      expect(m.avgCommissionPct).toBe(2);
      expect(m.avgRateSqft).toBe(15000);
      expect(adminCtrl.ratePerSqft(mainCtrl.properties[0])).toBe(20000);
    });

    it('blocks non-admin users from switching to admin view', function () {
      mainCtrl.isAdminPortal = true;
      mainCtrl.profile = { role: 'citizen' };
      mainCtrl.switchView('admin');
      expect(mainCtrl.activeView).toBe('auth');

      mainCtrl.profile = { role: 'admin' };
      mainCtrl.switchView('admin');
      expect(mainCtrl.activeView).toBe('admin');
    });

    it('sorts pending NA Layouts with urgent/high priority to the top of admin queue', function () {
      var sorted = adminCtrl.sortedProperties([
        { id: '1', status: 'approved', is_layout: false, review_priority: 'normal' },
        { id: '2', status: 'pending', is_layout: false, review_priority: 'normal' },
        { id: '3', status: 'pending', is_layout: true, review_priority: 'high' },
        { id: '4', status: 'pending', is_layout: true, review_priority: 'urgent' }
      ]);
      expect(sorted.map(function (p) { return p.id; })).toEqual(['4', '3', '2', '1']);
    });
  });
});
