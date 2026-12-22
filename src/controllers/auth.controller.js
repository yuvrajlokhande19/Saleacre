(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('AuthCtrl', ['$scope', '$interval', 'SupabaseService', 'ValidationService', 'I18nService', function ($scope, $interval, SupabaseService, ValidationService, I18nService) {
      var vm = this;

      // Main site defaults to Email OTP (Supabase built-in, ₹0);
      // Admin portal (/admin/) stays locked to Password sign-in for stronger safety.
      var isAdminPage = !!(window.location && window.location.pathname && /\/admin(\/|$)/i.test(window.location.pathname));
      vm.method = isAdminPage ? 'password' : 'email_otp'; // 'email_otp' | 'password'
      vm.mode = 'login'; // 'login' | 'register'
      vm.otpSent = false;
      vm.otpToken = '';
      vm.otpVerifying = false;
      vm.otpSuccess = false;
      vm.otpCooldown = 0;
      vm.otpAttempts = 0;
      vm.otpLockedUntil = 0;
      var cooldownTimer = null;

      vm.form = {
        email: '',
        fullName: '',
        phone: '',
        password: '',
        requestedRole: 'citizen',
        brokerLicense: '',
        acceptTerms: false,
        acceptPromotions: false
      };
      vm.errors = {};
      vm.serverError = null;
      vm.needsEmailConfirmation = false;
      vm.infoMessage = null;
      vm.submitting = false;

      function getMainCtrl() {
        return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
      }

      function stopCooldown() {
        if (cooldownTimer) {
          $interval.cancel(cooldownTimer);
          cooldownTimer = null;
        }
        vm.otpCooldown = 0;
      }

      function startCooldown(seconds) {
        stopCooldown();
        vm.otpCooldown = seconds || 60;
        cooldownTimer = $interval(function () {
          vm.otpCooldown -= 1;
          if (vm.otpCooldown <= 0) stopCooldown();
        }, 1000);
      }

      $scope.$on('$destroy', stopCooldown);

      vm.setMethod = function (m) {
        if (m !== 'email_otp' && m !== 'password') return;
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
          stopCooldown();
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
        if (vm.otpCooldown > 0) return;
        vm.serverError = null;
        vm.infoMessage = null;
        vm.errors = {};

        // Reject dangerous expression / XSS injection in auth fields
        if (ValidationService.containsDangerousExpression(vm.form.email) || ValidationService.containsDangerousExpression(vm.form.fullName)) {
          vm.serverError = 'Invalid characters detected. Please use plain text only.';
          return;
        }
        var email = (vm.form.email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
          vm.errors.email = 'Enter a valid email address.';
          return;
        }
        // Admin accounts must always sign in via dedicated /admin/ password console
        if (email === 'lokhandeyuvraj19@gmail.com' && !isAdminPage) {
          vm.serverError = 'Administrator accounts must sign in with password via the private /admin/ console.';
          return;
        }

        // Enforce mandatory Terms & Disclaimer checkbox before sending OTP
        if (!isAdminPage && !vm.form.acceptTerms) {
          vm.errors.acceptTerms = 'Please accept the Terms, Privacy Policy & Disclaimer to continue.';
          return;
        }
        try {
          if (vm.form.phone) window.localStorage.setItem('saleacre_pending_phone', String(vm.form.phone).replace(/\D/g, '').slice(-10));
          window.localStorage.setItem('saleacre_promo_consent', vm.form.acceptPromotions ? '1' : '0');
        } catch (e) {}

        vm.submitting = true;
        SupabaseService.sendEmailOtp(email)
          .then(function () {
            vm.submitting = false;
            vm.otpSent = true;
            startCooldown(60);
            vm.infoMessage = 'Verification email sent to ' + email + '! Enter the full code from your email below, or click the sign-in link in the email.';
          })
          .catch(function (err) {
            vm.submitting = false;
            var msg = err && err.message ? err.message : '';
            if (msg.toLowerCase().indexOf('rate') !== -1 || msg.toLowerCase().indexOf('seconds') !== -1) {
              vm.serverError = 'Please wait 60 seconds before requesting another code.';
              startCooldown(60);
            } else {
              vm.serverError = msg || 'Unable to send Email OTP right now. Try again shortly.';
            }
          });
      };

      vm.verifyOtp = function () {
        var main = getMainCtrl();
        if (Date.now() < vm.otpLockedUntil) {
          var mins = Math.max(1, Math.ceil((vm.otpLockedUntil - Date.now()) / 60000));
          vm.serverError = 'Too many failed attempts. Please wait ' + mins + ' minute(s) before trying again.';
          return;
        }
        var token = String(vm.otpToken || '').replace(/\D/g, '');
        if (token.length < 6 || token.length > 10) {
          vm.serverError = 'Enter the complete verification code (6 to 8 digits) from your email.';
          return;
        }
        vm.submitting = true;
        vm.otpVerifying = true;
        vm.serverError = null;
        SupabaseService.verifyEmailOtp(vm.form.email.trim().toLowerCase(), token)
          .then(function (data) {
            vm.otpAttempts = 0;
            vm.otpVerifying = false;
            vm.otpSuccess = true;
            return handleSignedIn(data.session, main, 'Email verified! Welcome to SaleAcre.');
          })
          .catch(function (err) {
            vm.submitting = false;
            vm.otpVerifying = false;
            vm.otpSuccess = false;
            vm.otpAttempts += 1;
            if (vm.otpAttempts >= 5) {
              vm.otpLockedUntil = Date.now() + 5 * 60 * 1000;
              vm.serverError = 'Too many invalid OTP attempts (5/5). Locked for 5 minutes for security.';
              return;
            }
            var msg = err && err.message ? err.message : '';
            if (msg.toLowerCase().indexOf('expired') !== -1 || msg.toLowerCase().indexOf('invalid') !== -1) {
              vm.serverError = 'Code is invalid or expired (' + vm.otpAttempts + '/5 attempts). Request a new code if needed.';
            } else {
              vm.serverError = msg || 'Verification failed. Please check the code and try again.';
            }
          });
      };

      vm.changeOtpEmail = function () {
        vm.otpSent = false;
        vm.otpToken = '';
        vm.serverError = null;
        vm.infoMessage = null;
      };

      vm.resendEmail = function () {
        // Reject dangerous expression / XSS injection in auth fields
        if (ValidationService.containsDangerousExpression(vm.form.email) || ValidationService.containsDangerousExpression(vm.form.fullName)) {
          vm.serverError = 'Invalid characters detected. Please use plain text only.';
          return;
        }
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
        if (vm.method === 'email_otp') {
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
        if (!isAdminPage && !vm.form.acceptTerms) {
          vm.errors.acceptTerms = 'Please accept the Terms, Privacy Policy & Disclaimer to continue.';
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
