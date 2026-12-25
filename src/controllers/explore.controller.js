(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('ExploreCtrl', ['$scope', '$timeout', 'MapService', 'SearchService', function ($scope, $timeout, MapService, SearchService) {
      var vm = this;

      vm.searchQuery = '';
      vm.correctedHint = '';
      vm.activeCategory = 'all';
      vm.sortBy = 'featured';
      vm.maxPriceCr = 0; // 0 = no limit
      vm.visibleLimit = 18;
      vm.showMobileFilters = false;
      vm.placeSuggestions = [];
      vm.searchingPlaces = false;
      var searchTimer = null;

      vm.setCategory = function (cat) {
        vm.activeCategory = cat;
        var label = cat === 'all' ? 'Properties' : SearchService.categoryLabel(cat, 'en') + 's';
        SearchService.updateSeoMeta(
          label + ' in Wardha & Vidarbha | SaleAcre',
          'Browse verified ' + label.toLowerCase() + ' across Wardha, Sawangi Meghe, Hinganghat, Arvi, Deoli and Seloo.'
        );
      };

      vm.applyQuickSearch = function (text) {
        vm.searchQuery = text;
        vm.onSearchChange();
      };

      vm.loadMore = function () {
        vm.visibleLimit += 18;
      };

      vm.resetFilters = function () {
        vm.searchQuery = '';
        vm.correctedHint = '';
        vm.activeCategory = 'all';
        vm.sortBy = 'featured';
        vm.maxPriceCr = 0;
        vm.visibleLimit = 18;
        vm.placeSuggestions = [];
      };

      vm.onSearchChange = function () {
        if (searchTimer) $timeout.cancel(searchTimer);
        var q = (vm.searchQuery || '').trim();
        var parsed = SearchService.parseQuery(q);
        vm.correctedHint = (parsed.corrected && parsed.corrected !== q.toLowerCase() && q.length >= 3) ? parsed.corrected : '';
        if (q.length >= 3) {
          SearchService.updateSeoMeta(
            q + ' — Homes, Plots & Farms | SaleAcre',
            'Search results for ' + q + ' on SaleAcre. Compare prices, 2D plot sizes, and live map locations.'
          );
        }
        if (q.length < 2) {
          vm.placeSuggestions = [];
          return;
        }
        searchTimer = $timeout(function () {
          vm.searchingPlaces = true;
          if ($scope.$parent && $scope.$parent.main && typeof $scope.$parent.main.trackSearchTerm === 'function') {
            $scope.$parent.main.trackSearchTerm(parsed.corrected || q);
          }
          MapService.searchLocations(parsed.corrected || q)
            .then(function (places) {
              vm.placeSuggestions = places.slice(0, 4);
              vm.searchingPlaces = false;
            })
            .catch(function () {
              vm.searchingPlaces = false;
            });
        }, 320);
      };

      vm.jumpToPlaceOnMap = function (place, mainCtrl) {
        vm.placeSuggestions = [];
        mainCtrl.switchView('map');
        $timeout(function () {
          $scope.$root.$broadcast('saleacre:flyToCoords', place);
        }, 200);
      };

      var memoKey = '';
      var memoList = [];

      vm.filteredProperties = function (allProps) {
        var source = allProps || [];
        var q = (vm.searchQuery || '').trim();
        var nextKey = [source.length, source[0] && source[0].id, source[0] && source[0].status, vm.activeCategory, vm.sortBy, vm.maxPriceCr, q].join('|');
        if (nextKey === memoKey) {
          return memoList;
        }

        var parsed = SearchService.parseQuery(q);
        var list = source.filter(function (p) {
          if (p.status !== 'approved') return false;
          if (vm.activeCategory === 'layout') {
            if (!p.is_layout) return false;
          } else if (vm.activeCategory !== 'all' && p.typology !== vm.activeCategory) {
            return false;
          }
          if (parsed.category && vm.activeCategory === 'all' && p.typology !== parsed.category) return false;
          if (vm.maxPriceCr > 0 && Number(p.price_cr) > vm.maxPriceCr) return false;
          if (parsed.maxPriceCr && Number(p.price_cr) > parsed.maxPriceCr) return false;
          if (!q) return true;

          // Location intent: "near nagpur" matches properties within 85 km of Nagpur
          if (parsed.nearHub && typeof p.lat === 'number' && typeof p.lng === 'number') {
            var km = SearchService.haversineKm(parsed.nearHub.lat, parsed.nearHub.lng, p.lat, p.lng);
            if (km <= 85) return true;
          }

          var haystack = [
            p.title, p.title_mr, p.location_name, p.location_name_mr,
            p.city, p.typology, p.description, p.lister_name,
            SearchService.categoryLabel(p.typology, 'en'),
            SearchService.categoryLabel(p.typology, 'mr')
          ].join(' ').toLowerCase();

          if (parsed.words.length === 0) return true;
          return parsed.words.some(function (word) {
            return haystack.indexOf(word) !== -1;
          });
        });

        list = list.slice();
        if (vm.sortBy === 'priceAsc' || parsed.cheapIntent) {
          list.sort(function (a, b) { return Number(a.price_cr) - Number(b.price_cr); });
        } else if (vm.sortBy === 'priceDesc') {
          list.sort(function (a, b) { return Number(b.price_cr) - Number(a.price_cr); });
        } else if (vm.sortBy === 'areaDesc') {
          list.sort(function (a, b) { return Number(b.acres || 0) - Number(a.acres || 0); });
        } else if (vm.sortBy === 'rateAsc') {
          list.sort(function (a, b) { return Number(a.rate_per_sqft || 999999) - Number(b.rate_per_sqft || 999999); });
        } else if (parsed.nearHub) {
          list.sort(function (a, b) {
            return SearchService.haversineKm(parsed.nearHub.lat, parsed.nearHub.lng, a.lat, a.lng) -
              SearchService.haversineKm(parsed.nearHub.lat, parsed.nearHub.lng, b.lat, b.lng);
          });
        } else {
          list.sort(function (a, b) {
            var aw = (a.city && a.city.toLowerCase().indexOf('wardha') !== -1) ? 1 : 0;
            var bw = (b.city && b.city.toLowerCase().indexOf('wardha') !== -1) ? 1 : 0;
            if (aw !== bw) return bw - aw;
            return (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0);
          });
        }

        memoKey = nextKey;
        memoList = list;
        return memoList;
      };

      vm.carouselProperties = function (allProps) {
        var source = (allProps || []).filter(function (p) { return p.status === 'approved'; });
        return source.slice(0, 6);
      };

      vm.totalAcres = function (allProps) {
        var sum = (allProps || []).reduce(function (acc, p) {
          return p.status === 'approved' ? acc + (Number(p.acres) || 0) : acc;
        }, 0);
        return sum.toFixed(1);
      };

      vm.uniqueCitiesCount = function (allProps) {
        var set = {};
        (allProps || []).forEach(function (p) {
          if (p.status === 'approved' && p.city) set[p.city] = true;
        });
        return Object.keys(set).length;
      };
    }]);
})();
