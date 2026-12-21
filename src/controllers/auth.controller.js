(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('AuthCtrl', ['$scope', 'SupabaseService', 'ValidationService', 'I18nService', function ($scope, SupabaseService, ValidationService, I18nService) {
      var vm = this;

      vm.method = 'email_otp'; // 'email_otp' | 'phone_otp' | 'password'
      vm.mode = 'login';       // 'login' | 'register'
      vm.otpSent = false;
      vm.otpToken = '';
      vm.form = {
        email: '',
        phone: '',
        username: '',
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

      vm.setMethod = function (m) {
        vm.method = m;
        vm.otpSent = false;
        vm.otpToken = '';
        vm.errors = {};
        vm.serverError = null;
        vm.infoMessage = null;
      };

      vm.setMode = function (mode) {
        vm.mode = mode;
        vm.errors = {};
        vm.serverError = null;
        vm.needsEmailConfirmation = false;
        vm.infoMessage = null;
      };

      function handleSignedIn(session, main, label) {
        if (!main) {
          vm.submitting = false;
          return Promise.resolve();
        }
        return main.loadUserContext(session).then(function (prof) {
          vm.submitting = false;
          main.loadProperties(true);
          var roleLabel = prof && prof.role ? prof.role.toUpperCase() : 'USER';
          main.notify(label || ('Signed in as ' + roleLabel + '.'), 'success');
          if (prof && prof.role === 'admin') {
            if (main.isAdminPortal) {
              main.switchView('admin');
            } else if (window.location) {
              window.location.href = './admin/';
            }
          } else if (!main.pendingContactProp) {
            main.switchView('explore');
          }
        });
      }

      vm.sendOtp = function () {
        vm.serverError = null;
        vm.infoMessage = null;
        vm.errors = {};

        if (vm.method === 'email_otp') {
          var email = (vm.form.email || '').trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
            vm.errors.email = 'Enter a valid email address.';
            return;
          }
          vm.submitting = true;
          SupabaseService.sendEmailOtp(email)
            .then(function () {
              vm.submitting = false;
              vm.otpSent = true;
              vm.infoMessage = '6-digit verification code sent to ' + email + '. Check your inbox (or spam).';
            })
            .catch(function (err) {
              vm.submitting = false;
              vm.serverError = err && err.message ? err.message : 'Unable to send Email OTP right now.';
            });
        } else if (vm.method === 'phone_otp') {
          var digits = String(vm.form.phone || '').replace(/\D/g, '');
          if (digits.length < 10) {
            vm.errors.phone = 'Enter a valid 10-digit Indian mobile number.';
            return;
          }
          var fullPhone = digits.length === 10 ? ('+91' + digits) : ('+' + digits);
          vm.submitting = true;
          SupabaseService.sendPhoneOtp(fullPhone)
            .then(function () {
              vm.submitting = false;
              vm.otpSent = true;
              vm.infoMessage = 'OTP sent to ' + fullPhone + '. Enter the 6-digit code below.';
            })
            .catch(function (err) {
              vm.submitting = false;
              var raw = err && err.message ? err.message : '';
              if (raw.toLowerCase().indexOf('provider') !== -1 || raw.toLowerCase().indexOf('sms') !== -1 || raw.toLowerCase().indexOf('unsupported') !== -1) {
                vm.serverError = 'SMS OTP provider (MSG91 / Fast2SMS / Twilio) is not enabled in Supabase yet. Use Email OTP or Password for instant sign-in.';
              } else {
                vm.serverError = raw || 'Unable to send Mobile OTP right now. Please try Email OTP.';
              }
            });
        }
      };

      vm.verifyOtp = function () {
        var main = getMainCtrl();
        var token = String(vm.otpToken || '').replace(/\D/g, '');
        if (token.length < 4) {
          vm.serverError = 'Enter the verification code sent to you.';
          return;
        }
        vm.submitting = true;
        vm.serverError = null;
        var p;
        if (vm.method === 'email_otp') {
          p = SupabaseService.verifyEmailOtp(vm.form.email.trim().toLowerCase(), token);
        } else {
          var digits = String(vm.form.phone || '').replace(/\D/g, '');
          var fullPhone = digits.length === 10 ? ('+91' + digits) : ('+' + digits);
          p = SupabaseService.verifyPhoneOtp(fullPhone, token);
        }
        p.then(function (data) {
          return handleSignedIn(data.session, main, 'Verified & signed in!');
        }).catch(function (err) {
          vm.submitting = false;
          vm.serverError = err && err.message ? err.message : 'Invalid or expired OTP code.';
        });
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
            vm.infoMessage = 'Confirmation link sent to ' + email + '.';
          })
          .catch(function (err) {
            vm.submitting = false;
            vm.serverError = err && err.message ? err.message : 'Unable to resend confirmation email.';
          });
      };

      vm.submit = function () {
        if (vm.method === 'email_otp' || vm.method === 'phone_otp') {
          if (vm.otpSent) vm.verifyOtp();
          else vm.sendOtp();
          return;
        }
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
              return handleSignedIn(data.session, main);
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
                return handleSignedIn(data.session, main, 'Account created and signed in.');
              }
              vm.infoMessage = 'Account created! Please check your email to confirm before signing in.';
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
