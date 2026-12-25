(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('SellCtrl', [
      '$scope', '$timeout', '$window', 'AppConfig', 'MapService', 'PropertyService', 'ValidationService',
      function ($scope, $timeout, $window, AppConfig, MapService, PropertyService, ValidationService) {
        var vm = this;

        vm.form = {
          title: '',
          titleMr: '',
          typology: 'commercial',
          priceCr: 0.32,
          acres: 0.04,
          sqft: 1800,
          beds: 0,
          baths: 0,
          locationName: 'Sawangi Meghe, Wardha',
          city: 'Wardha',
          lat: 20.7204,
          lng: 78.5736,
          facadePigment: '#B23C27',
          description: '',
          primaryImageUrl: 'assets/properties/estate_wardha.webp'
        };

        // Lister colored layout boundary square builder
        vm.layout = {
          enabled: true,
          name: '',
          widthFt: 60,
          lengthFt: 80,
          color: '#B23C27'
        };
        vm.layoutColors = [
          { hex: '#B23C27', name: 'Brick Red' },
          { hex: '#8A4A32', name: 'Plot Clay' },
          { hex: '#56634C', name: 'Farm Green' },
          { hex: '#0F3957', name: 'Blue' }
        ];
        vm.updateLayoutPreview = function () {
          var w = Math.max(15, Number(vm.layout.widthFt) || 60);
          var l = Math.max(15, Number(vm.layout.lengthFt) || 80);
          vm.form.sqft = Math.round(w * l);
          vm.form.acres = Number((vm.form.sqft / 43560).toFixed(2));
          vm.form.facadePigment = vm.layout.color;
          MapService.setPickerLayoutSquare(vm.form.lat, vm.form.lng, w, l, vm.layout.color, vm.layout.enabled);
        };

        vm.pigments = [
          { hex: '#B64F27', name: 'Burnt Sienna' },
          { hex: '#1C2E28', name: 'Deep Slate' },
          { hex: '#D9C49B', name: 'Ivory Buff' },
          { hex: '#0F3957', name: 'Vandar Blue' },
          { hex: '#B5CFC0', name: 'Glaucous' }
        ];

        vm.samplePhotos = [
          { label: 'Coastal Villa', url: 'assets/properties/villa_alibaug.webp' },
          { label: 'Skyline Penthouse', url: 'assets/properties/penthouse_worli.webp' },
          { label: 'Courtyard Estate', url: 'assets/properties/estate_wardha.webp' },
          { label: 'Concrete Residence', url: 'assets/properties/villa_pune.webp' },
          { label: 'Hillside Retreat', url: 'assets/properties/retreat_lonavala.webp' },
          { label: 'Commercial Campus', url: 'assets/properties/commercial_nashik.webp' }
        ];

        vm.selectedFiles = [];
        vm.selectedFile = null;
        vm.selectedFileName = '';
        vm.previewDataUrls = [];
        vm.previewDataUrl = null;
        vm.uploadStatus = '';
        vm.errors = {};
        vm.submitting = false;

        vm.pinSearchQuery = '';
        vm.pinSearchResults = [];
        vm.searchingPin = false;
        vm.reversingPin = false;

        function getMainCtrl() {
          return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
        }

        vm.initPickerMap = function () {
          var main = getMainCtrl();
          var style = main ? (AppConfig.WADA_PALETTES[main.activePalette] || {}).tileStyle : 'voyager';
          MapService.initPickerMap('sell-picker-map', style, vm.form.lat, vm.form.lng, function (lat, lng) {
            $scope.$applyAsync(function () {
              vm.form.lat = Number(lat.toFixed(6));
              vm.form.lng = Number(lng.toFixed(6));
              vm.updateLayoutPreview();
              vm.reversingPin = true;
              MapService.reverseGeocode(vm.form.lat, vm.form.lng)
                .then(function (info) {
                  vm.reversingPin = false;
                  if (info && info.display_name) {
                    vm.form.locationName = info.display_name;
                    if (info.city) vm.form.city = info.city;
                  }
                })
                .catch(function () {
                  vm.reversingPin = false;
                });
            });
          });
          MapService.invalidatePickerMap();
          $timeout(function () { vm.updateLayoutPreview(); }, 250);
        };

        vm.searchLocationForPin = function () {
          var q = (vm.pinSearchQuery || '').trim();
          if (q.length < 2) return;
          vm.searchingPin = true;
          MapService.searchLocations(q)
            .then(function (results) {
              vm.searchingPin = false;
              vm.pinSearchResults = results;
            })
            .catch(function () {
              vm.searchingPin = false;
            });
        };

        vm.onPinSearchKeydown = function ($event) {
          if ($event && ($event.key === 'Enter' || $event.keyCode === 13)) {
            $event.preventDefault();
            vm.searchLocationForPin();
          }
        };

        vm.applyPinPlace = function (place) {
          vm.pinSearchResults = [];
          vm.form.lat = Number(Number(place.lat).toFixed(6));
          vm.form.lng = Number(Number(place.lng).toFixed(6));
          vm.form.locationName = place.display_name;
          if (place.city) vm.form.city = place.city;
          MapService.setPickerCoords(vm.form.lat, vm.form.lng, 12);
        };

        vm.onImageSelected = function (files) {
          if (!files || !files.length) return;
          delete vm.errors.image;
          for (var i = 0; i < files.length; i++) {
            var file = files[i];
            if (vm.selectedFiles.length >= 6) break;
            if (file.type && ['image/webp', 'image/jpeg', 'image/png'].indexOf(file.type) === -1) {
              vm.errors.image = 'Please choose WebP, JPEG, or PNG photos only.';
              continue;
            }
            vm.selectedFiles.push(file);
            (function (f) {
              var reader = new $window.FileReader();
              reader.onload = function (e) {
                $scope.$applyAsync(function () {
                  vm.previewDataUrls.push(e.target.result);
                  vm.previewDataUrl = vm.previewDataUrls[0];
                });
              };
              reader.readAsDataURL(f);
            })(file);
          }
          vm.selectedFile = vm.selectedFiles[0] || null;
          vm.selectedFileName = vm.selectedFiles.length + ' photo(s) selected';
          vm.uploadStatus = vm.selectedFiles.length > 0 ? 'Ready to compress & upload' : '';
          $scope.$applyAsync();
        };

        vm.removePhotoAt = function (idx) {
          vm.selectedFiles.splice(idx, 1);
          vm.previewDataUrls.splice(idx, 1);
          vm.selectedFile = vm.selectedFiles[0] || null;
          vm.previewDataUrl = vm.previewDataUrls[0] || null;
          vm.selectedFileName = vm.selectedFiles.length > 0 ? (vm.selectedFiles.length + ' photo(s) selected') : '';
        };

        vm.clearPhoto = function () {
          vm.selectedFiles = [];
          vm.selectedFile = null;
          vm.selectedFileName = '';
          vm.previewDataUrls = [];
          vm.previewDataUrl = null;
          vm.uploadStatus = '';
          delete vm.errors.image;
        };

        vm.submitListing = function () {
          var main = getMainCtrl();
          if (!main || !main.session || !main.session.user) {
            if (main) {
              main.notify('Please sign in first to publish a listing.', 'info');
              main.switchView('auth');
            }
            return;
          }
          vm.errors = {};
          var check = ValidationService.validateProperty(vm.form);
          if (!check.valid) {
            vm.errors = check.errors;
            main.notify('Please fix the highlighted fields above.', 'error');
            return;
          }

          vm.submitting = true;
          vm.uploadStatus = vm.selectedFiles.length > 0 ? ('Uploading ' + vm.selectedFiles.length + ' photo(s)...') : 'Publishing listing...';
          PropertyService.createProperty(vm.form, main.session.user.id, vm.selectedFiles.length > 0 ? vm.selectedFiles : vm.selectedFile)
            .then(function (created) {
              vm.submitting = false;
              vm.uploadStatus = '';
              vm.clearPhoto();
              // Save custom colored layout square so it renders live on Main Map immediately!
              if (vm.layout.enabled && created && created.id) {
                try {
                  var rawL = $window.localStorage.getItem('saleacre_layouts_map');
                  var mapL = rawL ? JSON.parse(rawL) : {};
                  mapL[created.id] = {
                    name: vm.layout.name || created.title,
                    widthFt: Number(vm.layout.widthFt) || 60,
                    lengthFt: Number(vm.layout.lengthFt) || 80,
                    color: vm.layout.color || '#B23C27'
                  };
                  $window.localStorage.setItem('saleacre_layouts_map', JSON.stringify(mapL));
                } catch (e) {}
                created.layout_bounds = {
                  name: vm.layout.name || created.title,
                  widthFt: Number(vm.layout.widthFt) || 60,
                  lengthFt: Number(vm.layout.lengthFt) || 80,
                  color: vm.layout.color || '#B23C27'
                };
              }
              vm.form.title = '';
              vm.form.titleMr = '';
              vm.form.description = '';
              main.properties.unshift(created);
              if (typeof main.recomputePropertyCaches === 'function') {
                main.recomputePropertyCaches();
              }
              var msg = created.status === 'approved'
                ? 'Listing published live to Explore & Map!'
                : 'Listing submitted! Pending administrator approval.';
              main.notify(msg, 'success');
              main.switchView('explore');
            })
            .catch(function (err) {
              vm.submitting = false;
              vm.uploadStatus = '';
              vm.errors = err && err.validationErrors ? err.validationErrors : {};
              main.notify(err && err.message ? err.message : 'Unable to save property.', 'error');
            });
        };

        $scope.$on('saleacre:viewChanged', function (_e, viewName) {
          if (viewName === 'sell') {
            $timeout(function () { vm.initPickerMap(); }, 100);
          }
        });
      }
    ]);
})();
