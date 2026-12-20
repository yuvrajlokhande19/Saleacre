(function () {
  'use strict';

  angular.module('saleacre.controllers', [])
    .controller('MainCtrl', [
      '$scope', '$window', '$timeout', 'AppConfig', 'I18nService', 'CacheService',
      'SupabaseService', 'PropertyService', 'MapService', 'ThreeService', 'ValidationService', 'SearchService',
      function ($scope, $window, $timeout, AppConfig, I18nService, CacheService,
        SupabaseService, PropertyService, MapService, ThreeService, ValidationService, SearchService) {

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
        vm.pendingContactProp = null;

        // Home / Plot Loan & Maharashtra Stamp Duty Calculator
        vm.calc = { priceLakh: 32, downPct: 20, ratePct: 8.6, years: 20 };
        vm.calcSummary = function () {
          var totalInr = (Number(vm.calc.priceLakh) || 0) * 100000;
          var principal = totalInr * (1 - (Number(vm.calc.downPct) || 0) / 100);
          var r = (Number(vm.calc.ratePct) || 8.5) / 1200;
          var n = Math.max(12, (Number(vm.calc.years) || 20) * 12);
          var factor = Math.pow(1 + r, n);
          var emi = r > 0 ? (principal * r * factor) / (factor - 1) : principal / n;
          var stampDuty = totalInr * 0.06; // ~6% Maharashtra stamp duty + local cess
          var registration = Math.min(30000, totalInr * 0.01);
          return {
            emi: Math.round(emi),
            loan: Math.round(principal),
            stampDuty: Math.round(stampDuty),
            registration: Math.round(registration),
            totalUpfront: Math.round((totalInr - principal) + stampDuty + registration)
          };
        };

        vm.trackEvent = function (type, prop) {
          try {
            var key = 'saleacre_analytics_v1';
            var raw = $window.localStorage.getItem(key);
            var log = raw ? JSON.parse(raw) : { visits: 0, events: [] };
            if (type === 'page_visit') log.visits = (log.visits || 0) + 1;
            log.events = (log.events || []).slice(-199);
            log.events.push({
              type: type,
              prop_id: prop ? prop.id : null,
              prop_title: prop ? prop.title : null,
              user_email: vm.session && vm.session.user ? vm.session.user.email : 'guest',
              ts: new Date().toISOString()
            });
            $window.localStorage.setItem(key, JSON.stringify(log));
          } catch (e) {}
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

        // Privacy Consent Actions
        vm.acceptRequiredConsent = function () {
          vm.consent = CacheService.setConsent({ dataCache: false, locationPersonalization: false });
          vm.showConsentBanner = false;
          vm.userLocation = null;
          vm.notify('Saved: Required essential cookies only.', 'info');
        };

        vm.acceptAllConsent = function () {
          vm.consent = CacheService.setConsent({ dataCache: true, locationPersonalization: true });
          vm.showConsentBanner = false;
          vm.loadProperties(true);
          vm.notify('Data cache and location preferences enabled.', 'success');
        };

        vm.saveConsentToggles = function () {
          vm.consent = CacheService.setConsent({
            dataCache: !!vm.consent.dataCache,
            locationPersonalization: !!vm.consent.locationPersonalization
          });
          vm.showConsentBanner = false;
          if (!vm.consent.locationPersonalization) {
            vm.userLocation = null;
          }
          vm.notify('Privacy & data preferences updated.', 'success');
        };

        vm.requestUserLocation = function (flyMap) {
          if (!$window.navigator || !$window.navigator.geolocation) {
            vm.locationStatus = 'denied';
            vm.notify('Geolocation is not supported in this browser.', 'error');
            return;
          }
          vm.locationStatus = 'requesting';
          $window.navigator.geolocation.getCurrentPosition(
            function (pos) {
              var lat = pos.coords.latitude;
              var lng = pos.coords.longitude;
              MapService.reverseGeocode(lat, lng).then(function (info) {
                var label = (info && info.display_name) ? info.display_name : (lat.toFixed(4) + ', ' + lng.toFixed(4));
                vm.userLocation = { lat: lat, lng: lng, label: label };
                vm.locationStatus = 'granted';
                if (vm.consent.locationPersonalization) {
                  CacheService.saveLocation(lat, lng, label);
                }
                vm.notify('Location detected: ' + label, 'success');
                if (flyMap) {
                  $scope.$broadcast('saleacre:flyToCoords', { lat: lat, lng: lng, display_name: label });
                }
              }).catch(function () {
                vm.userLocation = { lat: lat, lng: lng, label: lat.toFixed(4) + ', ' + lng.toFixed(4) };
                vm.locationStatus = 'granted';
                if (flyMap) {
                  $scope.$broadcast('saleacre:flyToCoords', { lat: lat, lng: lng, display_name: vm.userLocation.label });
                }
              });
            },
            function () {
              $scope.$applyAsync(function () {
                vm.locationStatus = 'denied';
                vm.notify('Location permission denied. You can still search places manually.', 'info');
              });
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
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
        };

        function mergeWardhaCatalog(dbItems) {
          var list = (dbItems || []).slice();
          var existingTitles = {};
          list.forEach(function (p) {
            if (p.title) existingTitles[p.title.toLowerCase()] = true;
          });
          var wardha = SearchService.WARDHA_LISTINGS || [];
          wardha.forEach(function (item) {
            if (!existingTitles[(item.title || '').toLowerCase()]) {
              list.push(item);
            }
          });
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
          SupabaseService.signOut().then(function () {
            vm.session = null;
            vm.profile = null;
            vm.favoriteIds = [];
            vm.inquiries = [];
            vm.notify('Signed out cleanly.', 'info');
            vm.loadProperties(true);
            if (vm.activeView === 'admin') vm.switchView('explore');
          });
        };

        vm.isSaved = function (propId) {
          return vm.favoriteIds.indexOf(propId) !== -1;
        };

        vm.toggleSave = function (prop, $event) {
          if ($event) $event.stopPropagation();
          if (!vm.session || !vm.session.user) {
            vm.notify('Please sign in to save properties to your portfolio.', 'info');
            vm.switchView('auth');
            return;
          }
          var currentlySaved = vm.isSaved(prop.id);
          PropertyService.toggleFavorite(vm.session.user.id, prop.id, currentlySaved)
            .then(function (nowSaved) {
              if (nowSaved) {
                vm.favoriteIds.push(prop.id);
                vm.notify('Saved to your portfolio.', 'success');
              } else {
                vm.favoriteIds = vm.favoriteIds.filter(function (id) { return id !== prop.id; });
                vm.notify('Removed from portfolio.', 'info');
              }
              vm.recomputePropertyCaches();
            })
            .catch(function (err) {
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

        vm.openModal = function (prop) {
          if (!prop) return;
          vm.modalProp = prop;
          vm.modalTab = 'photo';
          vm.trackEvent('property_click', prop);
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

        vm.setModalTab = function (tab) {
          vm.modalTab = tab;
          if (tab === '3d' && vm.modalProp) {
            $timeout(function () {
              ThreeService.mount('modal-3d-mount', vm.modalProp, vm.activePalette);
            }, 60);
          }
        };

        vm.closeModal = function () {
          vm.modalProp = null;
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
