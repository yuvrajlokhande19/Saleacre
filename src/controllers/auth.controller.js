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
      vm.needsEmailConfirmation = false;
      vm.infoMessage = null;
      vm.submitting = false;

      function getMainCtrl() {
        return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
      }

      vm.setMode = function (mode) {
        vm.mode = mode;
        vm.errors = {};
        vm.serverError = null;
        vm.needsEmailConfirmation = false;
        vm.infoMessage = null;
      };

      vm.resendEmail = function () {
        var email = (vm.form.email || '').trim().toLowerCase();
        if (!email) return;
        vm.submitting = true;
        SupabaseService.resendConfirmation(email)
          .then(function () {
            vm.submitting = false;
            vm.needsEmailConfirmation = false;
            vm.serverError = null;
            vm.infoMessage = 'Confirmation link sent to ' + email + '. Please check your inbox or spam folder.';
          })
          .catch(function (err) {
            vm.submitting = false;
            vm.serverError = err && err.message ? err.message : 'Unable to resend confirmation email.';
          });
      };

      vm.submit = function () {
        var main = getMainCtrl();
        vm.errors = {};
        vm.serverError = null;
        vm.needsEmailConfirmation = false;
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
              if (!main) {
                vm.submitting = false;
                return;
              }
              return main.loadUserContext(data.session).then(function (prof) {
                vm.submitting = false;
                main.loadProperties(true);
                var roleLabel = prof && prof.role ? prof.role.toUpperCase() : 'USER';
                main.notify('Signed in as ' + roleLabel + '.', 'success');
                if (prof && prof.role === 'admin') {
                  if (main.isAdminPortal) {
                    main.switchView('admin');
                  } else if (window.location) {
                    window.location.href = './admin/';
                  }
                } else {
                  main.switchView('explore');
                }
              });
            })
            .catch(function (err) {
              vm.submitting = false;
              var msg = err && err.message ? err.message : 'Invalid email or password.';
              vm.serverError = msg;
              if (msg.toLowerCase().indexOf('not confirmed') !== -1) {
                vm.needsEmailConfirmation = true;
              }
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
                return main.loadUserContext(data.session).then(function (prof) {
                  main.notify('Account created and signed in.', 'success');
                  if (prof && prof.role === 'admin') {
                    main.switchView('admin');
                  } else {
                    main.switchView('explore');
                  }
                });
              }
              vm.infoMessage = 'Account created! Please confirm your email address via the link sent to your inbox before signing in.';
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
