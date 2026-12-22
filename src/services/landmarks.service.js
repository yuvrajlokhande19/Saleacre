(function (global) {
  'use strict';

  /**
   * Verified essential places & heritage landmarks across Wardha, Vidarbha & Maharashtra.
   * Used to show buyers road distances (bus stop, railway, airport, market, hospital, heritage)
   * and plot them cleanly on the mini-map inside each property detail view.
   */
  var LANDMARKS = [
    // Wardha District (primary focus)
    { name: 'Wardha Central Bus Stand', category: 'bus', city: 'Wardha', lat: 20.7429, lng: 78.6008 },
    { name: 'Wardha Junction Railway Station', category: 'rail', city: 'Wardha', lat: 20.7372, lng: 78.6003 },
    { name: 'Wardha Main Market (Sarafa & Ganj)', category: 'market', city: 'Wardha', lat: 20.7448, lng: 78.6025 },
    { name: 'Meghe Rural Hospital (Sawangi)', category: 'hospital', city: 'Wardha', lat: 20.7186, lng: 78.5736 },
    { name: 'Sevagram Ashram (Heritage)', category: 'heritage', city: 'Wardha', lat: 20.7336, lng: 78.6596 },
    { name: 'Vishwa Shanti Stupa (Heritage)', category: 'heritage', city: 'Wardha', lat: 20.7192, lng: 78.6650 },
    { name: 'Paunar Ashram (Heritage)', category: 'heritage', city: 'Wardha', lat: 20.7931, lng: 78.6776 },
    { name: 'Hinganghat Bus Stand', category: 'bus', city: 'Hinganghat', lat: 20.5535, lng: 78.8406 },
    { name: 'Hinganghat Railway Station', category: 'rail', city: 'Hinganghat', lat: 20.5508, lng: 78.8364 },
    { name: 'Arvi Bus Stand & Market', category: 'bus', city: 'Arvi', lat: 20.9901, lng: 78.2298 },
    { name: 'Deoli Bus Stand', category: 'bus', city: 'Deoli', lat: 20.6612, lng: 78.4810 },
    { name: 'Pulgaon Junction Station', category: 'rail', city: 'Pulgaon', lat: 20.7273, lng: 78.3292 },

    // Nagpur (nearest major airport & hub for Wardha/Vidarbha)
    { name: 'Nagpur Airport (Dr. B.R. Ambedkar)', category: 'airport', city: 'Nagpur', lat: 21.0922, lng: 79.0472 },
    { name: 'Nagpur Railway Junction', category: 'rail', city: 'Nagpur', lat: 21.1528, lng: 79.0886 },
    { name: 'Ganeshpeth Central Bus Stand', category: 'bus', city: 'Nagpur', lat: 21.1422, lng: 79.0972 },
    { name: 'Sitabuldi Main Market', category: 'market', city: 'Nagpur', lat: 21.1450, lng: 79.0815 },
    { name: 'Deekshabhoomi (Heritage)', category: 'heritage', city: 'Nagpur', lat: 21.1282, lng: 79.0669 },
    { name: 'AIIMS Nagpur', category: 'hospital', city: 'Nagpur', lat: 21.0457, lng: 79.0279 },

    // Other Vidarbha Cities
    { name: 'Amravati Bus Stand', category: 'bus', city: 'Amravati', lat: 20.9301, lng: 77.7523 },
    { name: 'Amravati Railway Station', category: 'rail', city: 'Amravati', lat: 20.9324, lng: 77.7590 },
    { name: 'Ambadevi Temple (Heritage)', category: 'heritage', city: 'Amravati', lat: 20.9278, lng: 77.7511 },
    { name: 'Chandrapur Bus Stand', category: 'bus', city: 'Chandrapur', lat: 19.9562, lng: 79.2974 },
    { name: 'Chandrapur Fort (Heritage)', category: 'heritage', city: 'Chandrapur', lat: 19.9478, lng: 79.2966 },
    { name: 'Yavatmal Bus Stand', category: 'bus', city: 'Yavatmal', lat: 20.3910, lng: 78.1260 },
    { name: 'Akola Airport', category: 'airport', city: 'Akola', lat: 20.6990, lng: 77.0586 },
    { name: 'Akola Junction Station', category: 'rail', city: 'Akola', lat: 20.7042, lng: 77.0018 },

    // Key Maharashtra Cities
    { name: 'Pune International Airport', category: 'airport', city: 'Pune', lat: 18.5793, lng: 73.9089 },
    { name: 'Pune Railway Station', category: 'rail', city: 'Pune', lat: 18.5289, lng: 73.8744 },
    { name: 'Shaniwar Wada (Heritage)', category: 'heritage', city: 'Pune', lat: 18.5195, lng: 73.8553 },
    { name: 'Mumbai CSMIA Airport', category: 'airport', city: 'Mumbai', lat: 19.0896, lng: 72.8656 },
    { name: 'CSMT Railway Station (Heritage)', category: 'rail', city: 'Mumbai', lat: 18.9398, lng: 72.8355 },
    { name: 'Gateway of India (Heritage)', category: 'heritage', city: 'Mumbai', lat: 18.9220, lng: 72.8347 },
    { name: 'Nashik Airport (Ozar)', category: 'airport', city: 'Nashik', lat: 20.1194, lng: 73.9137 },
    { name: 'Nashik Road Station', category: 'rail', city: 'Nashik', lat: 19.9502, lng: 73.8414 },
    { name: 'Trimbakeshwar / Panchavati (Heritage)', category: 'heritage', city: 'Nashik', lat: 20.0085, lng: 73.7924 },
    { name: 'Kolhapur Airport', category: 'airport', city: 'Kolhapur', lat: 16.6647, lng: 74.2894 },
    { name: 'Mahalaxmi Temple (Heritage)', category: 'heritage', city: 'Kolhapur', lat: 16.6948, lng: 74.2228 },
    { name: 'Aurangabad Airport', category: 'airport', city: 'Chhatrapati Sambhajinagar', lat: 19.8627, lng: 75.3981 },
    { name: 'Bibi Ka Maqbara (Heritage)', category: 'heritage', city: 'Chhatrapati Sambhajinagar', lat: 19.9015, lng: 75.3202 }
  ];

  var CATEGORY_META = {
    bus: { label: 'Bus Stand', icon: 'directions_bus', color: '#0F3957' },
    rail: { label: 'Railway', icon: 'train', color: '#1D1916' },
    airport: { label: 'Airport', icon: 'flight', color: '#1A73E8' },
    market: { label: 'Market', icon: 'storefront', color: '#B23C27' },
    hospital: { label: 'Hospital', icon: 'local_hospital', color: '#C84B28' },
    heritage: { label: 'Heritage', icon: 'temple_hindu', color: '#56634C' }
  };

  function haversineKm(lat1, lng1, lat2, lng2) {
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function getNearbyLandmarks(lat, lng, limit) {
    var pLat = Number(lat);
    var pLng = Number(lng);
    if (!isFinite(pLat) || !isFinite(pLng)) return [];

    // Estimate road distance (1.28x straight line) and pick nearest per category first
    var scored = LANDMARKS.map(function (lm) {
      var roadKm = haversineKm(pLat, pLng, lm.lat, lm.lng) * 1.28;
      var meta = CATEGORY_META[lm.category] || { label: 'Place', icon: 'place', color: '#1D1916' };
      return {
        name: lm.name,
        category: lm.category,
        label: meta.label,
        icon: meta.icon,
        color: meta.color,
        city: lm.city,
        lat: lm.lat,
        lng: lm.lng,
        distanceKm: Number(roadKm.toFixed(1)),
        distanceText: roadKm < 0.8
          ? ('~' + Math.max(100, Math.round(roadKm * 1000 / 50) * 50) + ' m')
          : ('~' + roadKm.toFixed(1) + ' km')
      };
    }).sort(function (a, b) { return a.distanceKm - b.distanceKm; });

    // Pick closest 1 per essential category (bus, rail, market, hospital, heritage, airport)
    var seenCat = {};
    var picked = [];
    scored.forEach(function (item) {
      if (!seenCat[item.category]) {
        seenCat[item.category] = true;
        picked.push(item);
      }
    });
    // Fill any extra slots up to limit
    scored.forEach(function (item) {
      if (picked.length < (limit || 6) && picked.indexOf(item) === -1) {
        picked.push(item);
      }
    });
    return picked.slice(0, limit || 6).sort(function (a, b) { return a.distanceKm - b.distanceKm; });
  }

  global.SaleAcreLandmarks = {
    getNearby: getNearbyLandmarks,
    count: function () { return LANDMARKS.length; }
  };

  if (typeof angular !== 'undefined') {
    angular.module('saleacre.landmarks', [])
      .service('LandmarksService', [function () {
        this.getNearby = getNearbyLandmarks;
        this.count = function () { return LANDMARKS.length; };
      }]);
  }
})(typeof window !== 'undefined' ? window : globalThis);
