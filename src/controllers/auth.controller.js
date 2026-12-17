(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('AuthCtrl', ['$scope', 'SupabaseService', 'ValidationService', 'I18nService', function ($scope, SupabaseService, ValidationService, I18nService) {
      var vm = this;

      vm.mode = 'login'; // 'login' | 'register'
      vm.form = {
        email: '',
        password: '',
        fullName: '',
        requestedRole: 'citizen',
        brokerLicense: ''
      };
      vm.errors = {};
      vm.serverError = null;
      vm.infoMessage = null;
      vm.submitting = false;

      function getMainCtrl() {
        return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
      }

      vm.setMode = function (mode) {
        vm.mode = mode;
        vm.errors = {};
        vm.serverError = null;
        vm.infoMessage = null;
      };

      vm.submit = function () {
        var main = getMainCtrl();
        vm.errors = {};
        vm.serverError = null;
        vm.infoMessage = null;

        var isRegister = vm.mode === 'register';
        var check = ValidationService.validateAuth(vm.form, isRegister);
        if (!check.valid) {
          vm.errors = check.errors;
          return;
        }

        vm.submitting = true;
        if (!isRegister) {
          SupabaseService.signIn(vm.form.email.trim().toLowerCase(), vm.form.password)
            .then(function (data) {
              vm.submitting = false;
              if (main) {
                return main.loadUserContext(data.session).then(function () {
                  main.loadProperties(true);
                  var roleLabel = main.profile ? main.profile.role.toUpperCase() : 'USER';
                  main.notify('Signed in as ' + roleLabel + '.', 'success');
                  if (main.profile && main.profile.role === 'admin') {
                    main.switchView('admin');
                  } else {
                    main.switchView('explore');
                  }
                });
              }
            })
            .catch(function (err) {
              vm.submitting = false;
              vm.serverError = err && err.message ? err.message : 'Invalid email or password.';
            });
        } else {
          var payload = angular.extend({}, vm.form, {
            email: vm.form.email.trim().toLowerCase(),
            preferredLang: I18nService.getLang()
          });
          SupabaseService.signUp(payload)
            .then(function (data) {
              vm.submitting = false;
              if (data.session && main) {
                return main.loadUserContext(data.session).then(function () {
                  main.notify('Account created and signed in.', 'success');
                  main.switchView('explore');
                });
              }
              vm.infoMessage = 'Account created! Please check your email inbox to confirm your address before signing in.';
              vm.mode = 'login';
            })
            .catch(function (err) {
              vm.submitting = false;
              vm.serverError = err && err.message ? err.message : 'Registration failed.';
            });
        }
      };
    }]);
})();
