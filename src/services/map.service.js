(function () {
  'use strict';

  var TYPOLOGY_COLORS = {
    villa: '#B23C27',      // Home (brick)
    tower: '#1D1916',      // Flat (ink)
    estate: '#56634C',     // Farm (gum green)
    commercial: '#8A4A32'  // Plot (clay)
  };

  angular.module('saleacre.map', ['saleacre.config', 'saleacre.cache'])
    .service('MapService', ['$window', '$http', '$q', 'AppConfig', 'CacheService', function ($window, $http, $q, AppConfig, CacheService) {
      var mainMap = null;
      var mainTileLayer = null;
      var mainMarkers = [];
      var markerById = {};
      var activeMarkerId = null;
      var hasAutoFitted = false;
      var pickerMap = null;
      var pickerTileLayer = null;
      var pickerMarker = null;

      function buildTileUrl(style) {
        var cb = CacheService.getTileCacheToken();
        var s = style || 'light_all';
        return AppConfig.TILE_PROXY_URL + '?style=' + encodeURIComponent(s) + '&z={z}&x={x}&y={y}&cb=' + encodeURIComponent(cb);
      }

      function escapeText(str) {
        return String(str == null ? '' : str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function createDotIcon(L, prop, isActive) {
        var color = TYPOLOGY_COLORS[prop.typology] || '#0F3957';
        var cls = 'saleacre-map-dot' + (isActive ? ' is-active' : '');
        var html = '<div class="' + cls + '" style="--dot-color:' + color + '" id="dot-' + escapeText(prop.id) + '">' +
          '<span class="saleacre-dot-pulse"></span>' +
          '<span class="saleacre-dot-core"></span>' +
          '</div>';
        return L.divIcon({
          className: 'saleacre-dot-icon',
          html: html,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });
      }

      this.getTypologyColor = function (typology) {
        return TYPOLOGY_COLORS[typology] || '#0F3957';
      };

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
          zoomAnimation: true,
          minZoom: 3,
          maxZoom: 19,
          maxBounds: [[-85, -180], [85, 180]],
          maxBoundsViscosity: 1.0,
          worldCopyJump: false
        }).setView([20.7453, 78.6022], 10);
        L.control.zoom({ position: 'topright' }).addTo(mainMap);

        mainTileLayer = L.tileLayer(buildTileUrl(tileStyle), {
          attribution: AppConfig.CARTO_ATTRIBUTION,
          maxZoom: 19,
          minZoom: 3,
          noWrap: true,
          bounds: [[-85, -180], [85, 180]],
          updateWhenZooming: false,
          updateWhenIdle: true,
          keepBuffer: 4,
          crossOrigin: 'anonymous'
        }).addTo(mainMap);

        mainMap.on('moveend zoomend', function () {
          if (typeof mainMap._saleacreBoundsCb === 'function') {
            mainMap._saleacreBoundsCb(mainMap.getBounds());
          }
        });

        mainMap._saleacreSelectCb = onMarkerSelect;
        return mainMap;
      };

      this.setBoundsListener = function (cb) {
        if (mainMap) mainMap._saleacreBoundsCb = cb;
      };

      this.getMainBounds = function () {
        return mainMap ? mainMap.getBounds() : null;
      };

      this.getGoogleMapsUrl = function (lat, lng) {
        return 'https://www.google.com/maps?q=' + encodeURIComponent(Number(lat).toFixed(6) + ',' + Number(lng).toFixed(6));
      };

      this.setActiveMarker = function (propId) {
        var L = $window.L;
        activeMarkerId = propId || null;
        if (!L) return;
        Object.keys(markerById).forEach(function (id) {
          var entry = markerById[id];
          if (entry && entry.marker && entry.prop) {
            var active = id === activeMarkerId;
            entry.marker.setIcon(createDotIcon(L, entry.prop, active));
            entry.marker.setZIndexOffset(active ? 500 : 0);
          }
        });
      };

      this.renderMainMarkers = function (properties, formatPriceFn, onSelect) {
        var self = this;
        var L = $window.L;
        if (!mainMap || !L) return;

        mainMarkers.forEach(function (m) { mainMap.removeLayer(m); });
        mainMarkers = [];
        markerById = {};

        (properties || []).forEach(function (prop) {
          var isActive = prop.id === activeMarkerId;
          var marker = L.marker([prop.lat, prop.lng], {
            icon: createDotIcon(L, prop, isActive),
            zIndexOffset: isActive ? 500 : 0
          }).addTo(mainMap);

          var tooltipHtml = '<strong>' + escapeText(prop.title) + '</strong>' +
            '<span class="saleacre-tip-meta">' + escapeText(formatPriceFn(prop.price_cr)) + ' · ' + escapeText(prop.city || '') + '</span>';
          marker.bindTooltip(tooltipHtml, {
            direction: 'top',
            offset: [0, -10],
            opacity: 0.96,
            className: 'saleacre-dot-tooltip'
          });

          marker.on('click', function () {
            self.setActiveMarker(prop.id);
            if (typeof onSelect === 'function') onSelect(prop);
          });
          mainMarkers.push(marker);
          markerById[prop.id] = { marker: marker, prop: prop };
        });

        if (!hasAutoFitted && mainMarkers.length > 0) {
          hasAutoFitted = true;
          this.fitAllMarkers();
        }
      };

      this.focusLocation = function (lat, lng, zoom) {
        if (!mainMap) return;
        mainMap.flyTo([lat, lng], zoom || 12, { duration: 0.7 });
      };

      this.fitAllMarkers = function () {
        var L = $window.L;
        if (!mainMap || !L || mainMarkers.length === 0) return;
        var grp = L.featureGroup(mainMarkers);
        mainMap.fitBounds(grp.getBounds().pad(0.24), { animate: true, duration: 0.55, maxZoom: 12 });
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
          preferCanvas: true,
          minZoom: 3,
          maxBounds: [[-85, -180], [85, 180]],
          maxBoundsViscosity: 1.0
        }).setView(startCoords, 10);
        pickerTileLayer = L.tileLayer(buildTileUrl(tileStyle), {
          attribution: AppConfig.CARTO_ATTRIBUTION,
          maxZoom: 19,
          minZoom: 3,
          noWrap: true,
          bounds: [[-85, -180], [85, 180]],
          updateWhenZooming: false,
          updateWhenIdle: true,
          keepBuffer: 3,
          crossOrigin: 'anonymous'
        }).addTo(pickerMap);

        var pinIcon = L.divIcon({
          className: 'saleacre-dot-icon',
          html: '<div class="saleacre-map-dot is-active" style="--dot-color:#C84B28"><span class="saleacre-dot-pulse"></span><span class="saleacre-dot-core"></span></div>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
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
