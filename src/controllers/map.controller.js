(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('MapCtrl', ['$scope', '$timeout', 'MapService', 'AppConfig', function ($scope, $timeout, MapService, AppConfig) {
      var vm = this;

      vm.activeCategory = 'all';
      vm.selectedProp = null;
      vm.locationQuery = '';
      vm.locationResults = [];
      vm.searchingLocation = false;
      vm.locationError = null;

      function getMainCtrl() {
        return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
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
            MapService.focusLocation(prop.lat, prop.lng, 11);
          });
        });
      }

      vm.initIfVisible = function () {
        var main = getMainCtrl();
        var pal = main ? (AppConfig.WADA_PALETTES[main.activePalette] || {}) : {};
        MapService.initMainMap('main-map', pal.tileStyle || 'light_all', function (prop) {
          vm.selectedProp = prop;
        });
        renderPins();
        MapService.invalidateMainMap();
      };

      vm.setCategory = function (cat) {
        vm.activeCategory = cat;
        renderPins();
        MapService.fitAllMarkers();
      };

      vm.fitAll = function () {
        vm.selectedProp = null;
        MapService.setActiveMarker(null);
        MapService.fitAllMarkers();
      };

      vm.clearSelectedProp = function () {
        vm.selectedProp = null;
        MapService.setActiveMarker(null);
      };

      vm.useMyLocation = function () {
        var main = getMainCtrl();
        if (main) main.requestUserLocation(true);
      };

      vm.reloadTiles = function () {
        var main = getMainCtrl();
        var style = main ? (AppConfig.WADA_PALETTES[main.activePalette] || {}).tileStyle : 'light_all';
        MapService.refreshTileLayers(style);
        if (main) main.notify('Map tiles refreshed from CARTO.', 'info');
      };

      vm.searchPlace = function () {
        var q = (vm.locationQuery || '').trim();
        vm.locationError = null;
        if (q.length < 2) {
          vm.locationError = 'Enter at least 2 characters to search a place.';
          return;
        }
        vm.searchingLocation = true;
        MapService.searchLocations(q)
          .then(function (places) {
            vm.searchingLocation = false;
            vm.locationResults = places;
            if (places.length === 0) {
              vm.locationError = 'No matching locations found.';
            }
          })
          .catch(function () {
            vm.searchingLocation = false;
            vm.locationError = 'Location search unavailable right now.';
          });
      };

      vm.selectPlace = function (place) {
        vm.locationResults = [];
        vm.locationQuery = place.display_name;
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
            MapService.setActiveMarker(prop.id);
            MapService.focusLocation(prop.lat, prop.lng, 12);
          }
        }, 120);
      });

      $scope.$on('saleacre:flyToCoords', function (_e, place) {
        $timeout(function () {
          vm.initIfVisible();
          if (place) {
            vm.locationQuery = place.display_name || '';
            MapService.focusLocation(place.lat, place.lng, 12);
          }
        }, 120);
      });
    }]);
})();
