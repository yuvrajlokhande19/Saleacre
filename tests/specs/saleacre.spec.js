describe('SaleAcre AngularJS Application Suite', function () {
  'use strict';

  beforeEach(module('saleacreApp'));

  describe('Security & AppConfig', function () {
    it('never exposes secret keys or raw CARTO key in frontend config', inject(function (AppConfig) {
      var serialized = JSON.stringify(AppConfig);
      expect(serialized).not.toContain('service_role');
      expect(serialized).not.toContain('cb1_');
      expect(AppConfig.TILE_PROXY_URL).toContain('/functions/v1/carto-tile-proxy');
      expect(AppConfig.CARTO_ATTRIBUTION).toContain('CARTO');
      expect(AppConfig.CARTO_ATTRIBUTION).toContain('OpenStreetMap');
    }));
  });

  describe('I18nService (English & Marathi)', function () {
    it('switches languages and localizes property titles', inject(function (I18nService) {
      I18nService.setLang('en');
      expect(I18nService.translate('nav.explore')).toBe('Explore');

      I18nService.setLang('mr');
      expect(I18nService.translate('nav.explore')).toBe('एक्सप्लोर');

      var prop = { title: 'Kaze Villa', title_mr: 'काझे व्हिला' };
      expect(I18nService.localizeProperty(prop, 'title')).toBe('काझे व्हिला');

      I18nService.setLang('en');
      expect(I18nService.localizeProperty(prop, 'title')).toBe('Kaze Villa');
    }));
  });

  describe('ValidationService', function () {
    it('sanitizes XSS angle brackets and enforces length', inject(function (ValidationService) {
      expect(ValidationService.sanitizeText('  <script>Villa</script>  ', 30)).toBe('scriptVilla/script');
      expect(ValidationService.sanitizeText('abcdefghij', 5)).toBe('abcde');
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
      expect(invalid.errors.typology).toBeDefined();
      expect(invalid.errors.priceCr).toBeDefined();
      expect(invalid.errors.coords).toBeDefined();
      expect(invalid.errors.facadePigment).toBeDefined();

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

    it('validates image MIME type and 5MB size limit', inject(function (ValidationService) {
      expect(ValidationService.validateImageFile({ type: 'image/webp', size: 1024 }).valid).toBe(true);
      expect(ValidationService.validateImageFile({ type: 'image/svg+xml', size: 1024 }).valid).toBe(false);
      expect(ValidationService.validateImageFile({ type: 'image/jpeg', size: 6 * 1024 * 1024 }).valid).toBe(false);
    }));
  });

  describe('CacheService', function () {
    it('stores, reads, bumps tile cache token, and reloads caches', inject(function (CacheService) {
      var t1 = CacheService.getTileCacheToken();
      CacheService.set('test_key', { count: 42 }, 60000);
      var hit = CacheService.get('test_key', false);
      expect(hit).not.toBeNull();
      expect(hit.data.count).toBe(42);

      var t2 = CacheService.bumpTileCacheToken();
      expect(t2).toBeDefined();

      CacheService.reloadAllCaches();
      expect(CacheService.get('test_key', true)).toBeNull();
      expect(typeof t1).toBe('string');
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
      var res = ctrl.filteredProperties(sampleProps);
      expect(res.length).toBe(2);

      ctrl.setCategory('tower');
      expect(ctrl.filteredProperties(sampleProps).length).toBe(1);
      expect(ctrl.filteredProperties(sampleProps)[0].id).toBe('2');

      ctrl.setCategory('all');
      ctrl.searchQuery = 'वरळी';
      expect(ctrl.filteredProperties(sampleProps).length).toBe(1);
      expect(ctrl.filteredProperties(sampleProps)[0].city).toBe('Mumbai');
    });

    it('computes approved total acres and unique city counts', function () {
      expect(ctrl.totalAcres(sampleProps)).toBe('2.2');
      expect(ctrl.uniqueCitiesCount(sampleProps)).toBe(2);
    });
  });

  describe('MainCtrl', function () {
    var scope, ctrl;

    beforeEach(inject(function ($rootScope, $controller) {
      scope = $rootScope.$new();
      ctrl = $controller('MainCtrl', { $scope: scope });
    }));

    it('formats currency in INR and USD', function () {
      ctrl.currencyMode = 'INR';
      expect(ctrl.formatPrice(8.4)).toBe('₹8.40 Cr');
      ctrl.currencyMode = 'USD';
      expect(ctrl.formatPrice(10)).toBe('$1.18M');
    });

    it('always opens property modal with primary photo tab first instead of 3D', function () {
      ctrl.openModal({ id: '1', title: 'Kaze', price_cr: 8.4 });
      expect(ctrl.modalTab).toBe('photo');
      expect(typeof ctrl.inquiryForm.offerCr).toBe('number');
      expect(ctrl.inquiryForm.offerCr).toBe(8.4);
    });

    it('blocks non-admin users from switching to admin view', function () {
      ctrl.profile = { role: 'citizen' };
      ctrl.switchView('admin');
      expect(ctrl.activeView).toBe('auth');

      ctrl.profile = { role: 'admin' };
      ctrl.switchView('admin');
      expect(ctrl.activeView).toBe('admin');
    });
  });
});
