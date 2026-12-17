(function () {
  'use strict';

  angular.module('saleacre.cache', ['saleacre.config'])
    .service('CacheService', ['$window', 'AppConfig', function ($window, AppConfig) {
      var PREFIX = 'saleacre_cache_' + AppConfig.CACHE_VERSION + '_';
      var CONSENT_KEY = 'saleacre_privacy_consent_v1';
      var LOCATION_KEY = 'saleacre_user_location_v1';
      var tileCacheBustToken = String(Date.now());

      var consentState = {
        essential: true,
        dataCache: false,
        locationPersonalization: false,
        decided: false
      };

      function loadConsent() {
        try {
          var raw = $window.localStorage.getItem(CONSENT_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            consentState = {
              essential: true,
              dataCache: !!parsed.dataCache,
              locationPersonalization: !!parsed.locationPersonalization,
              decided: !!parsed.decided
            };
          }
        } catch (e) {
          // Ignore storage restrictions
        }
      }

      function purgeOlderVersions() {
        try {
          var keysToDelete = [];
          for (var i = 0; i < $window.localStorage.length; i++) {
            var k = $window.localStorage.key(i);
            if (k && k.indexOf('saleacre_cache_') === 0 && k.indexOf(PREFIX) !== 0) {
              keysToDelete.push(k);
            }
          }
          keysToDelete.forEach(function (k) {
            $window.localStorage.removeItem(k);
          });
        } catch (e) {
          // Ignore
        }
      }

      loadConsent();
      purgeOlderVersions();

      this.getConsent = function () {
        return angular.copy(consentState);
      };

      this.setConsent = function (opts) {
        consentState = {
          essential: true,
          dataCache: !!(opts && opts.dataCache),
          locationPersonalization: !!(opts && opts.locationPersonalization),
          decided: true
        };
        try {
          $window.localStorage.setItem(CONSENT_KEY, JSON.stringify(consentState));
        } catch (e) {
          // Ignore
        }
        if (!consentState.dataCache) {
          this.clearOptionalCaches();
        }
        if (!consentState.locationPersonalization) {
          this.clearSavedLocation();
        }
        return this.getConsent();
      };

      this.isDataCacheAllowed = function () {
        return !!consentState.dataCache;
      };

      this.isLocationAllowed = function () {
        return !!consentState.locationPersonalization;
      };

      this.clearOptionalCaches = function () {
        try {
          var keys = [];
          for (var i = 0; i < $window.localStorage.length; i++) {
            var k = $window.localStorage.key(i);
            if (k && k.indexOf('saleacre_cache_') === 0) keys.push(k);
          }
          keys.forEach(function (k) { $window.localStorage.removeItem(k); });
        } catch (e) {
          // Ignore
        }
      };

      this.saveLocation = function (lat, lng, label) {
        if (!consentState.locationPersonalization) return;
        try {
          $window.localStorage.setItem(LOCATION_KEY, JSON.stringify({
            lat: Number(lat),
            lng: Number(lng),
            label: label || 'Current Location',
            ts: Date.now()
          }));
        } catch (e) {
          // Ignore
        }
      };

      this.getSavedLocation = function () {
        if (!consentState.locationPersonalization) return null;
        try {
          var raw = $window.localStorage.getItem(LOCATION_KEY);
          return raw ? JSON.parse(raw) : null;
        } catch (e) {
          return null;
        }
      };

      this.clearSavedLocation = function () {
        try {
          $window.localStorage.removeItem(LOCATION_KEY);
        } catch (e) {
          // Ignore
        }
      };

      this.set = function (key, value, ttlMs) {
        if (!consentState.dataCache) return;
        try {
          var payload = {
            ts: Date.now(),
            ttl: ttlMs || 300000,
            data: value
          };
          $window.localStorage.setItem(PREFIX + key, JSON.stringify(payload));
        } catch (e) {
          // Ignore
        }
      };

      this.get = function (key, allowStale) {
        if (!consentState.dataCache) return null;
        try {
          var raw = $window.localStorage.getItem(PREFIX + key);
          if (!raw) return null;
          var parsed = JSON.parse(raw);
          var isExpired = (Date.now() - parsed.ts) > parsed.ttl;
          if (isExpired && !allowStale) return null;
          return {
            data: parsed.data,
            isStale: isExpired,
            ts: parsed.ts
          };
        } catch (e) {
          return null;
        }
      };

      this.remove = function (key) {
        try {
          $window.localStorage.removeItem(PREFIX + key);
        } catch (e) {
          // Ignore
        }
      };

      this.getTileCacheToken = function () {
        return tileCacheBustToken;
      };

      this.bumpTileCacheToken = function () {
        tileCacheBustToken = String(Date.now());
        return tileCacheBustToken;
      };

      this.reloadAllCaches = function () {
        this.clearOptionalCaches();
        this.bumpTileCacheToken();

        if ($window.caches && typeof $window.caches.keys === 'function') {
          return $window.caches.keys().then(function (names) {
            return Promise.all(names.map(function (n) { return $window.caches.delete(n); }));
          }).then(function () {
            if ($window.navigator && $window.navigator.serviceWorker && $window.navigator.serviceWorker.getRegistrations) {
              return $window.navigator.serviceWorker.getRegistrations().then(function (regs) {
                return Promise.all(regs.map(function (r) { return r.update(); }));
              }).catch(function () {});
            }
          });
        }
        return Promise.resolve();
      };
    }]);
})();
