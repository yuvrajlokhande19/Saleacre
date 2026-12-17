(function () {
  'use strict';

  angular.module('saleacre.supabase', ['saleacre.config'])
    .service('SupabaseService', ['$window', '$q', 'AppConfig', function ($window, $q, AppConfig) {
      var client = null;

      this.getClient = function () {
        if (!client && $window.supabase && typeof $window.supabase.createClient === 'function') {
          client = $window.supabase.createClient(
            AppConfig.SUPABASE_URL,
            AppConfig.SUPABASE_PUBLISHABLE_KEY,
            {
              auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
              }
            }
          );
        }
        return client;
      };

      this.getSession = function () {
        var c = this.getClient();
        if (!c) return $q.resolve(null);
        return $q.when(c.auth.getSession()).then(function (res) {
          if (res.error) throw res.error;
          return res.data.session;
        });
      };

      this.signIn = function (email, password) {
        var c = this.getClient();
        if (!c) return $q.reject(new Error('Supabase SDK failed to load.'));
        return $q.when(c.auth.signInWithPassword({ email: email, password: password })).then(function (res) {
          if (res.error) throw res.error;
          return res.data;
        });
      };

      this.resendConfirmation = function (email) {
        var c = this.getClient();
        if (!c) return $q.reject(new Error('Supabase SDK failed to load.'));
        var redirectUrl = ($window.location && $window.location.origin)
          ? ($window.location.origin + $window.location.pathname)
          : 'https://yuvrajlokhande19.github.io/Saleacre/';
        return $q.when(c.auth.resend({
          type: 'signup',
          email: email,
          options: { emailRedirectTo: redirectUrl }
        })).then(function (res) {
          if (res.error) throw res.error;
          return res.data;
        });
      };

      this.signUp = function (payload) {
        var c = this.getClient();
        if (!c) return $q.reject(new Error('Supabase SDK failed to load.'));
        var safeRole = payload.requestedRole === 'broker' ? 'broker' : 'citizen';
        var redirectUrl = ($window.location && $window.location.origin)
          ? ($window.location.origin + $window.location.pathname)
          : 'https://yuvrajlokhande19.github.io/Saleacre/';
        return $q.when(c.auth.signUp({
          email: payload.email,
          password: payload.password,
          options: {
            emailRedirectTo: redirectUrl,
            data: {
              full_name: payload.fullName,
              requested_role: safeRole,
              broker_license: safeRole === 'broker' ? (payload.brokerLicense || '') : '',
              preferred_lang: payload.preferredLang || 'en'
            }
          }
        })).then(function (res) {
          if (res.error) throw res.error;
          return res.data;
        });
      };

      this.signOut = function () {
        var c = this.getClient();
        if (!c) return $q.resolve();
        return $q.when(c.auth.signOut()).then(function (res) {
          if (res.error) throw res.error;
        });
      };

      this.getMyProfile = function (userId) {
        var c = this.getClient();
        if (!c || !userId) return $q.resolve(null);
        return $q.when(
          c.from('profiles').select('id, email, full_name, phone, role, broker_verified, broker_license, agency_name, city, commission_rate_pct, avg_rate_sqft, total_volume_cr, closed_deals, specialties, preferred_lang').eq('id', userId).single()
        ).then(function (res) {
          if (res.error) throw res.error;
          return res.data;
        });
      };

      this.updatePreferredLang = function (userId, lang) {
        var c = this.getClient();
        if (!c || !userId) return $q.resolve();
        return $q.when(
          c.from('profiles').update({ preferred_lang: lang === 'mr' ? 'mr' : 'en' }).eq('id', userId)
        );
      };

      this.listProfilesAdmin = function () {
        var c = this.getClient();
        if (!c) return $q.resolve([]);
        return $q.when(
          c.from('profiles').select('id, email, full_name, role, broker_verified, broker_license, agency_name, city, commission_rate_pct, avg_rate_sqft, total_volume_cr, closed_deals, created_at').order('created_at', { ascending: false })
        ).then(function (res) {
          if (res.error) throw res.error;
          return res.data || [];
        });
      };

      this.adminUpdateProfile = function (profileId, patch) {
        var c = this.getClient();
        if (!c) return $q.reject(new Error('Supabase unavailable'));
        return $q.when(
          c.from('profiles').update(patch).eq('id', profileId).select().single()
        ).then(function (res) {
          if (res.error) throw res.error;
          return res.data;
        });
      };

      this.listBrokersShowcase = function () {
        var c = this.getClient();
        if (!c) return $q.resolve([]);
        return $q.when(
          c.from('broker_showcase')
            .select('id, profile_id, full_name, agency_name, rera_license, city, commission_rate_pct, avg_rate_sqft, total_volume_cr, properties_managed, closed_deals, specialties, bio, verified, is_demo, created_at')
            .order('total_volume_cr', { ascending: false })
        ).then(function (res) {
          if (res.error) throw res.error;
          return res.data || [];
        });
      };

      this.upsertBrokerShowcase = function (brokerRow) {
        var c = this.getClient();
        if (!c) return $q.reject(new Error('Supabase unavailable'));
        if (brokerRow.id) {
          return $q.when(
            c.from('broker_showcase').update(brokerRow).eq('id', brokerRow.id).select().single()
          ).then(function (res) {
            if (res.error) throw res.error;
            return res.data;
          });
        }
        return $q.when(
          c.from('broker_showcase').insert(brokerRow).select().single()
        ).then(function (res) {
          if (res.error) throw res.error;
          return res.data;
        });
      };

      this.deleteBrokerShowcase = function (id) {
        var c = this.getClient();
        if (!c) return $q.reject(new Error('Supabase unavailable'));
        return $q.when(
          c.from('broker_showcase').delete().eq('id', id)
        ).then(function (res) {
          if (res.error) throw res.error;
        });
      };

      this.updateInquiryStatus = function (inquiryId, status) {
        var c = this.getClient();
        if (!c) return $q.reject(new Error('Supabase unavailable'));
        return $q.when(
          c.from('inquiries_offers').update({ status: status }).eq('id', inquiryId).select().single()
        ).then(function (res) {
          if (res.error) throw res.error;
          return res.data;
        });
      };

      this.uploadPropertyImage = function (file, userId) {
        var c = this.getClient();
        if (!c || !userId || !file) return $q.reject(new Error('Missing file or user session.'));
        var ext = file.type === 'image/png' ? 'png' : (file.type === 'image/webp' ? 'webp' : 'jpg');
        var filePath = userId + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
        return $q.when(
          c.storage.from('property-images').upload(filePath, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type
          })
        ).then(function (res) {
          if (res.error) throw res.error;
          var pub = c.storage.from('property-images').getPublicUrl(filePath);
          return pub.data.publicUrl;
        });
      };
    }]);
})();
