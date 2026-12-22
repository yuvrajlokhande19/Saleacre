(function () {
  'use strict';

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var HEX_RE = /^#[0-9A-Fa-f]{6}$/;

  angular.module('saleacre.validation', [])
    .service('ValidationService', [function () {
      this.sanitizeText = function (val, maxLen) {
        var str = String(val == null ? '' : val)
          .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
          .replace(/javascript\s*:/gi, '')
          .replace(/\bon[a-z]+\s*=/gi, '')
          .replace(/\{\{|\}\}/g, '')
          .replace(/[<>]/g, '')
          .trim();
        if (maxLen && str.length > maxLen) {
          return str.slice(0, maxLen);
        }
        return str;
      };

      this.containsDangerousExpression = function (val) {
        var s = String(val == null ? '' : val);
        return /(<\s*script|javascript\s*:|vbscript\s*:|on\w+\s*=|\{\{.*\}\}|\bunion\s+select\b|\bdrop\s+table\b|\beval\s*\()/i.test(s);
      };

      this.generateCryptoCode = function (prefix) {
        var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        var bytes = new Uint8Array(6);
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
          crypto.getRandomValues(bytes);
        } else {
          for (var k = 0; k < 6; k++) bytes[k] = Math.floor(Math.random() * 256);
        }
        var code = '';
        for (var i = 0; i < 6; i++) code += chars.charAt(bytes[i] % chars.length);
        return (prefix || 'SA') + '-' + code;
      };

      this.validateAuth = function (payload, isRegister) {
        var errors = {};
        var email = this.sanitizeText(payload && payload.email, 160).toLowerCase();
        var password = String(payload && payload.password || '');

        if (!EMAIL_RE.test(email)) {
          errors.email = 'Enter a valid email address.';
        }
        if (password.length < 8) {
          errors.password = 'Password must be at least 8 characters.';
        }
        if (isRegister) {
          var fullName = this.sanitizeText(payload && payload.fullName, 120);
          if (fullName.length < 2) {
            errors.fullName = 'Full name must be at least 2 characters.';
          }
          var role = payload && payload.requestedRole;
          if (role !== 'citizen' && role !== 'broker') {
            errors.requestedRole = 'Select either Citizen or Broker role.';
          }
          if (role === 'broker') {
            var lic = this.sanitizeText(payload && payload.brokerLicense, 64);
            if (lic.length < 4) {
              errors.brokerLicense = 'Broker / RERA license ID is required for broker accounts.';
            }
          }
        }
        return {
          valid: Object.keys(errors).length === 0,
          errors: errors
        };
      };

      this.validateProperty = function (form) {
        var errors = {};
        var title = this.sanitizeText(form && form.title, 140);
        var typology = form && form.typology;
        var priceCr = Number(form && form.priceCr);
        var acres = Number(form && form.acres);
        var sqft = Number(form && form.sqft);
        var beds = Number(form && form.beds || 0);
        var baths = Number(form && form.baths || 1);
        var locationName = this.sanitizeText(form && form.locationName, 180);
        var city = this.sanitizeText(form && form.city, 80);
        var lat = Number(form && form.lat);
        var lng = Number(form && form.lng);
        var pigment = String(form && form.facadePigment || '#B64F27').trim();

        if (title.length < 3) errors.title = 'Property title must be between 3 and 140 characters.';
        if (['villa', 'tower', 'estate', 'commercial'].indexOf(typology) === -1) {
          errors.typology = 'Select a valid architectural typology.';
        }
        if (!Number.isFinite(priceCr) || priceCr <= 0 || priceCr > 5000) {
          errors.priceCr = 'Asking price must be between 0.05 and 5000 Cr.';
        }
        if (!Number.isFinite(acres) || acres <= 0 || acres > 10000) {
          errors.acres = 'Land area must be greater than 0 acres.';
        }
        if (!Number.isFinite(sqft) || sqft < 100 || sqft > 5000000) {
          errors.sqft = 'Built-up area must be at least 100 sq.ft.';
        }
        if (!Number.isInteger(beds) || beds < 0 || beds > 50) {
          errors.beds = 'Bedrooms must be between 0 and 50.';
        }
        if (!Number.isInteger(baths) || baths < 0 || baths > 50) {
          errors.baths = 'Bathrooms must be between 0 and 50.';
        }
        if (locationName.length < 2) errors.locationName = 'Location / locality is required.';
        if (city.length < 2) errors.city = 'City name is required.';
        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
          errors.coords = 'Select valid coordinates on the map.';
        }
        if (!HEX_RE.test(pigment)) {
          errors.facadePigment = 'Invalid facade color code.';
        }

        return {
          valid: Object.keys(errors).length === 0,
          errors: errors
        };
      };

      this.validateInquiry = function (form, type) {
        var errors = {};
        var name = this.sanitizeText(form && form.buyerName, 120);
        if (name.length < 2) {
          errors.buyerName = 'Enter your full name (minimum 2 characters).';
        }
        if (type === 'offer') {
          var amt = Number(form && form.offerCr);
          if (!Number.isFinite(amt) || amt <= 0 || amt > 5000) {
            errors.offerCr = 'Enter a valid offer amount in INR Crores.';
          }
        }
        if (type === 'site_visit') {
          var visitDate = String(form && form.visitDate || '').trim();
          if (!visitDate) {
            errors.visitDate = 'Select a preferred visit date.';
          }
        }
        return {
          valid: Object.keys(errors).length === 0,
          errors: errors
        };
      };

      this.validateImageFile = function (file) {
        if (!file) return { valid: true, errors: {} };
        var allowed = ['image/webp', 'image/jpeg', 'image/png'];
        if (allowed.indexOf(file.type) === -1) {
          return { valid: false, errors: { image: 'Only WebP, JPEG, or PNG images are supported.' } };
        }
        if (file.size > 5 * 1024 * 1024) {
          return { valid: false, errors: { image: 'Image must be 5 MB or smaller.' } };
        }
        return { valid: true, errors: {} };
      };
    }]);
})();
