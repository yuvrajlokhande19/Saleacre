(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('AdminCtrl', ['$scope', 'SupabaseService', 'PropertyService', function ($scope, SupabaseService, PropertyService) {
      var vm = this;

      vm.users = [];
      vm.loadingUsers = false;
      vm.usersError = null;
      vm.busyId = null;

      function getMainCtrl() {
        return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
      }

      vm.loadAdminData = function () {
        var main = getMainCtrl();
        if (!main || !main.profile || main.profile.role !== 'admin') return;
        vm.loadingUsers = true;
        vm.usersError = null;
        SupabaseService.listProfilesAdmin()
          .then(function (rows) {
            vm.users = rows;
            vm.loadingUsers = false;
          })
          .catch(function (err) {
            vm.loadingUsers = false;
            vm.usersError = err && err.message ? err.message : 'Could not load user directory.';
          });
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
