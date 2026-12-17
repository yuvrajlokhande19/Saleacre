(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('ExploreCtrl', ['$scope', '$timeout', 'MapService', function ($scope, $timeout, MapService) {
      var vm = this;

      vm.searchQuery = '';
      vm.activeCategory = 'all';
      vm.sortBy = 'featured';
      vm.placeSuggestions = [];
      vm.searchingPlaces = false;
      var searchTimer = null;

      vm.setCategory = function (cat) {
        vm.activeCategory = cat;
      };

      vm.resetFilters = function () {
        vm.searchQuery = '';
        vm.activeCategory = 'all';
        vm.sortBy = 'featured';
        vm.placeSuggestions = [];
      };

      vm.onSearchChange = function () {
        if (searchTimer) $timeout.cancel(searchTimer);
        var q = (vm.searchQuery || '').trim();
        if (q.length < 2) {
          vm.placeSuggestions = [];
          return;
        }
        searchTimer = $timeout(function () {
          vm.searchingPlaces = true;
          MapService.searchLocations(q)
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
        var q = (vm.searchQuery || '').toLowerCase().trim();
        var nextKey = [source.length, source[0] && source[0].id, source[0] && source[0].status, vm.activeCategory, vm.sortBy, q].join('|');
        if (nextKey === memoKey) {
          return memoList;
        }
        var list = source.filter(function (p) {
          if (p.status !== 'approved') return false;
          var catMatch = vm.activeCategory === 'all' || p.typology === vm.activeCategory;
          if (!catMatch) return false;
          if (!q) return true;
          return (
            (p.title && p.title.toLowerCase().indexOf(q) !== -1) ||
            (p.title_mr && p.title_mr.toLowerCase().indexOf(q) !== -1) ||
            (p.location_name && p.location_name.toLowerCase().indexOf(q) !== -1) ||
            (p.city && p.city.toLowerCase().indexOf(q) !== -1) ||
            (p.typology && p.typology.toLowerCase().indexOf(q) !== -1)
          );
        });

        list = list.slice();
        if (vm.sortBy === 'priceAsc') {
          list.sort(function (a, b) { return Number(a.price_cr) - Number(b.price_cr); });
        } else if (vm.sortBy === 'priceDesc') {
          list.sort(function (a, b) { return Number(b.price_cr) - Number(a.price_cr); });
        } else if (vm.sortBy === 'areaDesc') {
          list.sort(function (a, b) { return Number(b.acres) - Number(a.acres); });
        } else {
          list.sort(function (a, b) { return (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0); });
        }
        memoKey = nextKey;
        memoList = list;
        return memoList;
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
