(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('AdminCtrl', ['$scope', '$window', '$timeout', 'SupabaseService', 'PropertyService', function ($scope, $window, $timeout, SupabaseService, PropertyService) {
      var vm = this;
      var charts = {};

      vm.activeTab = 'overview'; // 'overview' | 'properties' | 'brokers' | 'offers'
      vm.users = [];
      vm.loadingUsers = false;
      vm.usersError = null;
      vm.busyId = null;

      vm.newBroker = {
        full_name: '',
        agency_name: '',
        rera_license: '',
        city: 'Mumbai',
        commission_rate_pct: 1.75,
        avg_rate_sqft: 22000,
        total_volume_cr: 25.0,
        properties_managed: 4,
        closed_deals: 6,
        specialtiesText: 'Luxury Villas, RERA Audit, Escrow Support',
        bio: ''
      };
      vm.brokerSaving = false;

      function getMainCtrl() {
        return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
      }

      vm.setTab = function (tab) {
        vm.activeTab = tab;
        if (tab === 'overview') {
          $timeout(function () { vm.renderAnalyticsCharts(); }, 80);
        }
      };

      vm.renderAnalyticsCharts = function () {
        var Chart = $window.Chart;
        var doc = $window.document;
        if (!Chart || !doc) return;
        var main = getMainCtrl();
        var props = (main && main.properties) || [];
        var brokers = (main && main.brokers) || [];
        var isDark = !!(main && main.resolvedDark);
        var textColor = isDark ? '#DCE8F0' : '#0F3957';
        var gridColor = isDark ? 'rgba(167,208,222,0.12)' : 'rgba(15,57,87,0.08)';

        function destroyChart(key) {
          if (charts[key] && typeof charts[key].destroy === 'function') {
            charts[key].destroy();
            charts[key] = null;
          }
        }

        // 1. Portfolio Value by Typology (Doughnut)
        var typeEl = doc.getElementById('chart-typology');
        if (typeEl) {
          destroyChart('typology');
          var typeTotals = { villa: 0, tower: 0, estate: 0, commercial: 0 };
          props.forEach(function (p) {
            var k = p.typology || 'villa';
            typeTotals[k] = (typeTotals[k] || 0) + (Number(p.price_cr) || 0);
          });
          charts.typology = new Chart(typeEl.getContext('2d'), {
            type: 'doughnut',
            data: {
              labels: ['Villas', 'Penthouses', 'Acreage', 'Commercial'],
              datasets: [{
                data: [typeTotals.villa, typeTotals.tower, typeTotals.estate, typeTotals.commercial],
                backgroundColor: ['#0F3957', '#C84B28', '#5BA1B8', '#C7B494'],
                borderWidth: 2,
                borderColor: isDark ? '#112436' : '#FFFFFF',
                hoverOffset: 8
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '64%',
              plugins: {
                legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, padding: 12, font: { family: 'Plus Jakarta Sans', size: 11 } } }
              }
            }
          });
        }

        // 2. Broker Deal Volume (Bar)
        var brokerEl = doc.getElementById('chart-brokers');
        if (brokerEl && brokers.length > 0) {
          destroyChart('brokers');
          charts.brokers = new Chart(brokerEl.getContext('2d'), {
            type: 'bar',
            data: {
              labels: brokers.map(function (b) { return (b.full_name || '').split(' ')[0]; }),
              datasets: [{
                label: 'Deal Volume (₹ Cr)',
                data: brokers.map(function (b) { return Number(b.total_volume_cr) || 0; }),
                backgroundColor: ['#0F3957', '#C84B28', '#5BA1B8', '#C7B494'],
                borderRadius: 12,
                borderSkipped: false
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: textColor }, grid: { display: false } },
                y: { ticks: { color: textColor }, grid: { color: gridColor } }
              }
            }
          });
        }

        // 3. City Rate / Sq.Ft Benchmark (Horizontal Bar)
        var cityEl = doc.getElementById('chart-city-rates');
        if (cityEl && props.length > 0) {
          destroyChart('cityRates');
          var cityMap = {};
          props.forEach(function (p) {
            var c = p.city || 'Other';
            var rate = vm.ratePerSqft(p);
            if (!cityMap[c]) cityMap[c] = { sum: 0, count: 0 };
            cityMap[c].sum += rate;
            cityMap[c].count += 1;
          });
          var cities = Object.keys(cityMap);
          var avgRates = cities.map(function (c) { return Math.round(cityMap[c].sum / cityMap[c].count); });
          charts.cityRates = new Chart(cityEl.getContext('2d'), {
            type: 'bar',
            data: {
              labels: cities,
              datasets: [{
                label: 'Avg Rate (₹/sq.ft)',
                data: avgRates,
                backgroundColor: 'rgba(15, 57, 87, 0.82)',
                hoverBackgroundColor: '#C84B28',
                borderRadius: 10,
                borderSkipped: false
              }]
            },
            options: {
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: textColor }, grid: { color: gridColor } },
                y: { ticks: { color: textColor }, grid: { display: false } }
              }
            }
          });
        }
      };

      vm.loadAdminData = function () {
        var main = getMainCtrl();
        if (!main || !main.profile || main.profile.role !== 'admin') return;
        vm.loadingUsers = true;
        vm.usersError = null;
        Promise.all([
          SupabaseService.listProfilesAdmin(),
          main.loadBrokers(),
          main.loadProperties(true)
        ])
          .then(function (results) {
            vm.users = results[0] || [];
            vm.loadingUsers = false;
            vm.metrics();
            $timeout(function () { vm.renderAnalyticsCharts(); }, 120);
            $scope.$applyAsync();
          })
          .catch(function (err) {
            vm.loadingUsers = false;
            vm.usersError = err && err.message ? err.message : 'Could not load user directory.';
            $scope.$applyAsync();
          });
      };

      vm.summary = {
        totalProperties: 0,
        pendingCount: 0,
        totalPropCr: 0,
        totalBrokerVolumeCr: 0,
        avgCommissionPct: 0,
        avgRateSqft: 0,
        verifiedBrokersCount: 0,
        offersCount: 0,
        offerSumCr: 0
      };

      vm.metrics = function () {
        var main = getMainCtrl();
        var props = (main && main.properties) || [];
        var brokers = (main && main.brokers) || [];
        var inquiries = (main && main.inquiries) || [];

        var totalPropCr = props.reduce(function (s, p) { return s + (Number(p.price_cr) || 0); }, 0);
        var pendingCount = props.filter(function (p) { return p.status === 'pending'; }).length;
        var totalBrokerVolumeCr = brokers.reduce(function (s, b) { return s + (Number(b.total_volume_cr) || 0); }, 0);
        var avgComm = brokers.length
          ? brokers.reduce(function (s, b) { return s + (Number(b.commission_rate_pct) || 0); }, 0) / brokers.length
          : 0;
        var avgRateSqft = brokers.length
          ? brokers.reduce(function (s, b) { return s + (Number(b.avg_rate_sqft) || 0); }, 0) / brokers.length
          : 0;
        var offerSumCr = inquiries.reduce(function (s, q) { return s + (Number(q.offer_cr) || 0); }, 0);

        vm.summary.totalProperties = props.length;
        vm.summary.pendingCount = pendingCount;
        vm.summary.totalPropCr = totalPropCr;
        vm.summary.totalBrokerVolumeCr = totalBrokerVolumeCr;
        vm.summary.avgCommissionPct = avgComm;
        vm.summary.avgRateSqft = Math.round(avgRateSqft);
        vm.summary.verifiedBrokersCount = brokers.filter(function (b) { return b.verified; }).length;
        vm.summary.offersCount = inquiries.length;
        vm.summary.offerSumCr = offerSumCr;
        return vm.summary;
      };

      vm.ratePerSqft = function (prop) {
        if (!prop || !prop.sqft) return 0;
        return Math.round(((Number(prop.price_cr) || 0) * 10000000) / Number(prop.sqft));
      };

      vm.setListingStatus = function (prop, status) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.moderateProperty(prop.id, { status: status })
          .then(function (updated) {
            vm.busyId = null;
            prop.status = updated.status;
            if (main) main.notify('Listing marked as ' + updated.status + '.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Update failed.', 'error');
          });
      };

      vm.savePropertyRates = function (prop) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.moderateProperty(prop.id, {
          price_cr: Number(prop.price_cr),
          acres: Number(prop.acres),
          sqft: Math.round(Number(prop.sqft))
        })
          .then(function (updated) {
            vm.busyId = null;
            prop.price_cr = updated.price_cr;
            prop.acres = updated.acres;
            prop.sqft = updated.sqft;
            if (main) main.notify('Property price & dimensions updated.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Price update failed.', 'error');
          });
      };

      vm.removeProperty = function (prop) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.deleteProperty(prop.id)
          .then(function () {
            vm.busyId = null;
            if (main) {
              main.properties = main.properties.filter(function (p) { return p.id !== prop.id; });
              main.notify('Property deleted from registry.', 'info');
            }
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Delete failed.', 'error');
          });
      };

      vm.toggleFeatured = function (prop) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.moderateProperty(prop.id, { is_featured: !prop.is_featured })
          .then(function (updated) {
            vm.busyId = null;
            prop.is_featured = updated.is_featured;
            if (main) main.notify('Featured flag updated.', 'info');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Update failed.', 'error');
          });
      };

      vm.saveBrokerRates = function (broker) {
        var main = getMainCtrl();
        vm.busyId = broker.id;
        SupabaseService.upsertBrokerShowcase({
          id: broker.id,
          commission_rate_pct: Number(broker.commission_rate_pct),
          avg_rate_sqft: Math.round(Number(broker.avg_rate_sqft)),
          total_volume_cr: Number(broker.total_volume_cr),
          verified: !!broker.verified
        })
          .then(function (updated) {
            vm.busyId = null;
            angular.extend(broker, updated);
            if (main) main.notify('Broker rates & financials saved.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Broker update failed.', 'error');
          });
      };

      vm.createBrokerProfile = function () {
        var main = getMainCtrl();
        if (!vm.newBroker.full_name || !vm.newBroker.agency_name || !vm.newBroker.rera_license) {
          if (main) main.notify('Enter broker name, agency, and RERA ID.', 'error');
          return;
        }
        vm.brokerSaving = true;
        var specs = String(vm.newBroker.specialtiesText || '')
          .split(',')
          .map(function (s) { return s.trim(); })
          .filter(Boolean);

        SupabaseService.upsertBrokerShowcase({
          full_name: vm.newBroker.full_name.trim(),
          agency_name: vm.newBroker.agency_name.trim(),
          rera_license: vm.newBroker.rera_license.trim(),
          city: vm.newBroker.city.trim(),
          commission_rate_pct: Number(vm.newBroker.commission_rate_pct),
          avg_rate_sqft: Math.round(Number(vm.newBroker.avg_rate_sqft)),
          total_volume_cr: Number(vm.newBroker.total_volume_cr),
          properties_managed: Math.round(Number(vm.newBroker.properties_managed)),
          closed_deals: Math.round(Number(vm.newBroker.closed_deals)),
          specialties: specs,
          bio: vm.newBroker.bio.trim(),
          verified: true,
          is_demo: false
        })
          .then(function (created) {
            vm.brokerSaving = false;
            if (main) {
              main.brokers.unshift(created);
              main.notify('Partner broker added to registry.', 'success');
            }
            vm.newBroker.full_name = '';
            vm.newBroker.agency_name = '';
            vm.newBroker.rera_license = '';
            vm.newBroker.bio = '';
          })
          .catch(function (err) {
            vm.brokerSaving = false;
            if (main) main.notify(err && err.message ? err.message : 'Failed to create broker.', 'error');
          });
      };

      vm.deleteBroker = function (broker) {
        var main = getMainCtrl();
        vm.busyId = broker.id;
        SupabaseService.deleteBrokerShowcase(broker.id)
          .then(function () {
            vm.busyId = null;
            if (main) {
              main.brokers = main.brokers.filter(function (b) { return b.id !== broker.id; });
              main.notify('Broker profile removed.', 'info');
            }
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Delete failed.', 'error');
          });
      };

      vm.setInquiryStatus = function (inq, status) {
        var main = getMainCtrl();
        vm.busyId = inq.id;
        SupabaseService.updateInquiryStatus(inq.id, status)
          .then(function (updated) {
            vm.busyId = null;
            inq.status = updated.status;
            if (main) main.notify('Offer/inquiry updated to ' + updated.status + '.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Inquiry update failed.', 'error');
          });
      };

      vm.verifyBroker = function (user) {
        var main = getMainCtrl();
        vm.busyId = user.id;
        SupabaseService.adminUpdateProfile(user.id, { broker_verified: !user.broker_verified })
          .then(function (updated) {
            vm.busyId = null;
            user.broker_verified = updated.broker_verified;
            if (main) main.notify('Broker verification updated.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Could not update broker status.', 'error');
          });
      };

      vm.changeUserRole = function (user, newRole) {
        var main = getMainCtrl();
        vm.busyId = user.id;
        SupabaseService.adminUpdateProfile(user.id, { role: newRole })
          .then(function (updated) {
            vm.busyId = null;
            user.role = updated.role;
            if (main) main.notify('User role updated to ' + updated.role + '.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Role update failed.', 'error');
          });
      };

      $scope.$on('saleacre:viewChanged', function (_e, viewName) {
        if (viewName === 'admin') {
          vm.loadAdminData();
        }
      });
    }]);
})();
