(function () {
  'use strict';

  angular.module('saleacre.controllers', [])
    .controller('MainCtrl', [
      '$scope', '$window', '$timeout', 'AppConfig', 'I18nService', 'CacheService',
      'SupabaseService', 'PropertyService', 'MapService', 'ThreeService', 'ValidationService',
      function ($scope, $window, $timeout, AppConfig, I18nService, CacheService,
        SupabaseService, PropertyService, MapService, ThreeService, ValidationService) {

        var vm = this;

        vm.activeView = 'explore';
        vm.activePalette = 'wada-084';
        vm.currencyMode = 'INR';
        vm.lang = I18nService.getLang();
        vm.palettes = AppConfig.WADA_PALETTES;

        vm.session = null;
        vm.profile = null;
        vm.authLoading = true;

        vm.properties = [];
        vm.propertiesLoading = true;
        vm.propertiesError = null;
        vm.favoriteIds = [];
        vm.inquiries = [];
        vm.toasts = [];

        vm.showBrandFilm = false;
        vm.cacheRefreshing = false;

        // Property Detail Modal State (Photo is ALWAYS primary; 3D is optional secondary tab)
        vm.modalProp = null;
        vm.modalTab = 'photo';
        vm.emiDownPct = 20;
        vm.emiYears = 20;
        vm.inquiryMode = 'offer';
        vm.inquiryForm = { buyerName: '', buyerPhone: '', offerCr: '', visitDate: '', message: '' };
        vm.inquiryErrors = {};
        vm.inquirySubmitting = false;

        function restorePreferences() {
          try {
            var savedPal = $window.localStorage.getItem('saleacre_palette');
            if (savedPal && vm.palettes[savedPal]) vm.activePalette = savedPal;
            var savedCurr = $window.localStorage.getItem('saleacre_currency');
            if (savedCurr === 'INR' || savedCurr === 'USD') vm.currencyMode = savedCurr;
          } catch (e) {
            // Ignore
          }
          if ($window.document && $window.document.body) {
            $window.document.body.setAttribute('data-palette', vm.activePalette);
          }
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

        vm.setPalette = function (key) {
          if (!vm.palettes[key]) return;
          vm.activePalette = key;
          if ($window.document && $window.document.body) {
            $window.document.body.setAttribute('data-palette', key);
          }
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

        vm.formatPrice = function (priceCr) {
          var num = Number(priceCr) || 0;
          if (vm.currencyMode === 'INR') {
            return '₹' + num.toFixed(2) + ' Cr';
          }
          return '$' + (num * AppConfig.USD_PER_CRORE).toFixed(2) + 'M';
        };

        vm.localize = function (prop, field) {
          return I18nService.localizeProperty(prop, field);
        };

        vm.paletteLabel = function () {
          var p = vm.palettes[vm.activePalette] || vm.palettes['wada-084'];
          return vm.lang === 'mr' ? p.labelMr : p.label;
        };

        vm.switchView = function (viewName) {
          if (viewName === 'admin' && (!vm.profile || vm.profile.role !== 'admin')) {
            vm.notify('Administrator access required.', 'error');
            vm.activeView = 'auth';
            return;
          }
          vm.activeView = viewName;
          $scope.$broadcast('saleacre:viewChanged', viewName);
          $timeout(function () {
            $window.scrollTo({ top: 0, behavior: 'smooth' });
          }, 20);
        };

        vm.loadProperties = function (forceRefresh) {
          vm.propertiesError = null;
          var cached = !forceRefresh ? PropertyService.getCachedProperties() : null;
          if (cached && cached.length > 0 && vm.properties.length === 0) {
            vm.properties = cached;
            vm.propertiesLoading = false;
          } else {
            vm.propertiesLoading = vm.properties.length === 0;
          }

          return PropertyService.fetchProperties({ force: !!forceRefresh })
            .then(function (result) {
              vm.properties = result.items;
              vm.propertiesLoading = false;
              $scope.$broadcast('saleacre:propertiesUpdated', vm.properties);
            })
            .catch(function (err) {
              vm.propertiesLoading = false;
              if (vm.properties.length === 0) {
                vm.propertiesError = err && err.message ? err.message : 'Network error loading properties.';
              }
              vm.notify(vm.propertiesError || 'Could not refresh listings.', 'error');
            });
        };

        vm.loadUserContext = function (session) {
          vm.session = session || null;
          if (!session || !session.user) {
            vm.profile = null;
            vm.favoriteIds = [];
            vm.inquiries = [];
            vm.authLoading = false;
            return;
          }

          return SupabaseService.getMyProfile(session.user.id)
            .then(function (prof) {
              vm.profile = prof;
              vm.authLoading = false;
              vm.inquiryForm.buyerName = prof && prof.full_name ? prof.full_name : '';
              return Promise.all([
                PropertyService.fetchFavorites(session.user.id),
                PropertyService.fetchMyInquiries()
              ]);
            })
            .then(function (results) {
              vm.favoriteIds = results[0] || [];
              vm.inquiries = results[1] || [];
              $scope.$applyAsync();
            })
            .catch(function () {
              vm.authLoading = false;
              $scope.$applyAsync();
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
            })
            .catch(function (err) {
              vm.notify(err && err.message ? err.message : 'Unable to update saved list.', 'error');
            });
        };

        vm.savedProperties = function () {
          return vm.properties.filter(function (p) { return vm.isSaved(p.id); });
        };

        vm.propertyTitleById = function (propId) {
          var found = vm.properties.find(function (p) { return p.id === propId; });
          return found ? vm.localize(found, 'title') : propId;
        };

        vm.openModal = function (prop, initialTab) {
          if (!prop) return;
          vm.modalProp = prop;
          vm.modalTab = initialTab === '3d' ? '3d' : 'photo';
          vm.inquiryErrors = {};
          vm.inquiryForm = {
            buyerName: vm.profile ? vm.profile.full_name : '',
            buyerPhone: vm.profile ? (vm.profile.phone || '') : '',
            offerCr: Number(Number(prop.price_cr).toFixed(2)),
            visitDate: '',
            message: ''
          };
          if (vm.modalTab === '3d') {
            $timeout(function () {
              ThreeService.mount('modal-3d-mount', prop, vm.activePalette);
            }, 80);
          }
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
            var style = (vm.palettes[vm.activePalette] || {}).tileStyle || 'voyager';
            MapService.refreshTileLayers(style);
            return vm.loadProperties(true);
          }).then(function () {
            vm.cacheRefreshing = false;
            vm.notify('Cache cleared and fresh data + map tiles reloaded.', 'success');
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
      }
    ]);
})();
