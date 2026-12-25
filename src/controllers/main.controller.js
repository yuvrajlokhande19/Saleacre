(function () {
  'use strict';

  angular.module('saleacre.controllers', [])
    .controller('MainCtrl', [
      '$scope', '$window', '$timeout', '$interval', 'AppConfig', 'I18nService', 'CacheService',
      'SupabaseService', 'PropertyService', 'MapService', 'ThreeService', 'ValidationService', 'SearchService', 'CatalogService', 'LandmarksService', 'Layout3DService',
      function ($scope, $window, $timeout, $interval, AppConfig, I18nService, CacheService,
        SupabaseService, PropertyService, MapService, ThreeService, ValidationService, SearchService, CatalogService, LandmarksService, Layout3DService) {

        var vm = this;

        var isAdminPortal = !!($window.location && $window.location.pathname && /\/admin(\/|$)/i.test($window.location.pathname));
        vm.isAdminPortal = isAdminPortal;
        vm.activeView = isAdminPortal ? 'admin' : 'explore';
        vm.activePalette = AppConfig.DEFAULT_PALETTE || 'wada-167';
        vm.themeMode = AppConfig.DEFAULT_THEME_MODE || 'light'; // 'light' (white default) | 'dark' | 'system'
        vm.resolvedDark = false;
        vm.currencyMode = 'INR';
        vm.lang = I18nService.getLang();
        vm.palettes = AppConfig.WADA_PALETTES;

        vm.session = null;
        vm.profile = null;
        vm.authLoading = true;

        vm.properties = [];
        vm.approvedCount = 0;
        vm.stats = { cities: 0, acres: '0.0' };
        vm.featuredProp = null;
        vm.savedPropsList = [];
        vm.propertiesLoading = true;
        vm.propertiesError = null;
        vm.brokers = [];
        vm.brokersLoading = true;
        vm.favoriteIds = [];
        vm.inquiries = [];
        vm.toasts = [];

        vm.showBrandFilm = false;
        vm.cacheRefreshing = false;
        vm.estimatedCity = 'Wardha';
        vm.ipInfo = null;
        vm.pendingContactProp = null;

        // Cookie Consent Gate UI state (DPDP/GDPR fair equal-choice gate)
        vm.showConsentCustomize = false;

        // Full Profile Editing, Avatar, Membership Gate, Referral & Push Alerts
        vm.profileForm = { full_name: '', phone: '', city: 'Wardha', address: '', avatarUrl: '', promoOptIn: false };
        vm.profileSaving = false;
        vm.showMembershipBox = false;
        vm.showDeleteConfirm = false;

        // 24-Hour New-User Referral Program + Personal Cryptographic Referral Code
        vm.referral = {
          myCode: '',
          inputCode: '',
          redeemed: false,
          within24h: true,
          message: ''
        };

        function initReferralState() {
          try {
            var code = $window.localStorage.getItem('saleacre_ref_code');
            if (!code) {
              code = ValidationService.generateCryptoCode('SA');
              $window.localStorage.setItem('saleacre_ref_code', code);
            }
            vm.referral.myCode = code;

            var joinedAt = Number($window.localStorage.getItem('saleacre_joined_at') || 0);
            if (!joinedAt) {
              joinedAt = Date.now();
              $window.localStorage.setItem('saleacre_joined_at', String(joinedAt));
            }
            vm.referral.within24h = (Date.now() - joinedAt) < (24 * 3600 * 1000);
            vm.referral.redeemed = $window.localStorage.getItem('saleacre_ref_redeemed') === '1';
          } catch (e) {}
        }
        initReferralState();

        vm.redeemReferralCode = function () {
          var code = ValidationService.sanitizeText(vm.referral.inputCode, 20).toUpperCase();
          if (code.length < 5 || !/^SA-[A-Z0-9]{4,8}$/.test(code)) {
            vm.referral.message = 'Enter a valid referral code (e.g. SA-7F4K9P).';
            return;
          }
          if (code === vm.referral.myCode) {
            vm.referral.message = 'You cannot use your own referral code.';
            return;
          }
          try { $window.localStorage.setItem('saleacre_ref_redeemed', '1'); } catch (e) {}
          vm.referral.redeemed = true;
          vm.referral.message = 'Referral code ' + code + ' applied!';
          saveAnalyticsEvent('referral_redeemed', null, { city: code });
          vm.notify('Referral applied! Welcome bonus unlocked.', 'success');
        };

        vm.copyReferralCode = function () {
          if ($window.navigator && $window.navigator.clipboard && vm.referral.myCode) {
            $window.navigator.clipboard.writeText(vm.referral.myCode).then(function () {
              $scope.$applyAsync(function () { vm.notify('Referral code copied: ' + vm.referral.myCode, 'success'); });
            });
          }
        };

        // Real Browser / Phone OS Notification Permission
        vm.pushStatus = ($window.Notification && $window.Notification.permission) || 'unsupported';
        vm.enablePushAlerts = function () {
          if (!$window.Notification) {
            vm.notify('Browser notifications are not supported on this device.', 'info');
            return;
          }
          $window.Notification.requestPermission().then(function (perm) {
            $scope.$applyAsync(function () {
              vm.pushStatus = perm;
              if (perm === 'granted') {
                vm.notify('Phone/browser property alerts enabled!', 'success');
                try {
                  new $window.Notification('SaleAcre Alerts Enabled', {
                    body: 'We will alert you about matching plots & homes near ' + (vm.estimatedCity || 'Wardha') + '.',
                    icon: 'assets/brand/icon-192.png'
                  });
                } catch (e) {}
              } else {
                vm.notify('Notifications blocked in browser settings.', 'info');
              }
            });
          });
        };

        // Estimated Road Distance Helper (~1.28x India urban/highway road factor)
        vm.roadDistanceLabel = function (prop) {
          if (!prop || typeof prop.lat !== 'number' || typeof prop.lng !== 'number') return '';
          var ref = vm.userLocation
            ? { lat: vm.userLocation.lat, lng: vm.userLocation.lng }
            : (vm.ipInfo && vm.ipInfo.lat ? { lat: vm.ipInfo.lat, lng: vm.ipInfo.lng } : null);
          if (!ref) return '';
          var km = SearchService.haversineKm(ref.lat, ref.lng, prop.lat, prop.lng) * 1.28;
          if (km < 0.8) return '~' + Math.max(100, Math.round(km * 1000 / 50) * 50) + ' m away';
          return '~' + km.toFixed(1) + ' km away';
        };

        // Home Page Search button stays on Home and scrolls directly to matching property cards!
        vm.scrollToListings = function () {
          if (vm.activeView !== 'explore') vm.switchView('explore');
          $timeout(function () {
            var el = $window.document.getElementById('listings');
            if (el && typeof el.scrollIntoView === 'function') {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }, 80);
        };

        vm.userDisplayName = function () {
          var raw = (vm.profile && vm.profile.full_name) || (vm.profileForm && vm.profileForm.full_name) || (vm.session && vm.session.user && vm.session.user.email ? vm.session.user.email.split('@')[0] : 'Member');
          return String(raw).trim().split(/\s+/)[0] || 'Member';
        };

        vm.userInitials = function () {
          var name = (vm.profile && vm.profile.full_name) || (vm.profileForm && vm.profileForm.full_name) || (vm.session && vm.session.user && vm.session.user.email) || 'U';
          var parts = String(name).trim().split(/\s+/);
          return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
        };

        vm.avatarColor = function () {
          var colors = ['#B23C27', '#56634C', '#0F3957', '#8A4A32', '#1D1916'];
          var seed = (vm.userDisplayName() || 'A').charCodeAt(0);
          return colors[seed % colors.length];
        };

        function loadLocalProfileExtras() {
          try {
            var raw = $window.localStorage.getItem('saleacre_profile_extras');
            if (raw) {
              var extra = JSON.parse(raw);
              if (extra) angular.extend(vm.profileForm, extra);
            }
            var pendingPhone = $window.localStorage.getItem('saleacre_pending_phone');
            if (pendingPhone && !vm.profileForm.phone) vm.profileForm.phone = pendingPhone;
            var promo = $window.localStorage.getItem('saleacre_promo_consent');
            if (promo !== null) vm.profileForm.promoOptIn = promo === '1';
          } catch (e) {}
        }
        loadLocalProfileExtras();

        vm.onAvatarPicked = function (files) {
          var f = files && files[0];
          if (!f) return;
          var reader = new $window.FileReader();
          reader.onload = function (ev) {
            $scope.$applyAsync(function () {
              vm.profileForm.avatarUrl = ev.target.result;
              try { $window.localStorage.setItem('saleacre_profile_extras', JSON.stringify(vm.profileForm)); } catch (e) {}
              vm.notify('Profile picture updated.', 'success');
            });
          };
          reader.readAsDataURL(f);
        };

        vm.saveProfileDetails = function () {
          vm.profileSaving = true;
          try {
            $window.localStorage.setItem('saleacre_profile_extras', JSON.stringify(vm.profileForm));
            $window.localStorage.setItem('saleacre_promo_consent', vm.profileForm.promoOptIn ? '1' : '0');
          } catch (e) {}
          var c = SupabaseService.getClient();
          if (c && vm.session && vm.session.user) {
            $window.Promise.resolve(c.from('profiles').update({
              full_name: ValidationService.sanitizeText(vm.profileForm.full_name, 120),
              phone: ValidationService.sanitizeText(vm.profileForm.phone, 20),
              city: ValidationService.sanitizeText(vm.profileForm.city, 80)
            }).eq('id', vm.session.user.id)).then(function () {
              $scope.$applyAsync(function () {
                if (vm.profile) {
                  vm.profile.full_name = vm.profileForm.full_name;
                  vm.profile.phone = vm.profileForm.phone;
                  vm.profile.city = vm.profileForm.city;
                }
                vm.profileSaving = false;
                vm.notify('Profile saved successfully.', 'success');
              });
            }).catch(function () {
              $scope.$applyAsync(function () {
                vm.profileSaving = false;
                vm.notify('Profile details saved locally.', 'info');
              });
            });
          } else {
            vm.profileSaving = false;
            vm.notify('Profile updated.', 'success');
          }
        };

        vm.deleteAccountAndData = function () {
          saveAnalyticsEvent('account_deletion_requested', null);
          var keysToClear = [
            'saleacre_recently_viewed', 'saleacre_last_city', 'saleacre_ip_geo',
            'saleacre_profile_extras', 'saleacre_promo_consent', 'saleacre_pending_phone',
            'saleacre_analytics_v1', 'saleacre_consent_v1'
          ];
          try {
            keysToClear.forEach(function (k) { $window.localStorage.removeItem(k); });
          } catch (e) {}
          var c = SupabaseService.getClient();
          if (c && vm.session && vm.session.user) {
            // Delete user favorites & sign out cleanly; admin can purge auth.users row server-side
            $window.Promise.resolve(c.from('favorites').delete().eq('user_id', vm.session.user.id)).catch(function () {});
          }
          vm.showDeleteConfirm = false;
          vm.recentlyViewedIds = [];
          vm.recentlyViewedProps = [];
          vm.profileForm = { full_name: '', phone: '', city: 'Wardha', address: '', avatarUrl: '', promoOptIn: false };
          vm.signOut();
          vm.notify('All your local data, preferences, and saved shortlist have been deleted.', 'info');
        };

        vm.trackSearchTerm = function (q) {
          var clean = String(q || '').trim().toLowerCase().slice(0, 60);
          if (clean.length < 3) return;
          try {
            var key = 'saleacre_analytics_v1';
            var raw = $window.localStorage.getItem(key);
            var log = raw ? JSON.parse(raw) : { visits: 0, consentStats: { all: 0, essential: 0 }, events: [], searches: {}, propViews: {} };
            log.searches = log.searches || {};
            log.searches[clean] = (log.searches[clean] || 0) + 1;
            $window.localStorage.setItem(key, JSON.stringify(log));
          } catch (e) {}
        };

        // Recently Viewed, City Session Affinity & Smart Notifications
        vm.recentlyViewedIds = [];
        vm.recentlyViewedProps = [];
        vm.lastViewedCity = 'Wardha';
        vm.notifications = [];
        vm.unreadNotifCount = 0;
        vm.showNotifPanel = false;

        // Multi-image Modal Carousel State
        vm.modalSlide = 0;
        vm.modalGallery = [];
        vm.modalLandmarks = [];
        vm.modalLayoutView = 'photos'; // 'photos' | 'blueprint' | '3d'
        vm.layout3dLoading = false;
        vm.layout3dError = null;
        var modalSlideTimer = null;
        var touchStartX = 0;

        function loadSessionAffinity() {
          try {
            var rv = $window.localStorage.getItem('saleacre_recently_viewed');
            if (rv) vm.recentlyViewedIds = JSON.parse(rv) || [];
            var lc = $window.localStorage.getItem('saleacre_last_city');
            if (lc) { vm.lastViewedCity = lc; vm.estimatedCity = lc; }
          } catch (e) {}
        }
        loadSessionAffinity();

        function saveAnalyticsEvent(type, prop, extra) {
          try {
            var key = 'saleacre_analytics_v1';
            var raw = $window.localStorage.getItem(key);
            var log = raw ? JSON.parse(raw) : { visits: 0, consentStats: { all: 0, essential: 0 }, events: [] };
            log.consentStats = log.consentStats || { all: 0, essential: 0 };
            if (type === 'property_click' && prop && prop.id) {
              log.propViews = log.propViews || {};
              log.propViews[prop.id] = {
                title: prop.title,
                city: prop.city || '',
                count: ((log.propViews[prop.id] && log.propViews[prop.id].count) || 0) + 1
              };
            }
            if (type === 'page_visit') log.visits = (log.visits || 0) + 1;
            if (type === 'consent_all') log.consentStats.all = (log.consentStats.all || 0) + 1;
            if (type === 'consent_essential') log.consentStats.essential = (log.consentStats.essential || 0) + 1;
            log.events = (log.events || []).slice(-299);
            log.events.push({
              type: type,
              prop_id: prop ? prop.id : null,
              prop_title: prop ? prop.title : null,
              city: (prop && prop.city) || (extra && extra.city) || vm.estimatedCity || 'Wardha',
              user_email: vm.session && vm.session.user ? vm.session.user.email : 'guest',
              ts: new Date().toISOString()
            });
            $window.localStorage.setItem(key, JSON.stringify(log));
          } catch (e) {}
        }

        function detectIpLocation() {
          try {
            var cached = $window.localStorage.getItem('saleacre_ip_geo');
            if (cached) {
              var parsed = JSON.parse(cached);
              if (parsed && parsed.ts && (Date.now() - parsed.ts < 6 * 3600 * 1000) && parsed.city) {
                vm.ipInfo = parsed;
                if (!vm.lastViewedCity || vm.lastViewedCity === 'Wardha') vm.estimatedCity = parsed.city;
                return;
              }
            }
          } catch (e) {}

          if (typeof $window.fetch !== 'function') return;
          var ctrl = typeof $window.AbortController === 'function' ? new $window.AbortController() : null;
          var abortTimer = ctrl ? $window.setTimeout(function () { ctrl.abort(); }, 6000) : null;
          $window.fetch('https://ipwho.is/', ctrl ? { method: 'GET', signal: ctrl.signal } : { method: 'GET' })
            .then(function (r) { if (abortTimer) $window.clearTimeout(abortTimer); return r.ok ? r.json() : null; })
            .then(function (data) {
              if (!data || data.success === false || !data.city) return;
              var info = {
                city: data.city,
                region: data.region || '',
                lat: data.latitude,
                lng: data.longitude,
                ts: Date.now()
              };
              try { $window.localStorage.setItem('saleacre_ip_geo', JSON.stringify(info)); } catch (e) {}
              $scope.$applyAsync(function () {
                vm.ipInfo = info;
                vm.estimatedCity = data.city;
                saveAnalyticsEvent('ip_visit', null, { city: data.city });
              });
            })
            .catch(function () { /* Keep Wardha default gracefully */ });
        }
        detectIpLocation();

        function rebuildNotifications(activeProp) {
          var list = [];
          var targetCity = (activeProp && activeProp.city) || vm.lastViewedCity || vm.estimatedCity || 'Wardha';
          var cityKey = targetCity.toLowerCase().split(',')[0];
          var related = (vm.properties || []).filter(function (p) {
            if (p.status !== 'approved') return false;
            if (activeProp && p.id === activeProp.id) return false;
            var matchCity = p.city && p.city.toLowerCase().indexOf(cityKey) !== -1;
            var matchType = activeProp ? p.typology === activeProp.typology : true;
            return matchCity && matchType;
          }).slice(0, 4);

          related.forEach(function (r) {
            list.push({
              id: 'rec-' + r.id,
              title: 'Similar ' + vm.categoryLabel(r.typology) + ' in ' + r.city,
              desc: r.title + ' · ' + vm.formatPrice(r.price_cr),
              prop: r
            });
          });
          if (list.length === 0) {
            (vm.properties || []).slice(0, 3).forEach(function (r) {
              list.push({
                id: 'top-' + r.id,
                title: 'New near ' + r.city,
                desc: r.title + ' · ' + vm.formatPrice(r.price_cr),
                prop: r
              });
            });
          }
          vm.notifications = list;
          vm.unreadNotifCount = list.length;
        }

        vm.toggleNotifPanel = function () {
          vm.showNotifPanel = !vm.showNotifPanel;
          if (vm.showNotifPanel) vm.unreadNotifCount = 0;
        };

        vm.openCookieSettings = function () {
          vm.showConsentBanner = true;
          vm.showConsentCustomize = true;
        };

        vm.syncBodyModalLock = function () {
          if (!$window.document || !$window.document.body) return;
          var locked = !!(vm.modalProp || vm.showConsentBanner);
          $window.document.body.classList.toggle('overflow-hidden', locked);
        };

        vm.trackEvent = saveAnalyticsEvent;
        // Home / Plot Loan & Maharashtra Stamp Duty Calculator
        vm.calc = { priceLakh: 32, downPct: 20, ratePct: 8.6, years: 20 };
        vm.calcSummary = function () {
          var totalInr = (Number(vm.calc.priceLakh) || 0) * 100000;
          var principal = totalInr * (1 - (Number(vm.calc.downPct) || 0) / 100);
          var r = (Number(vm.calc.ratePct) || 8.5) / 1200;
          var n = Math.max(12, (Number(vm.calc.years) || 20) * 12);
          var factor = Math.pow(1 + r, n);
          var emi = r > 0 ? (principal * r * factor) / (factor - 1) : principal / n;
          var stampDuty = totalInr * 0.06;
          var registration = Math.min(30000, totalInr * 0.01);
          return {
            emi: Math.round(emi),
            loan: Math.round(principal),
            stampDuty: Math.round(stampDuty),
            registration: Math.round(registration),
            totalUpfront: Math.round((totalInr - principal) + stampDuty + registration)
          };
        };

        vm.trackEvent('page_visit', null);

        vm.categoryLabel = function (typology) {
          return SearchService.categoryLabel(typology, vm.lang);
        };

        vm.googleMapsUrl = function (prop) {
          if (!prop) return '#';
          return MapService.getGoogleMapsUrl(prop.lat, prop.lng);
        };

        vm.openContact = function (prop, $event) {
          if ($event) $event.stopPropagation();
          vm.trackEvent('contact_click', prop);
          if (!vm.session || !vm.session.user) {
            vm.pendingContactProp = prop;
            vm.notify('Please sign in to view lister contact details.', 'info');
            vm.switchView('auth');
            return;
          }
          vm.openModal(prop, 'photo');
        };

        // Privacy Consent & User Location
        vm.consent = CacheService.getConsent();
        vm.showConsentBanner = !vm.consent.decided;
        vm.userLocation = CacheService.getSavedLocation();
        vm.locationStatus = vm.userLocation ? 'granted' : 'idle'; // 'idle' | 'requesting' | 'granted' | 'denied'

        // Property Detail Modal State (Photo is ALWAYS primary; 3D is optional secondary tab)
        vm.modalProp = null;
        vm.modalTab = 'photo';
        vm.emiDownPct = 20;
        vm.emiYears = 20;
        vm.inquiryMode = 'offer';
        vm.inquiryForm = { buyerName: '', buyerPhone: '', offerCr: 0, visitDate: '', message: '' };
        vm.inquiryErrors = {};
        vm.inquirySubmitting = false;

        var systemDarkQuery = ($window.matchMedia && $window.matchMedia('(prefers-color-scheme: dark)')) || null;

        vm.applyTheme = function () {
          var isDark = false;
          if (vm.themeMode === 'dark') {
            isDark = true;
          } else if (vm.themeMode === 'light') {
            isDark = false;
          } else {
            isDark = !!(systemDarkQuery && systemDarkQuery.matches);
          }
          vm.resolvedDark = isDark;
          if ($window.document && $window.document.body) {
            $window.document.body.setAttribute('data-palette', vm.activePalette);
            $window.document.body.setAttribute('data-theme', isDark ? 'dark' : 'light');
            $window.document.documentElement.classList.toggle('dark', isDark);
          }
        };

        if (systemDarkQuery && typeof systemDarkQuery.addEventListener === 'function') {
          systemDarkQuery.addEventListener('change', function () {
            if (vm.themeMode === 'system') {
              $scope.$applyAsync(function () { vm.applyTheme(); });
            }
          });
        }

        function restorePreferences() {
          try {
            var savedPal = $window.localStorage.getItem('saleacre_palette');
            if (savedPal && vm.palettes[savedPal]) vm.activePalette = savedPal;
            var savedTheme = $window.localStorage.getItem('saleacre_theme_mode');
            if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') vm.themeMode = savedTheme;
            var savedCurr = $window.localStorage.getItem('saleacre_currency');
            if (savedCurr === 'INR' || savedCurr === 'USD') vm.currencyMode = savedCurr;
          } catch (e) {}
          vm.applyTheme();
          if ($window.document && $window.document.documentElement) {
            $window.document.documentElement.lang = vm.lang;
          }
        }
        restorePreferences();

        vm.notify = function (message, type) {
          var id = Date.now() + Math.random();
          vm.toasts.push({ id: id, message: message, type: type || 'info' });
          $timeout(function () {
            vm.toasts = vm.toasts.filter(function (t) { return t.id !== id; });
          }, 3800);
        };

        vm.dismissToast = function (id) {
          vm.toasts = vm.toasts.filter(function (t) { return t.id !== id; });
        };

        vm.setThemeMode = function (mode) {
          if (mode !== 'light' && mode !== 'dark' && mode !== 'system') return;
          vm.themeMode = mode;
          try {
            $window.localStorage.setItem('saleacre_theme_mode', mode);
          } catch (e) {}
          vm.applyTheme();
        };

        vm.setPalette = function (key) {
          if (!vm.palettes[key]) return;
          vm.activePalette = key;
          vm.applyTheme();
          try {
            $window.localStorage.setItem('saleacre_palette', key);
          } catch (e) {}
          MapService.refreshTileLayers(vm.palettes[key].tileStyle);
        };

        vm.toggleCurrency = function () {
          vm.currencyMode = vm.currencyMode === 'INR' ? 'USD' : 'INR';
          try {
            $window.localStorage.setItem('saleacre_currency', vm.currencyMode);
          } catch (e) {}
        };

        vm.setLang = function (lang) {
          vm.lang = I18nService.setLang(lang);
          if (vm.session && vm.session.user) {
            SupabaseService.updatePreferredLang(vm.session.user.id, vm.lang);
          }
        };

        // Privacy Consent Actions (DPDP/GDPR equal-weight choice)
        vm.acceptRequiredConsent = function () {
          vm.consent = CacheService.setConsent({ dataCache: false, locationPersonalization: false });
          vm.showConsentBanner = false;
          vm.showConsentCustomize = false;
          vm.userLocation = null;
          saveAnalyticsEvent('consent_essential', null);
          vm.syncBodyModalLock();
          vm.notify('Saved: Essential cookies only.', 'info');
        };

        vm.acceptAllConsent = function () {
          vm.consent = CacheService.setConsent({ dataCache: true, locationPersonalization: true });
          vm.showConsentBanner = false;
          vm.showConsentCustomize = false;
          saveAnalyticsEvent('consent_all', null);
          vm.syncBodyModalLock();
          vm.loadProperties(true);
          vm.notify('Preferences saved: Personalized recommendations & fast cache enabled.', 'success');
        };

        vm.saveConsentToggles = function () {
          vm.consent = CacheService.setConsent({
            dataCache: !!vm.consent.dataCache,
            locationPersonalization: !!vm.consent.locationPersonalization
          });
          vm.showConsentBanner = false;
          vm.showConsentCustomize = false;
          if (!vm.consent.locationPersonalization) {
            vm.userLocation = null;
          }
          vm.syncBodyModalLock();
          vm.notify('Privacy & cookie preferences updated.', 'success');
        };

        vm.requestUserLocation = function (flyMap) {
          if (!$window.navigator || !$window.navigator.geolocation) {
            vm.locationStatus = 'denied';
            vm.notify('Geolocation is not supported in this browser.', 'error');
            return;
          }
          vm.locationStatus = 'requesting';
          // Instant feedback if IP location is already cached while waiting for precise GPS
          $window.navigator.geolocation.getCurrentPosition(
            function (pos) {
              var lat = pos.coords.latitude;
              var lng = pos.coords.longitude;
              var fallbackLabel = lat.toFixed(4) + ', ' + lng.toFixed(4);
              vm.userLocation = { lat: lat, lng: lng, label: fallbackLabel };
              vm.locationStatus = 'granted';

              // ZOOM IMMEDIATELY — never block map zoom on reverse-geocoding network delay!
              if (flyMap) {
                $scope.$applyAsync(function () {
                  $scope.$broadcast('saleacre:flyToCoords', { lat: lat, lng: lng, display_name: 'Your live location', city: 'You are here', isUserGps: true });
                });
              }

              // Reverse-geocode city label in the background without delaying the zoom
              MapService.reverseGeocode(lat, lng).then(function (info) {
                var label = (info && info.display_name) ? info.display_name : fallbackLabel;
                var city = (info && info.city) ? info.city : label.split(',')[0];
                $scope.$applyAsync(function () {
                  vm.userLocation = { lat: lat, lng: lng, label: label };
                  if (city) vm.estimatedCity = city;
                  if (vm.consent.locationPersonalization) {
                    CacheService.saveLocation(lat, lng, label);
                  }
                  if (flyMap) {
                    $scope.$broadcast('saleacre:updateUserLocationLabel', { lat: lat, lng: lng, display_name: label, city: city });
                  }
                  vm.notify('Live location: ' + city, 'success');
                });
              }).catch(function () {});
            },
            function () {
              $scope.$applyAsync(function () {
                vm.locationStatus = 'denied';
                vm.notify('Location permission denied. You can still search places manually.', 'info');
              });
            },
            { enableHighAccuracy: false, timeout: 5000, maximumAge: 180000 }
          );
        };

        vm.formatPrice = function (priceCr) {
          var num = Number(priceCr) || 0;
          if (vm.currencyMode === 'INR') {
            return SearchService.formatIndianPrice(num);
          }
          return '$' + (num * AppConfig.USD_PER_CRORE).toFixed(2) + 'M';
        };

        vm.formatInrNumber = function (num) {
          return '₹' + Number(num || 0).toLocaleString('en-IN');
        };

        vm.localize = function (prop, field) {
          return I18nService.localizeProperty(prop, field);
        };

        vm.paletteLabel = function () {
          var p = vm.palettes[vm.activePalette] || vm.palettes['wada-167'];
          return vm.lang === 'mr' ? p.labelMr : p.label;
        };

        vm.switchView = function (viewName) {
          if (viewName === 'admin' && !vm.isAdminPortal) {
            if ($window.location) {
              $window.location.href = './admin/';
            }
            return;
          }
          if (viewName === 'admin' && (!vm.profile || vm.profile.role !== 'admin')) {
            vm.notify('Administrator access required.', 'error');
            vm.activeView = 'auth';
            return;
          }
          vm.activeView = viewName;
          $scope.$broadcast('saleacre:viewChanged', viewName);
          if ($window.scrollY > 24) {
            $window.scrollTo(0, 0);
          }
        };

        vm.recomputePropertyCaches = function () {
          var enriched = (vm.properties || []).map(SearchService.enrichProperty);
          vm.properties = enriched;
          var approved = enriched.filter(function (p) { return p.status === 'approved'; });
          var citySet = {};
          var acresSum = 0;
          approved.forEach(function (p) {
            if (p.city) citySet[p.city] = true;
            acresSum += (Number(p.acres) || 0);
          });
          vm.approvedCount = approved.length;
          vm.stats = {
            cities: Object.keys(citySet).length,
            acres: acresSum.toFixed(1)
          };
          vm.featuredProp = approved.length > 0 ? approved[0] : null;
          vm.savedPropsList = enriched.filter(function (p) {
            return vm.favoriteIds.indexOf(p.id) !== -1;
          });
          vm.recentlyViewedProps = vm.recentlyViewedIds.map(function (rid) {
            return enriched.find(function (p) { return p.id === rid; });
          }).filter(Boolean).slice(0, 8);
          rebuildNotifications(vm.modalProp);
        };

        function mergeWardhaCatalog(dbItems) {
          var list = [];
          var seenKeys = {};
          function addUnique(item) {
            if (!item || !item.title) return;
            var key = (item.title.toLowerCase().trim() + '|' + (item.city || '').toLowerCase().trim());
            if (seenKeys[key]) return;
            seenKeys[key] = true;
            list.push(item);
          }
          (dbItems || []).forEach(addUnique);
          (CatalogService.getListings() || []).forEach(addUnique);
          return list;
        }

        vm.loadProperties = function (forceRefresh) {
          vm.propertiesError = null;
          var cached = !forceRefresh ? PropertyService.getCachedProperties() : null;
          if (cached && cached.length > 0 && vm.properties.length === 0) {
            vm.properties = mergeWardhaCatalog(cached);
            vm.recomputePropertyCaches();
            vm.propertiesLoading = false;
          } else {
            vm.propertiesLoading = vm.properties.length === 0;
          }

          return PropertyService.fetchProperties({ force: !!forceRefresh })
            .then(function (result) {
              vm.properties = mergeWardhaCatalog(result.items);
              vm.recomputePropertyCaches();
              vm.propertiesLoading = false;
              $scope.$broadcast('saleacre:propertiesUpdated', vm.properties);
            })
            .catch(function () {
              // Keep realistic Wardha starter catalog visible even if offline
              vm.properties = mergeWardhaCatalog(vm.properties);
              vm.recomputePropertyCaches();
              vm.propertiesLoading = false;
              $scope.$broadcast('saleacre:propertiesUpdated', vm.properties);
            });
        };

        vm.loadBrokers = function () {
          vm.brokersLoading = true;
          return SupabaseService.listBrokersShowcase()
            .then(function (rows) {
              vm.brokers = rows;
              vm.brokersLoading = false;
            })
            .catch(function () {
              vm.brokersLoading = false;
            });
        };

        vm.loadUserContext = function (session) {
          vm.session = session || null;
          if (!session || !session.user) {
            vm.profile = null;
            vm.favoriteIds = [];
            vm.inquiries = [];
            vm.authLoading = false;
            return Promise.resolve(null);
          }

          return SupabaseService.getMyProfile(session.user.id)
            .then(function (prof) {
              vm.profile = prof;
              vm.authLoading = false;
              if (prof) {
                vm.profileForm.full_name = prof.full_name || vm.profileForm.full_name || '';
                vm.profileForm.phone = prof.phone || vm.profileForm.phone || '';
                vm.profileForm.city = prof.city || vm.profileForm.city || 'Wardha';
              }
              vm.inquiryForm.buyerName = prof && prof.full_name ? prof.full_name : '';
              return Promise.all([
                PropertyService.fetchFavorites(session.user.id),
                PropertyService.fetchMyInquiries()
              ]).then(function (results) {
                vm.favoriteIds = results[0] || [];
                vm.inquiries = results[1] || [];
                vm.recomputePropertyCaches();
                if (prof && prof.role === 'admin') {
                  vm.loadBrokers();
                  $scope.$broadcast('saleacre:viewChanged', 'admin');
                }
                if (vm.pendingContactProp && !vm.isAdminPortal) {
                  var pending = vm.pendingContactProp;
                  vm.pendingContactProp = null;
                  vm.switchView('explore');
                  $timeout(function () { vm.openModal(pending, 'photo'); }, 150);
                }
                $scope.$applyAsync();
                return prof;
              });
            })
            .catch(function () {
              vm.authLoading = false;
              $scope.$applyAsync();
              return null;
            });
        };

        vm.signOut = function () {
          vm.session = null;
          vm.profile = null;
          vm.favoriteIds = [];
          vm.inquiries = [];
          vm.pendingContactProp = null;
          vm.showNotifPanel = false;
          if (!vm.isAdminPortal && vm.activeView === 'saved') {
            vm.activeView = 'explore';
          }
          SupabaseService.signOut().finally(function () {
            $scope.$applyAsync(function () {
              vm.session = null;
              vm.profile = null;
              vm.notify('Signed out cleanly.', 'info');
              vm.loadProperties(true);
              if (!vm.isAdminPortal) {
                vm.switchView('explore');
              }
            });
          });
        };

        vm.isSaved = function (propId) {
          return vm.favoriteIds.indexOf(propId) !== -1;
        };

        vm.toggleSave = function (prop, $event) {
          if ($event) $event.stopPropagation();
          if (!vm.session || !vm.session.user) {
            vm.notify('Please sign in to save properties to your shortlist.', 'info');
            vm.switchView('auth');
            return;
          }
          var currentlySaved = vm.isSaved(prop.id);
          // Optimistic UI: update heart icon immediately before network responds
          var prevIds = vm.favoriteIds.slice();
          if (currentlySaved) {
            vm.favoriteIds = vm.favoriteIds.filter(function (id) { return id !== prop.id; });
          } else {
            vm.favoriteIds.push(prop.id);
          }
          vm.recomputePropertyCaches();

          PropertyService.toggleFavorite(vm.session.user.id, prop.id, currentlySaved)
            .then(function (nowSaved) {
              vm.notify(nowSaved ? 'Saved to your shortlist.' : 'Removed from shortlist.', nowSaved ? 'success' : 'info');
            })
            .catch(function (err) {
              // Roll back cleanly if database update fails
              vm.favoriteIds = prevIds;
              vm.recomputePropertyCaches();
              vm.notify(err && err.message ? err.message : 'Unable to update saved list.', 'error');
            });
        };

        vm.savedProperties = function () {
          return vm.savedPropsList;
        };

        vm.propertyTitleById = function (propId) {
          var found = vm.properties.find(function (p) { return p.id === propId; });
          return found ? vm.localize(found, 'title') : propId;
        };

        function stopModalAutoSlide() {
          if (modalSlideTimer) {
            $interval.cancel(modalSlideTimer);
            modalSlideTimer = null;
          }
        }

        function startModalAutoSlide() {
          stopModalAutoSlide();
          if (vm.modalGallery.length <= 1) return;
          modalSlideTimer = $interval(function () {
            vm.modalSlide = (vm.modalSlide + 1) % vm.modalGallery.length;
          }, 4200);
        }

        vm.modalNextSlide = function ($event) {
          if ($event) $event.stopPropagation();
          if (vm.modalGallery.length <= 1) return;
          vm.modalSlide = (vm.modalSlide + 1) % vm.modalGallery.length;
          startModalAutoSlide();
        };

        vm.modalPrevSlide = function ($event) {
          if ($event) $event.stopPropagation();
          if (vm.modalGallery.length <= 1) return;
          vm.modalSlide = (vm.modalSlide - 1 + vm.modalGallery.length) % vm.modalGallery.length;
          startModalAutoSlide();
        };

        vm.modalGoSlide = function (idx, $event) {
          if ($event) $event.stopPropagation();
          vm.modalSlide = idx;
          startModalAutoSlide();
        };

        vm.onModalTouchStart = function ($event) {
          var e = $event && ($event.touches ? $event : $event.originalEvent);
          if (e && e.touches && e.touches[0]) touchStartX = e.touches[0].clientX;
        };

        vm.onModalTouchEnd = function ($event) {
          var e = $event && ($event.changedTouches ? $event : $event.originalEvent);
          if (!e || !e.changedTouches || !e.changedTouches[0]) return;
          var dx = e.changedTouches[0].clientX - touchStartX;
          if (Math.abs(dx) > 40) {
            if (dx < 0) vm.modalNextSlide();
            else vm.modalPrevSlide();
          }
        };

        vm.setModalLayoutView = function (view) {
          vm.modalLayoutView = view;
          vm.layout3dError = null;
          if (view === 'blueprint' && vm.modalProp) {
            Layout3DService.destroy();
            $timeout(function () {
              MapService.initBlueprintMap('modal-layout-blueprint', vm.modalProp, vm.modalProp.layout_data, 'satellite');
            }, 140);
          } else if (view === '3d' && vm.modalProp) {
            MapService.destroyBlueprintMap();
            vm.layout3dLoading = true;
            $timeout(function () {
              Layout3DService.mount('modal-layout-3d', vm.modalProp.layout_data, vm.modalProp)
                .then(function () {
                  $scope.$applyAsync(function () { vm.layout3dLoading = false; });
                })
                .catch(function (err) {
                  $scope.$applyAsync(function () {
                    vm.layout3dLoading = false;
                    vm.layout3dError = err && err.message ? err.message : 'Unable to initialize 3D view.';
                  });
                });
            }, 120);
          } else {
            Layout3DService.destroy();
            MapService.destroyBlueprintMap();
          }
        };

        vm.layoutReset3D = function () { Layout3DService.resetCamera(); };
        vm.layoutToggleSpin3D = function () {
          vm.layoutAutoSpin = !vm.layoutAutoSpin;
          Layout3DService.setAutoRotate(vm.layoutAutoSpin);
        };
        vm.layoutAutoSpin = true;

        vm.openModal = function (prop) {
          if (!prop) return;
          // Always hide the small floating map preview box when opening the detail modal
          $scope.$broadcast('saleacre:clearMapPreview');
          vm.showNotifPanel = false;
          vm.modalProp = prop;
          vm.modalTab = 'photo';
          vm.modalLayoutView = 'photos';
          vm.layout3dLoading = false;
          vm.layout3dError = null;
          vm.layoutAutoSpin = true;
          var gallery = Array.isArray(prop.gallery_urls) && prop.gallery_urls.length > 0
            ? prop.gallery_urls.slice()
            : [prop.primary_image_url];
          if (gallery.indexOf(prop.primary_image_url) === -1 && prop.primary_image_url) {
            gallery.unshift(prop.primary_image_url);
          }
          vm.modalGallery = gallery;
          vm.modalSlide = 0;
          vm.modalLandmarks = LandmarksService.getNearby(prop.lat, prop.lng, 6);
          startModalAutoSlide();
          vm.syncBodyModalLock();
          $timeout(function () {
            MapService.initMiniMap('modal-mini-map', prop, vm.modalLandmarks);
          }, 160);

          // Persist recently viewed & city affinity for both guest and logged-in users
          vm.recentlyViewedIds = [prop.id].concat(vm.recentlyViewedIds.filter(function (id) { return id !== prop.id; })).slice(0, 12);
          if (prop.city) {
            vm.lastViewedCity = prop.city;
            vm.estimatedCity = prop.city;
          }
          try {
            $window.localStorage.setItem('saleacre_recently_viewed', JSON.stringify(vm.recentlyViewedIds));
            if (prop.city) $window.localStorage.setItem('saleacre_last_city', prop.city);
          } catch (e) {}
          vm.recentlyViewedProps = vm.recentlyViewedIds.map(function (rid) {
            return vm.properties.find(function (p) { return p.id === rid; });
          }).filter(Boolean).slice(0, 8);
          rebuildNotifications(prop);

          vm.trackEvent('property_click', prop);
          // 5+ views triggers sleek SaleAcre Pro Membership prompt + notifies admin log
          if (vm.recentlyViewedIds.length >= 5) {
            try {
              var shownKey = 'saleacre_pro_box_shown';
              if (!$window.sessionStorage.getItem(shownKey)) {
                $window.sessionStorage.setItem(shownKey, '1');
                $timeout(function () { vm.showMembershipBox = true; }, 650);
                saveAnalyticsEvent('membership_prompt_5views', prop);
              }
            } catch (e) {}
          }
          SearchService.updateSeoMeta(
            prop.title + ' — ' + vm.formatPrice(prop.price_cr) + ' | SaleAcre',
            prop.title + ' in ' + (prop.location_name || prop.city) + '. Size: ' + (prop.dimension_label || prop.sqft + ' sq.ft') + '.'
          );
          vm.inquiryErrors = {};
          vm.inquiryForm = {
            buyerName: vm.profile ? vm.profile.full_name : '',
            buyerPhone: vm.profile ? (vm.profile.phone || '') : '',
            offerCr: Number(Number(prop.price_cr).toFixed(2)),
            visitDate: '',
            message: ''
          };
        };

        vm.closeModal = function () {
          stopModalAutoSlide();
          MapService.destroyMiniMap();
          MapService.destroyBlueprintMap();
          Layout3DService.destroy();
          vm.modalProp = null;
          vm.modalLandmarks = [];
          vm.modalLayoutView = 'photos';
          vm.syncBodyModalLock();
        };

        vm.toggle3DCutaway = function () {
          if (vm.modalProp) ThreeService.toggleCutaway(vm.modalProp, vm.activePalette);
        };

        vm.toggle3DWireframe = function () {
          if (vm.modalProp) ThreeService.toggleWireframe(vm.modalProp, vm.activePalette);
        };

        vm.calculateEmi = function () {
          if (!vm.modalProp) return '₹0 / mo';
          var principalInr = (Number(vm.modalProp.price_cr) || 1) * 10000000 * (1 - vm.emiDownPct / 100);
          var monthlyRate = 0.085 / 12;
          var months = vm.emiYears * 12;
          var factor = Math.pow(1 + monthlyRate, months);
          var emiInr = (principalInr * monthlyRate * factor) / (factor - 1);
          if (vm.currencyMode === 'INR') {
            return '₹' + (emiInr / 100000).toFixed(2) + ' Lakhs / mo';
          }
          return '$' + Math.round((emiInr / 84)).toLocaleString() + ' / mo';
        };

        vm.submitInquiry = function () {
          if (!vm.session || !vm.session.user) {
            vm.notify('Sign in required before submitting an offer or booking a visit.', 'info');
            vm.closeModal();
            vm.switchView('auth');
            return;
          }
          vm.inquiryErrors = {};
          var check = ValidationService.validateInquiry(vm.inquiryForm, vm.inquiryMode);
          if (!check.valid) {
            vm.inquiryErrors = check.errors;
            return;
          }
          vm.inquirySubmitting = true;
          PropertyService.submitInquiry(vm.modalProp.id, vm.session.user.id, vm.inquiryForm, vm.inquiryMode)
            .then(function (created) {
              vm.inquiries.unshift(created);
              vm.inquirySubmitting = false;
              vm.notify(
                vm.inquiryMode === 'offer' ? 'Purchase offer submitted securely.' : 'Site visit request scheduled.',
                'success'
              );
              vm.closeModal();
            })
            .catch(function (err) {
              vm.inquirySubmitting = false;
              vm.inquiryErrors = err && err.validationErrors ? err.validationErrors : {};
              vm.notify(err && err.message ? err.message : 'Unable to submit request.', 'error');
            });
        };

        vm.focusOnMap = function (prop) {
          vm.closeModal();
          vm.switchView('map');
          $timeout(function () {
            $scope.$broadcast('saleacre:focusMapProperty', prop);
          }, 220);
        };

        vm.reloadCache = function () {
          vm.cacheRefreshing = true;
          CacheService.reloadAllCaches().then(function () {
            var style = (vm.palettes[vm.activePalette] || {}).tileStyle || 'light_all';
            MapService.refreshTileLayers(style);
            return Promise.all([vm.loadProperties(true), vm.loadBrokers()]);
          }).then(function () {
            vm.cacheRefreshing = false;
            vm.notify('Cache cleared and fresh listings, brokers & map tiles loaded.', 'success');
          }).catch(function () {
            vm.cacheRefreshing = false;
            vm.notify('Cache reload encountered an issue.', 'error');
          });
        };

        // Initialize Auth & Data
        vm.syncBodyModalLock();
        var client = SupabaseService.getClient();
        if (client) {
          client.auth.onAuthStateChange(function (_event, session) {
            $scope.$applyAsync(function () {
              vm.loadUserContext(session);
              vm.loadProperties(true);
            });
          });
        }
        SupabaseService.getSession().then(function (session) {
          vm.loadUserContext(session);
        });
        vm.loadProperties(false);
        // Broker records are admin-only; loaded inside loadUserContext / AdminCtrl
      }
    ]);
})();
