(function (global) {
  'use strict';

  /**
   * Lightweight structured client logger + simple circuit breaker helper.
   * Never logs passwords, tokens, API keys, or OTP codes.
   */
  var buffer = [];
  var MAX_ENTRIES = 50;
  var circuits = {}; // key -> { failures, openUntil }

  function sanitizeMeta(meta) {
    if (!meta || typeof meta !== 'object') return {};
    var safe = {};
    Object.keys(meta).forEach(function (k) {
      if (/(password|token|secret|key|otp|auth|cookie)/i.test(k)) return;
      safe[k] = meta[k];
    });
    return safe;
  }

  function log(level, event, meta) {
    var entry = {
      ts: new Date().toISOString(),
      level: level,
      event: String(event || 'event'),
      meta: sanitizeMeta(meta)
    };
    buffer.push(entry);
    if (buffer.length > MAX_ENTRIES) buffer.shift();
    if (level === 'error' && typeof console !== 'undefined' && console.error) {
      console.error('[SaleAcre]', entry.event, entry.meta);
    }
    return entry;
  }

  function isCircuitOpen(name) {
    var c = circuits[name];
    return !!(c && c.openUntil && Date.now() < c.openUntil);
  }

  function recordFailure(name) {
    var c = circuits[name] || { failures: 0, openUntil: 0 };
    c.failures += 1;
    if (c.failures >= 3) {
      // Open circuit for 60s to avoid hammering a failing external service
      c.openUntil = Date.now() + 60000;
      log('warn', 'circuit_opened', { service: name, failures: c.failures });
    }
    circuits[name] = c;
  }

  function recordSuccess(name) {
    if (circuits[name]) {
      circuits[name] = { failures: 0, openUntil: 0 };
    }
  }

  var api = {
    info: function (e, m) { return log('info', e, m); },
    warn: function (e, m) { return log('warn', e, m); },
    error: function (e, m) { return log('error', e, m); },
    getLogs: function () { return buffer.slice(); },
    isCircuitOpen: isCircuitOpen,
    recordFailure: recordFailure,
    recordSuccess: recordSuccess
  };

  global.SaleAcreLogger = api;

  if (typeof angular !== 'undefined') {
    angular.module('saleacre.logger', [])
      .service('LoggerService', [function () {
        this.info = api.info;
        this.warn = api.warn;
        this.error = api.error;
        this.getLogs = api.getLogs;
        this.isCircuitOpen = api.isCircuitOpen;
        this.recordFailure = api.recordFailure;
        this.recordSuccess = api.recordSuccess;
      }]);
  }
})(typeof window !== 'undefined' ? window : globalThis);
