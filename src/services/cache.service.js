(function () {
  'use strict';

  angular.module('saleacre.cache', ['saleacre.config'])
    .service('CacheService', ['$window', 'AppConfig', function ($window, AppConfig) {
      var PREFIX = 'saleacre_cache_' + AppConfig.CACHE_VERSION + '_';
      var tileCacheBustToken = String(Date.now());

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
          // Ignore storage quota / privacy mode errors
        }
      }

      purgeOlderVersions();

      this.set = function (key, value, ttlMs) {
        try {
          var payload = {
            ts: Date.now(),
            ttl: ttlMs || 300000,
            data: value
          };
          $window.localStorage.setItem(PREFIX + key, JSON.stringify(payload));
        } catch (e) {
          // Ignore storage quota issues
        }
      };

      this.get = function (key, allowStale) {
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

      /**
       * Clears application local caches, Service Worker CacheStorage entries,
       * and bumps tile cache-buster so fresh CARTO tiles and Supabase records load.
       */
      this.reloadAllCaches = function () {
        var self = this;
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
        self.bumpTileCacheToken();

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
