(function (global) {
  'use strict';

  /**
   * Public runtime configuration for SaleAcre.
   * Default theme mode: 'light' (pure white #FFFFFF default background).
   * Default palette: wada-167 (Vandar Blue & Ecru accents).
   * Private keys (CARTO_API_KEY, service_role) remain exclusively in Supabase Secrets.
   */
  var SALEACRE_CONFIG = {
    APP_NAME: 'SaleAcre',
    CACHE_VERSION: 'saleacre-v2.7.0',
    DEFAULT_PALETTE: 'wada-167',
    DEFAULT_THEME_MODE: 'light',
    DEFAULT_CITY: 'Wardha',
    DEFAULT_CENTER: { lat: 20.7453, lng: 78.6022, zoom: 11 },
    SUPABASE_URL: 'https://najlxmsqbesdbghghjzo.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_chKzj3zeUN6BI3YORQ2zkg_4rZotmJM',
    TILE_PROXY_URL: 'https://najlxmsqbesdbghghjzo.supabase.co/functions/v1/carto-tile-proxy',
    GEOCODE_PROXY_URL: 'https://najlxmsqbesdbghghjzo.supabase.co/functions/v1/geocode-proxy',
    CARTO_ATTRIBUTION: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions/" target="_blank" rel="noopener">CARTO</a>',
    USD_PER_CRORE: 0.118,
    WADA_PALETTES: {
      'wada-167': {
        id: 'wada-167',
        label: 'Wada No. 167 · Vandar Blue & Ecru',
        labelMr: 'वाडा १६७ · वंदार निळा आणि एक्रू',
        ink: '#0F3957',
        accent: '#C84B28',
        soft: '#A7D0DE',
        warm: '#C7B494',
        tileStyle: 'light_all',
        skyMorning: 0xFFFFFF,
        skySunset: 0xE2C1A8,
        skyNight: 0x0B1E2E,
        ground: 0xEBF1F4
      },
      'wada-084': {
        id: 'wada-084',
        label: 'Wada No. 084 · Deep Slate & Burnt Sienna',
        labelMr: 'वाडा ०८४ · गडद स्लेट आणि टेराकोटा',
        ink: '#1C2E28',
        accent: '#B64F27',
        soft: '#B5CFC0',
        warm: '#D9C49B',
        tileStyle: 'voyager',
        skyMorning: 0xF7F4EE,
        skySunset: 0xE5C2A3,
        skyNight: 0x111E1B,
        ground: 0xD6CEBD
      },
      'wada-279': {
        id: 'wada-279',
        label: 'Wada No. 279 · Tyrian Blue & Raw Sienna',
        labelMr: 'वाडा २७९ · टायरीयन निळा आणि सिएना',
        ink: '#1B2D40',
        accent: '#BA6922',
        soft: '#E3A795',
        warm: '#C9B596',
        tileStyle: 'voyager',
        skyMorning: 0xFAF6F1,
        skySunset: 0xE4BBA2,
        skyNight: 0x101B27,
        ground: 0xDDD0C0
      }
    }
  };

  global.SALEACRE_CONFIG = SALEACRE_CONFIG;

  if (typeof angular !== 'undefined') {
    angular.module('saleacre.config', []).constant('AppConfig', SALEACRE_CONFIG);
  }
})(typeof window !== 'undefined' ? window : globalThis);
