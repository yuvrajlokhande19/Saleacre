(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('MapCtrl', ['$scope', '$timeout', 'MapService', 'AppConfig', 'SearchService', function ($scope, $timeout, MapService, AppConfig, SearchService) {
      var vm = this;

      vm.activeCategory = 'all';
      vm.selectedProp = null;
      vm.visibleProperties = [];
      vm.locationQuery = '';
      vm.locationResults = [];
      vm.searchingLocation = false;
      vm.locationError = null;
      vm.mapTheme = 'light_all'; // 'light_all' (default earlier view) | 'voyager' | 'satellite'
      vm.scrollZoomUnlocked = false;
      vm.highlightedCity = '';

      function getMainCtrl() {
        return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
      }

      function updateVisibleInBounds(bounds) {
        var main = getMainCtrl();
        if (!main) return;
        var filtered = (main.properties || []).filter(function (p) {
          return p.status === 'approved' && (vm.activeCategory === 'all' || p.typology === vm.activeCategory);
        });
        if (!bounds || typeof bounds.contains !== 'function') {
          vm.visibleProperties = filtered;
          return;
        }
        var inside = filtered.filter(function (p) {
          return bounds.contains([p.lat, p.lng]);
        });
        vm.visibleProperties = inside.length > 0 ? inside : filtered.slice(0, 8);
      }

      function renderPins() {
        var main = getMainCtrl();
        if (!main) return;
        var visible = (main.properties || []).filter(function (p) {
          return p.status === 'approved' && (vm.activeCategory === 'all' || p.typology === vm.activeCategory);
        });
        MapService.renderMainMarkers(visible, main.formatPrice, function (prop) {
          $scope.$applyAsync(function () {
            vm.selectedProp = prop;
            main.trackEvent('map_pin_click', prop);
            MapService.focusLocation(prop.lat, prop.lng, 12);
          });
        });
        updateVisibleInBounds(MapService.getMainBounds());
      }

      vm.initIfVisible = function () {
        var main = getMainCtrl();
        var pal = main ? (AppConfig.WADA_PALETTES[main.activePalette] || {}) : {};
        MapService.initMainMap('main-map', pal.tileStyle || 'light_all', function (prop) {
          vm.selectedProp = prop;
        });
        MapService.setBoundsListener(function (bounds) {
          $scope.$applyAsync(function () {
            updateVisibleInBounds(bounds);
          });
        });
        renderPins();
        MapService.invalidateMainMap();
      };

      vm.setCategory = function (cat) {
        vm.activeCategory = cat;
        renderPins();
        MapService.fitAllMarkers();
      };

      vm.setMapTheme = function (style) {
        vm.mapTheme = style;
        MapService.refreshTileLayers(style);
      };

      vm.toggleScrollZoom = function () {
        vm.scrollZoomUnlocked = !vm.scrollZoomUnlocked;
        MapService.setScrollWheelZoom(vm.scrollZoomUnlocked);
      };

      vm.fitAll = function () {
        vm.selectedProp = null;
        vm.highlightedCity = '';
        MapService.clearCityHighlight();
        MapService.setActiveMarker(null);
        MapService.fitAllMarkers();
      };

      vm.clearSelectedProp = function () {
        vm.selectedProp = null;
        MapService.setActiveMarker(null);
      };

      vm.googleMapsUrl = function (prop) {
        if (!prop) return '#';
        return MapService.getGoogleMapsUrl(prop.lat, prop.lng);
      };

      vm.useMyLocation = function () {
        var main = getMainCtrl();
        if (main) main.requestUserLocation(true);
      };

      vm.reloadTiles = function () {
        var main = getMainCtrl();
        var style = main ? (AppConfig.WADA_PALETTES[main.activePalette] || {}).tileStyle : 'light_all';
        MapService.refreshTileLayers(style);
        if (main) main.notify('Map tiles refreshed.', 'info');
      };

      vm.searchPlace = function () {
        var q = (vm.locationQuery || '').trim();
        vm.locationError = null;
        if (q.length < 2) {
          vm.locationError = 'Enter at least 2 characters to search a place.';
          return;
        }
        var parsed = SearchService.parseQuery(q);
        vm.searchingLocation = true;
        MapService.searchLocations(parsed.corrected || q)
          .then(function (places) {
            vm.searchingLocation = false;
            vm.locationResults = places;
            if (places.length === 0) {
              vm.locationError = 'No matching locations found in India.';
            } else {
              // Automatically zoom smoothly to the #1 best Maharashtra match!
              var best = places[0];
              vm.highlightedCity = best.city || best.display_name;
              MapService.highlightCity(best.lat, best.lng, 7500, vm.highlightedCity);
              MapService.focusLocation(best.lat, best.lng, 12);
            }
          })
          .catch(function () {
            vm.searchingLocation = false;
            vm.locationError = 'Location search unavailable right now.';
          });
      };

      vm.openStreetView = function (prop) {
        var target = prop || vm.selectedProp || MapService.getMapCenter();
        if (!target) return;
        var url = MapService.getStreetViewUrl(target.lat, target.lng);
        window.open(url, '_blank', 'noopener');
      };

      vm.selectPlace = function (place) {
        vm.locationResults = [];
        vm.locationQuery = place.display_name;
        vm.highlightedCity = place.city || place.display_name;
        MapService.highlightCity(place.lat, place.lng, 7500, vm.highlightedCity);
        MapService.focusLocation(place.lat, place.lng, 12);
      };

      $scope.$on('saleacre:viewChanged', function (_e, viewName) {
        if (viewName === 'map') {
          $timeout(function () { vm.initIfVisible(); }, 80);
        }
      });

      $scope.$on('saleacre:propertiesUpdated', function () {
        renderPins();
      });

      $scope.$on('saleacre:focusMapProperty', function (_e, prop) {
        $timeout(function () {
          vm.initIfVisible();
          if (prop) {
            vm.selectedProp = prop;
            vm.locationQuery = prop.city || prop.location_name || '';
            MapService.setActiveMarker(prop.id);
            MapService.focusLocation(prop.lat, prop.lng, 13);
          }
        }, 120);
      });

      $scope.$on('saleacre:clearMapPreview', function () {
        vm.selectedProp = null;
        MapService.setActiveMarker(null);
      });

      $scope.$on('saleacre:flyToCoords', function (_e, place) {
        $timeout(function () {
          vm.initIfVisible();
          if (place) {
            vm.locationQuery = place.display_name || '';
            vm.highlightedCity = place.city || place.display_name || '';
            if (place.isUserGps) {
              MapService.setUserLocationMarker(place.lat, place.lng, vm.highlightedCity);
              MapService.focusLocation(place.lat, place.lng, 14, 0.55);
            } else {
              MapService.highlightCity(place.lat, place.lng, 7500, vm.highlightedCity);
              MapService.focusLocation(place.lat, place.lng, 12, 0.65);
            }
          }
        }, 40);
      });

      $scope.$on('saleacre:updateUserLocationLabel', function (_e, place) {
        if (place) {
          vm.locationQuery = place.display_name || vm.locationQuery;
          vm.highlightedCity = place.city || vm.highlightedCity;
          MapService.setUserLocationMarker(place.lat, place.lng, vm.highlightedCity);
        }
      });
    }]);
})();
