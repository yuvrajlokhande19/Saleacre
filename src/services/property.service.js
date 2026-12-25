(function () {
  'use strict';

  angular.module('saleacre.properties', ['saleacre.supabase', 'saleacre.cache', 'saleacre.validation'])
    .service('PropertyService', ['$q', 'SupabaseService', 'CacheService', 'ValidationService', function ($q, SupabaseService, CacheService, ValidationService) {
      var CACHE_KEY = 'properties_list';

      this.getCachedProperties = function () {
        var cached = CacheService.get(CACHE_KEY, true);
        return cached ? cached.data : null;
      };

      this.fetchProperties = function (options) {
        var force = options && options.force;
        var c = SupabaseService.getClient();
        if (!c) {
          return $q.reject(new Error('Database client is not initialized.'));
        }
        if (!force) {
          var fresh = CacheService.get(CACHE_KEY, false);
          if (fresh && Array.isArray(fresh.data)) {
            return $q.resolve({ items: fresh.data, fromCache: true });
          }
        }
        return $q.when(
          c.from('properties')
            .select('id, owner_id, title, title_mr, typology, price_cr, acres, sqft, beds, baths, location_name, location_name_mr, city, lat, lng, facade_pigment, description, description_mr, primary_image_url, gallery_urls, status, is_featured, is_layout, layout_data, review_priority, created_at')
            .order('is_featured', { ascending: false })
            .order('created_at', { ascending: false })
        ).then(function (res) {
          if (res.error) throw res.error;
          var items = res.data || [];
          CacheService.set(CACHE_KEY, items, 180000); // 3 min TTL
          return { items: items, fromCache: false };
        });
      };

      this.createProperty = function (form, userId, imageFile) {
        var check = ValidationService.validateProperty(form);
        if (!check.valid) {
          return $q.reject({ validationErrors: check.errors, message: 'Please correct the highlighted form errors.' });
        }
        var filesArr = [];
        if (Array.isArray(imageFile)) {
          filesArr = imageFile.filter(Boolean);
        } else if (imageFile) {
          filesArr = [imageFile];
        }

        for (var fi = 0; fi < filesArr.length; fi++) {
          if (filesArr[fi].type && ['image/webp', 'image/jpeg', 'image/png'].indexOf(filesArr[fi].type) === -1) {
            return $q.reject({ validationErrors: { image: 'Only WebP, JPEG, or PNG images are supported.' }, message: 'Only WebP, JPEG, or PNG images are supported.' });
          }
        }

        var c = SupabaseService.getClient();
        if (!c || !userId) {
          return $q.reject(new Error('Sign in required to publish a property.'));
        }

        var fallbackImages = {
          villa: 'assets/properties/villa_pune.webp',
          tower: 'assets/properties/penthouse_worli.webp',
          estate: 'assets/properties/estate_wardha.webp',
          commercial: 'assets/properties/commercial_nashik.webp'
        };

        var imagesPromise = filesArr.length > 0
          ? $q.all(filesArr.slice(0, 6).map(function (f) { return SupabaseService.uploadPropertyImage(f, userId); }))
          : $q.resolve([form.primaryImageUrl || fallbackImages[form.typology] || 'assets/properties/estate_wardha.webp']);

        return imagesPromise.then(function (urls) {
          var primaryUrl = urls[0] || fallbackImages[form.typology] || 'assets/properties/estate_wardha.webp';
          var row = {
            owner_id: userId,
            title: ValidationService.sanitizeText(form.title, 140),
            title_mr: ValidationService.sanitizeText(form.titleMr, 140) || null,
            typology: form.typology,
            price_cr: Number(Number(form.priceCr).toFixed(2)),
            acres: Number(Number(form.acres).toFixed(2)),
            sqft: Math.round(Number(form.sqft)),
            beds: Math.round(Number(form.beds || 0)),
            baths: Math.round(Number(form.baths || 1)),
            location_name: ValidationService.sanitizeText(form.locationName, 180),
            city: ValidationService.sanitizeText(form.city, 80),
            lat: Number(Number(form.lat).toFixed(6)),
            lng: Number(Number(form.lng).toFixed(6)),
            facade_pigment: form.facadePigment || '#B23C27',
            description: ValidationService.sanitizeText(form.description, 4000),
            primary_image_url: primaryUrl,
            gallery_urls: urls,
            is_layout: !!form.isLayout,
            layout_data: form.isLayout ? (form.layoutData || null) : null,
            review_priority: form.isLayout ? 'high' : (form.reviewPriority || 'normal')
          };

          return $q.when(c.from('properties').insert(row).select().single());
        }).then(function (res) {
          if (res.error) throw res.error;
          CacheService.remove(CACHE_KEY);
          return res.data;
        });
      };

      this.moderateProperty = function (propertyId, patch) {
        var c = SupabaseService.getClient();
        if (!c) return $q.reject(new Error('Supabase unavailable'));
        return $q.when(
          c.from('properties').update(patch).eq('id', propertyId).select().single()
        ).then(function (res) {
          if (res.error) throw res.error;
          CacheService.remove(CACHE_KEY);
          return res.data;
        });
      };

      this.deleteProperty = function (propertyId) {
        var c = SupabaseService.getClient();
        if (!c) return $q.reject(new Error('Supabase unavailable'));
        return $q.when(c.from('properties').delete().eq('id', propertyId)).then(function (res) {
          if (res.error) throw res.error;
          CacheService.remove(CACHE_KEY);
        });
      };

      this.fetchFavorites = function (userId) {
        var c = SupabaseService.getClient();
        if (!c || !userId) return $q.resolve([]);
        return $q.when(
          c.from('favorites').select('property_id').eq('user_id', userId)
        ).then(function (res) {
          if (res.error) throw res.error;
          return (res.data || []).map(function (r) { return r.property_id; });
        });
      };

      this.toggleFavorite = function (userId, propertyId, currentlySaved) {
        var c = SupabaseService.getClient();
        if (!c || !userId) return $q.reject(new Error('Sign in required to save properties.'));
        if (currentlySaved) {
          return $q.when(c.from('favorites').delete().eq('user_id', userId).eq('property_id', propertyId)).then(function (res) {
            if (res.error) throw res.error;
            return false;
          });
        }
        return $q.when(c.from('favorites').insert({ user_id: userId, property_id: propertyId })).then(function (res) {
          if (res.error) throw res.error;
          return true;
        });
      };

      this.fetchMyInquiries = function () {
        var c = SupabaseService.getClient();
        if (!c) return $q.resolve([]);
        return $q.when(
          c.from('inquiries_offers')
            .select('id, property_id, buyer_id, inquiry_type, buyer_name, buyer_phone, offer_cr, visit_date, message, status, created_at')
            .order('created_at', { ascending: false })
        ).then(function (res) {
          if (res.error) throw res.error;
          return res.data || [];
        });
      };

      this.submitInquiry = function (propertyId, userId, form, type) {
        var check = ValidationService.validateInquiry(form, type);
        if (!check.valid) {
          return $q.reject({ validationErrors: check.errors, message: 'Please fill all required inquiry details.' });
        }
        var c = SupabaseService.getClient();
        if (!c || !userId) return $q.reject(new Error('Sign in required to submit an offer or schedule a visit.'));

        var row = {
          property_id: propertyId,
          buyer_id: userId,
          inquiry_type: type,
          buyer_name: ValidationService.sanitizeText(form.buyerName, 120),
          buyer_phone: ValidationService.sanitizeText(form.buyerPhone, 24) || null,
          offer_cr: type === 'offer' ? Number(Number(form.offerCr).toFixed(2)) : null,
          visit_date: type === 'site_visit' ? form.visitDate : null,
          message: ValidationService.sanitizeText(form.message, 1000)
        };
        return $q.when(c.from('inquiries_offers').insert(row).select().single()).then(function (res) {
          if (res.error) throw res.error;
          return res.data;
        });
      };
    }]);
})();
