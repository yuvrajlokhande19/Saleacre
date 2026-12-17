(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('AdminCtrl', ['$scope', 'SupabaseService', 'PropertyService', function ($scope, SupabaseService, PropertyService) {
      var vm = this;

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
