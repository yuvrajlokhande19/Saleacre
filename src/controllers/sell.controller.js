(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('SellCtrl', [
      '$scope', '$timeout', '$window', 'AppConfig', 'MapService', 'PropertyService', 'ValidationService', 'Layout3DService',
      function ($scope, $timeout, $window, AppConfig, MapService, PropertyService, ValidationService, Layout3DService) {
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

        // Category choice separates normal Plot/Home/Flat/Farm from full NA Layout studio
        vm.categoryChoice = 'commercial'; // 'commercial' | 'villa' | 'tower' | 'estate' | 'layout'
        vm.onCategoryChoiceChange = function () {
          if (vm.categoryChoice === 'layout') {
            vm.form.typology = 'commercial';
            vm.form.isLayout = true;
            vm.layout.enabled = true;
            $timeout(function () {
              MapService.invalidatePickerMap();
              MapService.setPickerBasemap(vm.pickerBasemap);
              vm.syncLayoutOnMap(true);
            }, 180);
          } else {
            vm.form.typology = vm.categoryChoice;
            vm.form.isLayout = false;
            vm.drawMode = 'pin';
            vm.showSell3DPreview = false;
            Layout3DService.destroy();
            $timeout(function () {
              MapService.invalidatePickerMap();
              vm.updateLayoutPreview();
            }, 180);
          }
        };

        // Lister NA Layout Studio state (dot-based polygon drawing + custom categories/colors)
        vm.drawMode = 'pin'; // 'pin' | 'draw_outer' | 'draw_zone'
        vm.pickerBasemap = 'satellite'; // satellite makes tracing land boundaries effortless!
        vm.showSell3DPreview = false;

        vm.layout = {
          enabled: true,
          name: '',
          widthFt: 180,
          lengthFt: 240,
          color: '#B23C27',
          outerColor: '#1D1916',
          totalPlots: 24,
          availablePlots: 24,
          roadWidthFt: 30,
          reraNo: '',
          rateSqft: 1650,
          outerPoints: [],
          zones: []
        };

        vm.layoutAmenitiesList = [
          'Cement Roads', 'Park / Garden', 'Underground Drainage',
          'Water Tank / Pipeline', 'Electricity & Street Lights',
          'Compound Wall & Gate', 'Clubhouse / Hall', 'Temple'
        ];
        vm.selectedAmenities = {
          'Cement Roads': true,
          'Park / Garden': true,
          'Water Tank / Pipeline': true
        };

        vm.zoneCategories = [
          { id: 'plot', label: 'Plot Block', color: '#B23C27' },
          { id: 'road', label: 'Road', color: '#3F4448' },
          { id: 'park', label: 'Park / Garden', color: '#4E7A45' },
          { id: 'clubhouse', label: 'Clubhouse', color: '#0F3957' },
          { id: 'water_tank', label: 'Water Tank', color: '#2B6CB0' },
          { id: 'commercial', label: 'Commercial', color: '#8A4A32' },
          { id: 'temple', label: 'Temple', color: '#D97706' },
          { id: 'gate', label: 'Entry Gate', color: '#1D1916' },
          { id: 'custom', label: 'Custom Category', color: '#6B21A8' }
        ];

        vm.activeZone = {
          category: 'park',
          customLabel: '',
          name: 'Central Park',
          color: '#4E7A45',
          points: []
        };

        vm.layoutColors = [
          { hex: '#B23C27', name: 'Brick Red' },
          { hex: '#4E7A45', name: 'Park Green' },
          { hex: '#3F4448', name: 'Road Slate' },
          { hex: '#0F3957', name: 'Blue' },
          { hex: '#D97706', name: 'Amber' },
          { hex: '#8A4A32', name: 'Clay' },
          { hex: '#6B21A8', name: 'Purple' },
          { hex: '#1D1916', name: 'Ink' }
        ];

        vm.onZoneCategoryChange = function () {
          var found = vm.zoneCategories.find(function (c) { return c.id === vm.activeZone.category; });
          if (found) {
            vm.activeZone.color = found.color;
            if (found.id !== 'custom') vm.activeZone.name = found.label;
          }
        };

        vm.setPickerBasemap = function (style) {
          vm.pickerBasemap = style;
          MapService.setPickerBasemap(style);
        };

        vm.setDrawMode = function (mode) {
          vm.drawMode = mode;
          vm.syncLayoutOnMap(false);
        };

        vm.syncLayoutOnMap = function (fit) {
          var activePts = vm.drawMode === 'draw_outer'
            ? vm.layout.outerPoints
            : (vm.drawMode === 'draw_zone' ? vm.activeZone.points : []);
          var activeCol = vm.drawMode === 'draw_outer' ? vm.layout.outerColor : vm.activeZone.color;
          MapService.renderPickerLayout(vm.layout.outerPoints, vm.layout.outerColor, vm.layout.zones, activePts, activeCol, !!fit);
        };

        vm.undoLastDot = function () {
          if (vm.drawMode === 'draw_outer' && vm.layout.outerPoints.length > 0) {
            vm.layout.outerPoints.pop();
          } else if (vm.drawMode === 'draw_zone' && vm.activeZone.points.length > 0) {
            vm.activeZone.points.pop();
          }
          vm.syncLayoutOnMap(false);
        };

        vm.clearActiveDots = function () {
          if (vm.drawMode === 'draw_outer') vm.layout.outerPoints = [];
          else if (vm.drawMode === 'draw_zone') vm.activeZone.points = [];
          vm.syncLayoutOnMap(false);
        };

        vm.generateSquareOuter = function () {
          var lat = Number(vm.form.lat) || 20.7204;
          var lng = Number(vm.form.lng) || 78.5736;
          var w = Math.max(30, Number(vm.layout.widthFt) || 180);
          var l = Math.max(30, Number(vm.layout.lengthFt) || 240);
          var dLat = ((l * 0.3048) / 2) / 111320;
          var dLng = ((w * 0.3048) / 2) / (111320 * Math.max(0.2, Math.cos(lat * Math.PI / 180)));
          vm.layout.outerPoints = [
            [Number((lat - dLat).toFixed(6)), Number((lng - dLng).toFixed(6))],
            [Number((lat - dLat).toFixed(6)), Number((lng + dLng).toFixed(6))],
            [Number((lat + dLat).toFixed(6)), Number((lng + dLng).toFixed(6))],
            [Number((lat + dLat).toFixed(6)), Number((lng - dLng).toFixed(6))]
          ];
          vm.form.sqft = Math.round(w * l);
          vm.form.acres = Number((vm.form.sqft / 43560).toFixed(2));
          vm.syncLayoutOnMap(true);
        };

        vm.saveActiveZone = function () {
          if (vm.activeZone.points.length < 3) {
            var main = getMainCtrl();
            if (main) main.notify('Click at least 3 corner dots on the map to create a zone.', 'info');
            return;
          }
          var catObj = vm.zoneCategories.find(function (c) { return c.id === vm.activeZone.category; });
          var label = vm.activeZone.category === 'custom'
            ? (ValidationService.sanitizeText(vm.activeZone.customLabel, 40) || 'Custom Zone')
            : (catObj ? catObj.label : 'Zone');
          vm.layout.zones.push({
            id: 'z-' + Date.now() + '-' + Math.floor(Math.random() * 999),
            name: ValidationService.sanitizeText(vm.activeZone.name, 60) || label,
            category: vm.activeZone.category,
            categoryLabel: label,
            color: vm.activeZone.color || '#B23C27',
            points: vm.activeZone.points.slice()
          });
          vm.activeZone.points = [];
          vm.syncLayoutOnMap(false);
        };

        vm.removeZone = function (idx) {
          vm.layout.zones.splice(idx, 1);
          vm.syncLayoutOnMap(false);
        };

        vm.buildLayoutPayload = function () {
          var amenities = Object.keys(vm.selectedAmenities).filter(function (k) { return vm.selectedAmenities[k]; });
          return {
            totalPlots: Math.max(1, Math.round(Number(vm.layout.totalPlots) || 1)),
            availablePlots: Math.max(0, Math.round(Number(vm.layout.availablePlots) || 0)),
            roadWidthFt: Math.max(10, Math.round(Number(vm.layout.roadWidthFt) || 30)),
            reraNo: ValidationService.sanitizeText(vm.layout.reraNo, 50),
            rateSqft: Math.max(0, Math.round(Number(vm.layout.rateSqft) || 0)),
            outerColor: vm.layout.outerColor || '#1D1916',
            amenities: amenities,
            outerPoints: vm.layout.outerPoints.slice(),
            zones: vm.layout.zones.slice()
          };
        };

        vm.toggleSell3DPreview = function () {
          vm.showSell3DPreview = !vm.showSell3DPreview;
          if (vm.showSell3DPreview) {
            $timeout(function () {
              Layout3DService.mount('sell-layout-3d-mount', vm.buildLayoutPayload(), vm.form);
            }, 120);
          } else {
            Layout3DService.destroy();
          }
        };

        vm.updateLayoutPreview = function () {
          var w = Math.max(15, Number(vm.layout.widthFt) || 60);
          var l = Math.max(15, Number(vm.layout.lengthFt) || 80);
          vm.form.sqft = Math.round(w * l);
          vm.form.acres = Number((vm.form.sqft / 43560).toFixed(2));
          vm.form.facadePigment = vm.layout.color;
          if (vm.categoryChoice === 'layout') {
            vm.syncLayoutOnMap(false);
          } else {
            MapService.setPickerLayoutSquare(vm.form.lat, vm.form.lng, w, l, vm.layout.color, vm.layout.enabled);
          }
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
          MapService.setPickerClickHandler(function (lat, lng) {
            if (vm.categoryChoice !== 'layout') return false;
            var pt = [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
            if (vm.drawMode === 'draw_outer') {
              $scope.$applyAsync(function () {
                vm.layout.outerPoints.push(pt);
                vm.syncLayoutOnMap(false);
              });
              return true;
            }
            if (vm.drawMode === 'draw_zone') {
              $scope.$applyAsync(function () {
                vm.activeZone.points.push(pt);
                vm.syncLayoutOnMap(false);
              });
              return true;
            }
            return false;
          });
          MapService.invalidatePickerMap();
          $timeout(function () {
            if (vm.categoryChoice === 'layout') {
              MapService.setPickerBasemap(vm.pickerBasemap);
              vm.syncLayoutOnMap(false);
            } else {
              vm.updateLayoutPreview();
            }
          }, 250);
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
          var isLayoutSub = vm.categoryChoice === 'layout';
          vm.form.isLayout = isLayoutSub;
          vm.form.layoutData = isLayoutSub ? vm.buildLayoutPayload() : null;
          vm.form.reviewPriority = isLayoutSub ? 'high' : 'normal';
          vm.uploadStatus = vm.selectedFiles.length > 0 ? ('Uploading ' + vm.selectedFiles.length + ' photo(s)...') : 'Publishing listing...';
          PropertyService.createProperty(vm.form, main.session.user.id, vm.selectedFiles.length > 0 ? vm.selectedFiles : vm.selectedFile)
            .then(function (created) {
              vm.submitting = false;
              vm.uploadStatus = '';
              vm.clearPhoto();
              // Reset drawn state on success
              if (isLayoutSub) {
                vm.layout.outerPoints = [];
                vm.layout.zones = [];
                vm.activeZone.points = [];
                vm.showSell3DPreview = false;
                Layout3DService.destroy();
              } else if (vm.layout.enabled && created && created.id) {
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
                : (isLayoutSub ? 'NA Layout submitted with HIGH PRIORITY for admin approval!' : 'Listing submitted! Pending administrator approval.');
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
