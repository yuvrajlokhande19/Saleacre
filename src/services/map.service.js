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
      var focusCircle = null;
      var userLocationMarker = null;
      var satLabelsLayer = null;
      var satRoadsLayer = null;
      var miniMap = null;
      var layoutLayers = [];
      var pickerLayoutRect = null;
      var hasAutoFitted = false;
      var lastProperties = [];
      var lastFormatPrice = null;
      var lastOnSelect = null;
      var currentStyle = 'light_all';
      var pickerMap = null;
      var pickerTileLayer = null;
      var pickerSatRoads = null;
      var pickerSatLabels = null;
      var pickerMarker = null;
      var pickerLayoutGroup = null;
      var pickerClickHandler = null;
      var blueprintMap = null;

      function buildTileUrl(style) {
        var s = style || 'light_all';
        if (s === 'satellite') {
          // High-resolution Esri World Imagery satellite tiles (free, no API key required)
          return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
        }
        var cb = CacheService.getTileCacheToken();
        return AppConfig.TILE_PROXY_URL + '?style=' + encodeURIComponent(s) + '&z={z}&x={x}&y={y}&cb=' + encodeURIComponent(cb);
      }

      function getTileAttribution(style) {
        if (style === 'satellite') {
          return 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics';
        }
        return AppConfig.CARTO_ATTRIBUTION;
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

      function createClusterIcon(L, count) {
        var size = count >= 50 ? 44 : (count >= 10 ? 40 : 34);
        var cls = 'saleacre-cluster-dot' + (count >= 50 ? ' is-large' : '');
        var html = '<div class="' + cls + '" style="width:' + size + 'px;height:' + size + 'px" title="' + count + ' properties in this area">' +
          '<span>' + count + '+</span>' +
          '</div>';
        return L.divIcon({
          className: 'saleacre-dot-icon',
          html: html,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2]
        });
      }

      function feetToLatLngOffsets(lat, widthFt, lengthFt) {
        // 1 ft ≈ 0.3048 m; 1 deg lat ≈ 111320 m
        var metersH = Math.max(12, (Number(lengthFt) || 60) * 0.3048);
        var metersW = Math.max(12, (Number(widthFt) || 40) * 0.3048);
        var dLat = (metersH / 2) / 111320;
        var cosLat = Math.max(0.2, Math.cos((Number(lat) * Math.PI) / 180));
        var dLng = (metersW / 2) / (111320 * cosLat);
        return { dLat: dLat, dLng: dLng };
      }

      function loadSavedLayoutsMap() {
        try {
          var raw = $window.localStorage.getItem('saleacre_layouts_map');
          return raw ? JSON.parse(raw) : {};
        } catch (e) { return {}; }
      }

      this.setPickerBasemap = function (style) {
        var L = $window.L;
        if (!pickerMap || !L) return;
        var s = style || 'voyager';
        if (pickerTileLayer) pickerMap.removeLayer(pickerTileLayer);
        if (pickerSatRoads) { pickerMap.removeLayer(pickerSatRoads); pickerSatRoads = null; }
        if (pickerSatLabels) { pickerMap.removeLayer(pickerSatLabels); pickerSatLabels = null; }
        pickerTileLayer = L.tileLayer(buildTileUrl(s), {
          attribution: getTileAttribution(s),
          maxZoom: 19,
          minZoom: 3,
          noWrap: true,
          bounds: [[-85, -180], [85, 180]],
          crossOrigin: s === 'satellite' ? false : 'anonymous'
        }).addTo(pickerMap);
        pickerTileLayer.bringToBack();
        if (s === 'satellite') {
          pickerSatRoads = L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
            { maxZoom: 19, minZoom: 3, noWrap: true, opacity: 0.9, pane: 'overlayPane' }
          ).addTo(pickerMap);
          pickerSatLabels = L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
            { maxZoom: 19, minZoom: 3, noWrap: true, pane: 'overlayPane' }
          ).addTo(pickerMap);
        }
      };

      this.setPickerClickHandler = function (fn) {
        pickerClickHandler = typeof fn === 'function' ? fn : null;
      };

      this.renderPickerLayout = function (outerPoints, outerColor, zones, activePoints, activeColor, fit) {
        var L = $window.L;
        if (!pickerMap || !L) return;
        if (!pickerLayoutGroup) {
          pickerLayoutGroup = L.layerGroup().addTo(pickerMap);
        }
        pickerLayoutGroup.clearLayers();

        var allPts = [];
        if (Array.isArray(outerPoints) && outerPoints.length >= 3) {
          var outerPoly = L.polygon(outerPoints, {
            color: outerColor || '#1D1916',
            weight: 2.5,
            fillColor: outerColor || '#DDD4C3',
            fillOpacity: 0.16,
            dashArray: '6 4'
          }).addTo(pickerLayoutGroup);
          outerPoly.bindTooltip('<strong>Layout Outer Boundary</strong>', { sticky: true, className: 'saleacre-dot-tooltip' });
          allPts = allPts.concat(outerPoints);
        } else if (Array.isArray(outerPoints) && outerPoints.length >= 2) {
          L.polyline(outerPoints, { color: outerColor || '#1D1916', weight: 2, dashArray: '4 4' }).addTo(pickerLayoutGroup);
        }

        (zones || []).forEach(function (z) {
          if (!z || !Array.isArray(z.points) || z.points.length < 3) return;
          var zp = L.polygon(z.points, {
            color: z.color || '#B23C27',
            weight: 2,
            fillColor: z.color || '#B23C27',
            fillOpacity: 0.42
          }).addTo(pickerLayoutGroup);
          zp.bindTooltip(
            '<strong>' + escapeText(z.name || z.categoryLabel || z.category) + '</strong>' +
            '<span class="saleacre-tip-meta">' + escapeText(z.categoryLabel || z.category || 'Zone') + '</span>',
            { sticky: true, className: 'saleacre-dot-tooltip' }
          );
          allPts = allPts.concat(z.points);
        });

        // In-progress drawing dots & connecting line
        if (Array.isArray(activePoints) && activePoints.length > 0) {
          var c = activeColor || '#B23C27';
          if (activePoints.length >= 3) {
            L.polygon(activePoints, { color: c, weight: 2, fillColor: c, fillOpacity: 0.25, dashArray: '4 3' }).addTo(pickerLayoutGroup);
          } else if (activePoints.length === 2) {
            L.polyline(activePoints, { color: c, weight: 2.5, dashArray: '4 3' }).addTo(pickerLayoutGroup);
          }
          activePoints.forEach(function (pt, idx) {
            var dotIcon = L.divIcon({
              className: 'saleacre-dot-icon',
              html: '<div style="width:20px;height:20px;border-radius:9999px;background:' + c + ';color:#fff;border:2px solid #fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.4)">' + (idx + 1) + '</div>',
              iconSize: [20, 20],
              iconAnchor: [10, 10]
            });
            L.marker(pt, { icon: dotIcon, interactive: false }).addTo(pickerLayoutGroup);
          });
        }

        if (fit && allPts.length >= 3) {
          pickerMap.fitBounds(L.latLngBounds(allPts).pad(0.28), { maxZoom: 18 });
        }
      };

      this.destroyBlueprintMap = function () {
        if (blueprintMap) {
          try { blueprintMap.remove(); } catch (e) {}
          blueprintMap = null;
        }
      };

      this.initBlueprintMap = function (containerId, prop, layoutData, style) {
        var L = $window.L;
        if (!L || !prop) return;
        this.destroyBlueprintMap();
        var el = $window.document.getElementById(containerId);
        if (!el) return;
        var data = layoutData || {};
        var outer = Array.isArray(data.outerPoints) ? data.outerPoints : [];
        var zones = Array.isArray(data.zones) ? data.zones : [];

        var center = [Number(prop.lat) || 20.7204, Number(prop.lng) || 78.5736];
        blueprintMap = L.map(el, {
          zoomControl: true,
          attributionControl: false,
          scrollWheelZoom: false,
          preferCanvas: true
        }).setView(center, 16);

        var st = style || 'satellite';
        L.tileLayer(buildTileUrl(st), { maxZoom: 19, noWrap: true, crossOrigin: st === 'satellite' ? false : 'anonymous' }).addTo(blueprintMap);
        if (st === 'satellite') {
          L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, opacity: 0.85 }).addTo(blueprintMap);
          L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(blueprintMap);
        }

        var boundsPts = [];
        if (outer.length >= 3) {
          L.polygon(outer, {
            color: data.outerColor || '#1D1916',
            weight: 3,
            fillColor: '#F5F2EC',
            fillOpacity: 0.14
          }).addTo(blueprintMap).bindTooltip('<strong>' + escapeText(prop.title) + ' Boundary</strong>', { sticky: true, className: 'saleacre-dot-tooltip' });
          boundsPts = boundsPts.concat(outer);
        }
        zones.forEach(function (z) {
          if (!z || !Array.isArray(z.points) || z.points.length < 3) return;
          var poly = L.polygon(z.points, {
            color: '#FFFFFF',
            weight: 1.5,
            fillColor: z.color || '#B23C27',
            fillOpacity: 0.65
          }).addTo(blueprintMap);
          poly.bindTooltip('<strong>' + escapeText(z.name || z.categoryLabel || z.category) + '</strong>', { sticky: true, className: 'saleacre-dot-tooltip' });
          boundsPts = boundsPts.concat(z.points);
        });
        if (boundsPts.length >= 2) {
          blueprintMap.fitBounds(L.latLngBounds(boundsPts).pad(0.24), { maxZoom: 18 });
        }
        $window.setTimeout(function () { if (blueprintMap) blueprintMap.invalidateSize(); }, 180);
      };

      function renderLayoutSquares(L) {
        if (!mainMap || !L) return;
        layoutLayers.forEach(function (ly) { mainMap.removeLayer(ly); });
        layoutLayers = [];

        var zoom = mainMap.getZoom();
        var savedLayouts = loadSavedLayoutsMap();
        var props = lastProperties || [];

        props.forEach(function (prop) {
          var ldata = prop.layout_data || null;
          var custom = savedLayouts[prop.id] || prop.layout_bounds;

          // 1. Render full multi-zone NA Layout polygons (outer boundary + parks/roads/plots/amenities)
          if (ldata && Array.isArray(ldata.outerPoints) && ldata.outerPoints.length >= 3 && zoom >= 11) {
            var oPoly = L.polygon(ldata.outerPoints, {
              color: ldata.outerColor || '#1D1916',
              weight: 2.5,
              fillColor: ldata.outerColor || '#E8E0D2',
              fillOpacity: 0.18
            }).addTo(mainMap);
            oPoly.bindTooltip(
              '<strong>' + escapeText(prop.title) + '</strong>' +
              '<span class="saleacre-tip-meta">NA Layout · ' + escapeText((ldata.totalPlots || 0) + ' Plots') + '</span>',
              { sticky: true, className: 'saleacre-dot-tooltip' }
            );
            oPoly.on('click', function () {
              if (typeof lastOnSelect === 'function') lastOnSelect(prop);
            });
            layoutLayers.push(oPoly);

            if (zoom >= 12 && Array.isArray(ldata.zones)) {
              ldata.zones.forEach(function (z) {
                if (!z || !Array.isArray(z.points) || z.points.length < 3) return;
                var zPoly = L.polygon(z.points, {
                  color: '#FFFFFF',
                  weight: 1.2,
                  fillColor: z.color || '#B23C27',
                  fillOpacity: 0.58
                }).addTo(mainMap);
                zPoly.bindTooltip(
                  '<strong>' + escapeText(z.name || z.categoryLabel || z.category) + '</strong>' +
                  '<span class="saleacre-tip-meta">' + escapeText(prop.title) + '</span>',
                  { sticky: true, className: 'saleacre-dot-tooltip' }
                );
                zPoly.on('click', function () {
                  if (typeof lastOnSelect === 'function') lastOnSelect(prop);
                });
                layoutLayers.push(zPoly);
              });
            }
            return;
          }

          // 2. Render simple colored plot/farm boundary square
          var shouldShow = !!custom || (zoom >= 13 && (prop.typology === 'commercial' || prop.typology === 'estate'));
          if (!shouldShow) return;

          var lat = Number(prop.lat);
          var lng = Number(prop.lng);
          if (!isFinite(lat) || !isFinite(lng)) return;

          var widthFt = (custom && custom.widthFt) || prop.width_ft || (prop.typology === 'estate' ? 280 : 60);
          var lengthFt = (custom && custom.lengthFt) || prop.length_ft || (prop.typology === 'estate' ? 320 : 80);
          var color = (custom && custom.color) || TYPOLOGY_COLORS[prop.typology] || '#B23C27';

          var scaleBoost = zoom <= 12 ? 3.2 : (zoom <= 13 ? 1.8 : 1.0);
          var off = feetToLatLngOffsets(lat, widthFt * scaleBoost, lengthFt * scaleBoost);
          var rectBounds = [
            [lat - off.dLat, lng - off.dLng],
            [lat + off.dLat, lng + off.dLng]
          ];
          var rect = L.rectangle(rectBounds, {
            color: color,
            weight: custom ? 2.5 : 1.75,
            fillColor: color,
            fillOpacity: custom ? 0.28 : 0.16,
            dashArray: custom ? '' : '4 3'
          }).addTo(mainMap);

          rect.bindTooltip(
            '<strong>' + escapeText((custom && custom.name) || prop.title) + '</strong>' +
            '<span class="saleacre-tip-meta">Layout: ' + Math.round(widthFt) + ' × ' + Math.round(lengthFt) + ' ft (' + Math.round(widthFt * lengthFt).toLocaleString('en-IN') + ' sq.ft)</span>',
            { direction: 'top', className: 'saleacre-dot-tooltip' }
          );
          rect.on('click', function () {
            if (typeof lastOnSelect === 'function') lastOnSelect(prop);
          });
          layoutLayers.push(rect);
        });
      }

      this.setPickerLayoutSquare = function (lat, lng, widthFt, lengthFt, color, enabled) {
        var L = $window.L;
        if (!pickerMap || !L) return;
        if (pickerLayoutRect) {
          pickerMap.removeLayer(pickerLayoutRect);
          pickerLayoutRect = null;
        }
        if (!enabled) return;
        var off = feetToLatLngOffsets(lat, widthFt || 60, lengthFt || 80);
        // Slightly enlarge visually when zoomed far out so lister clearly sees the square
        var zoom = pickerMap.getZoom();
        var boost = zoom <= 11 ? 8 : (zoom <= 13 ? 3 : 1);
        pickerLayoutRect = L.rectangle([
          [lat - off.dLat * boost, lng - off.dLng * boost],
          [lat + off.dLat * boost, lng + off.dLng * boost]
        ], {
          color: color || '#B23C27',
          weight: 2.5,
          fillColor: color || '#B23C27',
          fillOpacity: 0.28
        }).addTo(pickerMap);
      };

      function renderClusteredMarkers(self, L) {
        if (!mainMap || !L) return;
        mainMarkers.forEach(function (m) { mainMap.removeLayer(m); });
        mainMarkers = [];
        markerById = {};
        renderLayoutSquares(L);

        var props = lastProperties || [];
        if (props.length === 0) return;

        var zoom = mainMap.getZoom();
        var clusterRadiusPx = zoom >= 14 ? 0 : 46;
        var clusters = [];

        props.forEach(function (prop) {
          var lat = Number(prop.lat);
          var lng = Number(prop.lng);
          if (!isFinite(lat) || !isFinite(lng)) return;

          var pt = mainMap.latLngToContainerPoint([lat, lng]);
          var placed = null;

          if (clusterRadiusPx > 0) {
            for (var i = 0; i < clusters.length; i++) {
              var c = clusters[i];
              var dx = c.px - pt.x;
              var dy = c.py - pt.y;
              if (Math.sqrt(dx * dx + dy * dy) <= clusterRadiusPx) {
                placed = c;
                break;
              }
            }
          }

          if (placed) {
            var n = placed.items.length;
            placed.lat = (placed.lat * n + lat) / (n + 1);
            placed.lng = (placed.lng * n + lng) / (n + 1);
            placed.px = (placed.px * n + pt.x) / (n + 1);
            placed.py = (placed.py * n + pt.y) / (n + 1);
            placed.items.push(prop);
          } else {
            clusters.push({ lat: lat, lng: lng, px: pt.x, py: pt.y, items: [prop] });
          }
        });

        clusters.forEach(function (cluster) {
          if (cluster.items.length === 1) {
            var prop = cluster.items[0];
            var isActive = prop.id === activeMarkerId;
            var priceLabel = lastFormatPrice ? lastFormatPrice(prop.price_cr) : '';
            var shortPrice = priceLabel.replace(' Lakh', 'L').replace(' Cr', 'Cr');
            var color = TYPOLOGY_COLORS[prop.typology] || '#B23C27';
            var pinCls = 'saleacre-price-pill' + (isActive ? ' is-active' : '');
            var marker = L.marker([prop.lat, prop.lng], {
              icon: L.divIcon({
                className: 'saleacre-dot-icon',
                html: '<div class="' + pinCls + '" style="--dot-color:' + color + '">' + escapeText(shortPrice || '•') + '</div>',
                iconSize: [54, 24],
                iconAnchor: [27, 12]
              }),
              zIndexOffset: isActive ? 500 : 10
            }).addTo(mainMap);

            var tooltipHtml = '<strong>' + escapeText(prop.title) + '</strong>' +
              '<span class="saleacre-tip-meta">' + escapeText(priceLabel) + ' · ' + escapeText(prop.dimension_label || '') + ' · ' + escapeText(prop.city || '') + '</span>';
            marker.bindTooltip(tooltipHtml, {
              direction: 'top',
              offset: [0, -10],
              opacity: 0.96,
              className: 'saleacre-dot-tooltip'
            });

            marker.on('click', function () {
              self.setActiveMarker(prop.id);
              if (typeof lastOnSelect === 'function') lastOnSelect(prop);
            });
            mainMarkers.push(marker);
            markerById[prop.id] = { marker: marker, prop: prop };
          } else {
            var clusterMarker = L.marker([cluster.lat, cluster.lng], {
              icon: createClusterIcon(L, cluster.items.length),
              zIndexOffset: 250
            }).addTo(mainMap);

            clusterMarker.bindTooltip(cluster.items.length + ' properties — click to zoom in', {
              direction: 'top',
              offset: [0, -14],
              opacity: 0.95,
              className: 'saleacre-dot-tooltip'
            });

            clusterMarker.on('click', function () {
              var latLngs = cluster.items.map(function (p) { return [Number(p.lat), Number(p.lng)]; });
              var bounds = L.latLngBounds(latLngs);
              if (bounds.isValid() && mainMap.getZoom() < 15) {
                mainMap.flyToBounds(bounds.pad(0.45), { maxZoom: Math.max(mainMap.getZoom() + 3, 12), duration: 0.55 });
              } else {
                mainMap.flyTo([cluster.lat, cluster.lng], Math.min(mainMap.getZoom() + 3, 16), { duration: 0.55 });
              }
            });
            mainMarkers.push(clusterMarker);
          }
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
          scrollWheelZoom: false, // Prevents hijacking page body scroll on laptops!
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
          renderClusteredMarkers(mainMap._saleacreSelf, L);
          if (typeof mainMap._saleacreBoundsCb === 'function') {
            mainMap._saleacreBoundsCb(mainMap.getBounds());
          }
        });

        mainMap._saleacreSelf = this;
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

        lastProperties = properties || [];
        lastFormatPrice = formatPriceFn;
        lastOnSelect = onSelect;

        renderClusteredMarkers(self, L);

        if (!hasAutoFitted && lastProperties.length > 0) {
          hasAutoFitted = true;
          this.fitAllMarkers();
        }
      };

      this.setScrollWheelZoom = function (enabled) {
        if (!mainMap) return;
        if (enabled) mainMap.scrollWheelZoom.enable();
        else mainMap.scrollWheelZoom.disable();
      };

      this.highlightCity = function (lat, lng, radiusMeters, label) {
        var L = $window.L;
        if (!mainMap || !L) return;
        if (focusCircle) {
          mainMap.removeLayer(focusCircle);
          focusCircle = null;
        }
        focusCircle = L.circle([lat, lng], {
          radius: radiusMeters || 6500,
          color: '#B23C27',
          weight: 2.5,
          dashArray: '6 5',
          fillColor: '#B23C27',
          fillOpacity: 0.1
        }).addTo(mainMap);
        if (label) {
          focusCircle.bindTooltip('<strong>' + escapeText(label) + '</strong>', {
            direction: 'center',
            className: 'saleacre-dot-tooltip'
          });
        }
      };

      this.setUserLocationMarker = function (lat, lng, label) {
        var L = $window.L;
        if (!mainMap || !L) return;
        if (userLocationMarker) mainMap.removeLayer(userLocationMarker);
        var icon = L.divIcon({
          className: 'saleacre-dot-icon',
          html: '<div class="saleacre-user-dot" title="' + escapeText(label || 'Your live location') + '"><span class="saleacre-user-pulse"></span><span class="saleacre-user-core"></span></div>',
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        });
        userLocationMarker = L.marker([lat, lng], { icon: icon, zIndexOffset: 900 }).addTo(mainMap);
        userLocationMarker.bindTooltip('<strong>You are here</strong>' + (label ? '<span class="saleacre-tip-meta">' + escapeText(label) + '</span>' : ''), {
          direction: 'top',
          offset: [0, -12],
          className: 'saleacre-dot-tooltip'
        });
      };

      this.getStreetViewUrl = function (lat, lng) {
        return 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' +
          encodeURIComponent(Number(lat).toFixed(6) + ',' + Number(lng).toFixed(6));
      };

      this.getMapCenter = function () {
        if (!mainMap) return { lat: 20.7453, lng: 78.6022 };
        var c = mainMap.getCenter();
        return { lat: c.lat, lng: c.lng };
      };

      this.clearCityHighlight = function () {
        if (mainMap && focusCircle) {
          mainMap.removeLayer(focusCircle);
          focusCircle = null;
        }
      };

      this.focusLocation = function (lat, lng, zoom, duration) {
        if (!mainMap) return;
        mainMap.flyTo([lat, lng], zoom || 12, { duration: duration || 0.6, easeLinearity: 0.25 });
      };

      this.fitAllMarkers = function () {
        var L = $window.L;
        if (!mainMap || !L) return;
        var pts = (lastProperties || []).map(function (p) { return [Number(p.lat), Number(p.lng)]; }).filter(function (xy) { return isFinite(xy[0]) && isFinite(xy[1]); });
        if (pts.length === 0) return;
        var bounds = L.latLngBounds(pts);
        mainMap.fitBounds(bounds.pad(0.24), { animate: true, duration: 0.55, maxZoom: 12 });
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
          if (pickerClickHandler) {
            var handled = pickerClickHandler(e.latlng.lat, e.latlng.lng);
            if (handled) return;
          }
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

      function syncSatelliteOverlays(L, style) {
        if (!mainMap || !L) return;
        if (satLabelsLayer) { mainMap.removeLayer(satLabelsLayer); satLabelsLayer = null; }
        if (satRoadsLayer) { mainMap.removeLayer(satRoadsLayer); satRoadsLayer = null; }
        if (style === 'satellite') {
          // Hybrid Satellite: crisp roads, highways, shops, towns & place names layered on top!
          satRoadsLayer = L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
            { maxZoom: 19, minZoom: 3, noWrap: true, opacity: 0.9, pane: 'overlayPane' }
          ).addTo(mainMap);
          satLabelsLayer = L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
            { maxZoom: 19, minZoom: 3, noWrap: true, pane: 'overlayPane' }
          ).addTo(mainMap);
        }
      }

      this.destroyMiniMap = function () {
        if (miniMap) {
          try { miniMap.remove(); } catch (e) {}
          miniMap = null;
        }
      };

      this.initMiniMap = function (containerId, prop, landmarks) {
        var L = $window.L;
        if (!L || !prop) return;
        this.destroyMiniMap();
        var el = $window.document.getElementById(containerId);
        if (!el) return;

        var pLat = Number(prop.lat);
        var pLng = Number(prop.lng);
        miniMap = L.map(el, {
          zoomControl: true,
          attributionControl: false,
          scrollWheelZoom: false,
          preferCanvas: true,
          minZoom: 4
        }).setView([pLat, pLng], 12);

        L.tileLayer(buildTileUrl('voyager'), {
          maxZoom: 19,
          noWrap: true,
          keepBuffer: 2,
          crossOrigin: 'anonymous'
        }).addTo(miniMap);

        // Property pin
        var propIcon = L.divIcon({
          className: 'saleacre-dot-icon',
          html: '<div class="saleacre-map-dot is-active" style="--dot-color:#B23C27"><span class="saleacre-dot-pulse"></span><span class="saleacre-dot-core"></span></div>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });
        L.marker([pLat, pLng], { icon: propIcon, zIndexOffset: 600 })
          .addTo(miniMap)
          .bindTooltip('<strong>' + escapeText(prop.title) + '</strong>', { direction: 'top', offset: [0, -10], className: 'saleacre-dot-tooltip' });

        var boundsPts = [[pLat, pLng]];
        (landmarks || []).forEach(function (lm) {
          var lIcon = L.divIcon({
            className: 'saleacre-dot-icon',
            html: '<div style="width:12px;height:12px;border-radius:9999px;background:' + (lm.color || '#0F3957') + ';border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35)"></div>',
            iconSize: [12, 12],
            iconAnchor: [6, 6]
          });
          L.marker([lm.lat, lm.lng], { icon: lIcon })
            .addTo(miniMap)
            .bindTooltip('<strong>' + escapeText(lm.name) + '</strong><span class="saleacre-tip-meta">' + escapeText(lm.distanceText) + ' road</span>', { direction: 'top', offset: [0, -6], className: 'saleacre-dot-tooltip' });
          if (lm.distanceKm <= 25) boundsPts.push([lm.lat, lm.lng]);
        });

        if (boundsPts.length > 1) {
          miniMap.fitBounds(L.latLngBounds(boundsPts).pad(0.28), { maxZoom: 13 });
        }
        $window.setTimeout(function () { if (miniMap) miniMap.invalidateSize(); }, 180);
      };

      this.refreshTileLayers = function (tileStyle) {
        var L = $window.L;
        if (!L) return;
        currentStyle = tileStyle || currentStyle || 'light_all';
        CacheService.bumpTileCacheToken();
        var nextUrl = buildTileUrl(currentStyle);
        if (mainTileLayer && mainMap) {
          mainMap.removeLayer(mainTileLayer);
          mainTileLayer = L.tileLayer(nextUrl, {
            attribution: getTileAttribution(currentStyle),
            maxZoom: 19,
            minZoom: 3,
            noWrap: true,
            bounds: [[-85, -180], [85, 180]],
            updateWhenZooming: false,
            updateWhenIdle: true,
            keepBuffer: 2,
            crossOrigin: currentStyle === 'satellite' ? false : 'anonymous'
          }).addTo(mainMap);
          mainTileLayer.bringToBack();
          syncSatelliteOverlays(L, currentStyle);
        }
        if (pickerTileLayer) {
          pickerTileLayer.setUrl(buildTileUrl('voyager'));
          pickerTileLayer.redraw();
        }
      };
    }]);
})();
