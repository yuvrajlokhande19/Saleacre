(function () {
  'use strict';

  angular.module('saleacre.map', ['saleacre.config', 'saleacre.cache'])
    .service('MapService', ['$window', '$http', '$q', 'AppConfig', 'CacheService', function ($window, $http, $q, AppConfig, CacheService) {
      var mainMap = null;
      var mainTileLayer = null;
      var mainMarkers = [];
      var pickerMap = null;
      var pickerTileLayer = null;
      var pickerMarker = null;

      function buildTileUrl(style) {
        var cb = CacheService.getTileCacheToken();
        var s = style || 'voyager';
        return AppConfig.TILE_PROXY_URL + '?style=' + encodeURIComponent(s) + '&z={z}&x={x}&y={y}&cb=' + encodeURIComponent(cb);
      }

      this.searchLocations = function (query) {
        var q = String(query || '').trim();
        if (q.length < 2) return $q.resolve([]);
        return $http.get(AppConfig.GEOCODE_PROXY_URL, {
          params: { q: q },
          timeout: 8000
        }).then(function (resp) {
          return Array.isArray(resp.data) ? resp.data : [];
        });
      };

      this.reverseGeocode = function (lat, lng) {
        return $http.get(AppConfig.GEOCODE_PROXY_URL, {
          params: { mode: 'reverse', lat: lat, lng: lng },
          timeout: 8000
        }).then(function (resp) {
          return resp.data || null;
        });
      };

      this.initMainMap = function (containerId, tileStyle, onMarkerSelect) {
        var L = $window.L;
        if (!L) return null;
        if (mainMap) {
          mainMap.invalidateSize();
          return mainMap;
        }
        var el = $window.document.getElementById(containerId);
        if (!el) return null;

        mainMap = L.map(el, {
          zoomControl: false,
          attributionControl: true,
          preferCanvas: true,
          fadeAnimation: true,
          zoomAnimation: true
        }).setView([19.2, 75.8], 6);
        L.control.zoom({ position: 'topright' }).addTo(mainMap);

        mainTileLayer = L.tileLayer(buildTileUrl(tileStyle), {
          attribution: AppConfig.CARTO_ATTRIBUTION,
          maxZoom: 19,
          updateWhenZooming: false,
          updateWhenIdle: true,
          keepBuffer: 4,
          crossOrigin: 'anonymous'
        }).addTo(mainMap);

        mainMap._saleacreSelectCb = onMarkerSelect;
        return mainMap;
      };

      this.renderMainMarkers = function (properties, formatPriceFn, onSelect) {
        var L = $window.L;
        if (!mainMap || !L) return;

        mainMarkers.forEach(function (m) { mainMap.removeLayer(m); });
        mainMarkers = [];

        (properties || []).forEach(function (prop) {
          var pinEl = $window.document.createElement('div');
          pinEl.className = 'wada-map-pin';
          pinEl.id = 'pin-' + prop.id;
          pinEl.textContent = formatPriceFn(prop.price_cr);

          var icon = L.divIcon({
            className: 'custom-wada-div-icon',
            html: pinEl.outerHTML,
            iconSize: [0, 0]
          });
          var marker = L.marker([prop.lat, prop.lng], { icon: icon }).addTo(mainMap);
          marker.on('click', function () {
            if (typeof onSelect === 'function') onSelect(prop);
          });
          mainMarkers.push(marker);
        });
      };

      this.focusLocation = function (lat, lng, zoom) {
        if (!mainMap) return;
        mainMap.flyTo([lat, lng], zoom || 12, { duration: 0.75 });
      };

      this.fitAllMarkers = function () {
        var L = $window.L;
        if (!mainMap || !L || mainMarkers.length === 0) return;
        var grp = L.featureGroup(mainMarkers);
        mainMap.fitBounds(grp.getBounds().pad(0.22), { animate: true, duration: 0.6 });
      };

      this.invalidateMainMap = function () {
        if (mainMap) {
          $window.setTimeout(function () { mainMap.invalidateSize(); }, 150);
        }
      };

      this.initPickerMap = function (containerId, tileStyle, initialLat, initialLng, onCoordsChange) {
        var L = $window.L;
        if (!L) return null;
        if (pickerMap) {
          $window.setTimeout(function () { pickerMap.invalidateSize(); }, 150);
          return pickerMap;
        }
        var el = $window.document.getElementById(containerId);
        if (!el) return null;

        var startCoords = [initialLat || 20.7453, initialLng || 78.6022];
        pickerMap = L.map(el, {
          zoomControl: true,
          attributionControl: true,
          preferCanvas: true
        }).setView(startCoords, 6);
        pickerTileLayer = L.tileLayer(buildTileUrl(tileStyle), {
          attribution: AppConfig.CARTO_ATTRIBUTION,
          maxZoom: 19,
          updateWhenZooming: false,
          updateWhenIdle: true,
          keepBuffer: 3,
          crossOrigin: 'anonymous'
        }).addTo(pickerMap);

        var pinIcon = L.divIcon({
          className: 'custom-wada-div-icon',
          html: '<div class="wada-map-pin active"><span class="material-symbols-outlined" style="font-size:14px">location_on</span> Pin</div>',
          iconSize: [0, 0]
        });

        pickerMarker = L.marker(startCoords, { icon: pinIcon, draggable: true }).addTo(pickerMap);

        pickerMap.on('click', function (e) {
          pickerMarker.setLatLng(e.latlng);
          if (typeof onCoordsChange === 'function') onCoordsChange(e.latlng.lat, e.latlng.lng);
        });
        pickerMarker.on('dragend', function () {
          var pos = pickerMarker.getLatLng();
          if (typeof onCoordsChange === 'function') onCoordsChange(pos.lat, pos.lng);
        });

        return pickerMap;
      };

      this.setPickerCoords = function (lat, lng, zoom) {
        if (!pickerMap || !pickerMarker) return;
        pickerMarker.setLatLng([lat, lng]);
        pickerMap.flyTo([lat, lng], zoom || 12, { duration: 0.6 });
      };

      this.invalidatePickerMap = function () {
        if (pickerMap) {
          $window.setTimeout(function () { pickerMap.invalidateSize(); }, 150);
        }
      };

      this.refreshTileLayers = function (tileStyle) {
        CacheService.bumpTileCacheToken();
        var nextUrl = buildTileUrl(tileStyle);
        if (mainTileLayer) {
          mainTileLayer.setUrl(nextUrl);
          mainTileLayer.redraw();
        }
        if (pickerTileLayer) {
          pickerTileLayer.setUrl(nextUrl);
          pickerTileLayer.redraw();
        }
      };
    }]);
})();
