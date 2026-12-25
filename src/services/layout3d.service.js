(function () {
  'use strict';

  /**
   * On-demand 3D Layout Viewer using Three.js.
   * Lazy-loads Three.js r128 only when a user opens a Layout's 3D tab so
   * regular listing pages stay ultra-fast with zero WebGL overhead.
   */
  var THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  var CATEGORY_HEIGHTS = {
    boundary: 0.25,
    road: 0.14,
    park: 0.22,
    plot: 0.55,
    amenity: 1.6,
    clubhouse: 3.4,
    commercial: 4.2,
    temple: 3.8,
    water_tank: 4.6,
    gate: 2.8,
    custom: 1.4
  };

  angular.module('saleacre.layout3d', [])
    .service('Layout3DService', ['$window', '$q', function ($window, $q) {
      var scene = null;
      var camera = null;
      var renderer = null;
      var group = null;
      var rafId = null;
      var loadingPromise = null;
      var activeMount = null;

      var orbit = {
        theta: 0.85,
        phi: 0.78,
        radius: 65,
        autoRotate: true
      };

      function ensureThree() {
        if ($window.THREE) return $q.resolve($window.THREE);
        if (loadingPromise) return loadingPromise;
        var deferred = $q.defer();
        loadingPromise = deferred.promise;
        var s = $window.document.createElement('script');
        s.src = THREE_CDN;
        s.crossOrigin = 'anonymous';
        s.onload = function () {
          if ($window.THREE) deferred.resolve($window.THREE);
          else deferred.reject(new Error('Three.js unavailable'));
        };
        s.onerror = function () {
          loadingPromise = null;
          deferred.reject(new Error('Could not load 3D library.'));
        };
        $window.document.head.appendChild(s);
        return deferred.promise;
      }

      function hexToInt(hex, fallback) {
        var clean = String(hex || '').replace('#', '');
        if (/^[0-9a-fA-F]{6}$/.test(clean)) return parseInt(clean, 16);
        return fallback;
      }

      function projectPointsToMeters(points, originLat, originLng) {
        var cosLat = Math.max(0.2, Math.cos((originLat * Math.PI) / 180));
        return (points || []).map(function (pt) {
          var lat = Number(pt[0]);
          var lng = Number(pt[1]);
          return {
            x: (lng - originLng) * 111320 * cosLat,
            z: -(lat - originLat) * 111320
          };
        });
      }

      function computeCenter(allPts) {
        var sumLat = 0;
        var sumLng = 0;
        var count = 0;
        allPts.forEach(function (pt) {
          var la = Number(pt[0]);
          var ln = Number(pt[1]);
          if (isFinite(la) && isFinite(ln)) {
            sumLat += la;
            sumLng += ln;
            count += 1;
          }
        });
        if (!count) return { lat: 20.7453, lng: 78.6022 };
        return { lat: sumLat / count, lng: sumLng / count };
      }

      function makeExtrudedPolygon(THREE, ptsMeters, height, colorHex, yOffset, opacity) {
        if (!ptsMeters || ptsMeters.length < 3) return null;
        var shape = new THREE.Shape();
        shape.moveTo(ptsMeters[0].x, -ptsMeters[0].z);
        for (var i = 1; i < ptsMeters.length; i++) {
          shape.lineTo(ptsMeters[i].x, -ptsMeters[i].z);
        }
        shape.closePath();

        var geo = new THREE.ExtrudeGeometry(shape, {
          depth: Math.max(0.12, height),
          bevelEnabled: height > 0.6,
          bevelThickness: 0.08,
          bevelSize: 0.08,
          bevelSegments: 1
        });
        geo.rotateX(-Math.PI / 2);

        var mat = new THREE.MeshStandardMaterial({
          color: hexToInt(colorHex, 0xB23C27),
          roughness: 0.72,
          metalness: 0.08,
          transparent: opacity < 1,
          opacity: opacity
        });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.position.y = yOffset || 0;

        // Crisp dark architectural edge outline
        var edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo),
          new THREE.LineBasicMaterial({ color: 0x1D1916, transparent: true, opacity: 0.35 })
        );
        edges.position.y = yOffset || 0;

        var wrapper = new THREE.Group();
        wrapper.add(mesh);
        wrapper.add(edges);
        return wrapper;
      }

      function addTreesForPark(THREE, ptsMeters, yBase) {
        if (!ptsMeters || ptsMeters.length < 3) return null;
        var cx = 0;
        var cz = 0;
        ptsMeters.forEach(function (p) { cx += p.x; cz += p.z; });
        cx /= ptsMeters.length;
        cz /= ptsMeters.length;

        var trees = new THREE.Group();
        var offsets = [[0, 0], [0.28, 0.2], [-0.28, -0.18], [0.2, -0.26], [-0.2, 0.26]];
        var maxSpread = 0;
        ptsMeters.forEach(function (p) {
          var d = Math.hypot(p.x - cx, p.z - cz);
          if (d > maxSpread) maxSpread = d;
        });
        var r = Math.min(8, maxSpread * 0.45);
        offsets.forEach(function (o, idx) {
          var tx = cx + o[0] * r;
          var tz = cz + o[1] * r;
          var trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.26, 1.3, 6),
            new THREE.MeshStandardMaterial({ color: 0x6B4B34, roughness: 0.9 })
          );
          trunk.position.set(tx, yBase + 0.65, tz);
          var crown = new THREE.Mesh(
            new THREE.DodecahedronGeometry(idx === 0 ? 1.55 : 1.15, 0),
            new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0x3D6B3C : 0x56634C, roughness: 0.85 })
          );
          crown.position.set(tx, yBase + 2.1, tz);
          trees.add(trunk);
          trees.add(crown);
        });
        return trees;
      }

      function disposeGroup() {
        if (!scene || !group) return;
        scene.remove(group);
        group.traverse(function (obj) {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach(function (m) { m.dispose(); });
            else obj.material.dispose();
          }
        });
        group = null;
      }

      this.setAutoRotate = function (enabled) {
        orbit.autoRotate = !!enabled;
      };

      this.resetCamera = function () {
        orbit.theta = 0.85;
        orbit.phi = 0.78;
      };

      this.destroy = function () {
        if (rafId) {
          $window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        activeMount = null;
        disposeGroup();
      };

      this.mount = function (containerId, layoutData, fallbackProp) {
        var self = this;
        var mountEl = $window.document.getElementById(containerId);
        if (!mountEl) return $q.resolve(false);

        return ensureThree().then(function (THREE) {
          activeMount = mountEl;
          var w = mountEl.clientWidth || 640;
          var h = mountEl.clientHeight || 340;

          if (!renderer) {
            scene = new THREE.Scene();
            scene.background = new THREE.Color(0xF5F2EC);
            camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 2500);
            renderer = new THREE.WebGLRenderer({ antialias: true });
            renderer.setPixelRatio(Math.min($window.devicePixelRatio || 1, 2));

            scene.add(new THREE.HemisphereLight(0xFFFFFF, 0x8A7F70, 0.95));
            var sun = new THREE.DirectionalLight(0xFFF6E6, 1.0);
            sun.position.set(60, 120, 50);
            scene.add(sun);

            var dragging = false;
            var px = 0;
            var py = 0;
            renderer.domElement.addEventListener('pointerdown', function (e) {
              dragging = true;
              px = e.clientX;
              py = e.clientY;
              orbit.autoRotate = false;
            });
            $window.addEventListener('pointermove', function (e) {
              if (!dragging) return;
              orbit.theta -= (e.clientX - px) * 0.008;
              orbit.phi = Math.max(0.22, Math.min(1.42, orbit.phi - (e.clientY - py) * 0.006));
              px = e.clientX;
              py = e.clientY;
            });
            $window.addEventListener('pointerup', function () { dragging = false; });
            renderer.domElement.addEventListener('wheel', function (e) {
              e.preventDefault();
              orbit.radius = Math.max(18, Math.min(340, orbit.radius + e.deltaY * 0.09));
            }, { passive: false });
          }

          if (renderer.domElement.parentNode !== mountEl) {
            mountEl.innerHTML = '';
            mountEl.appendChild(renderer.domElement);
          }
          renderer.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();

          disposeGroup();
          group = new THREE.Group();

          var data = layoutData || {};
          var outer = Array.isArray(data.outerPoints) ? data.outerPoints : [];
          var zones = Array.isArray(data.zones) ? data.zones : [];

          // Fallback rectangle from prop dimensions if no polygon dots drawn yet
          if (outer.length < 3 && fallbackProp) {
            var pLat = Number(fallbackProp.lat) || 20.7204;
            var pLng = Number(fallbackProp.lng) || 78.5736;
            var widthFt = Number(fallbackProp.width_ft) || 120;
            var lengthFt = Number(fallbackProp.length_ft) || 160;
            var dLat = ((lengthFt * 0.3048) / 2) / 111320;
            var dLng = ((widthFt * 0.3048) / 2) / (111320 * Math.max(0.2, Math.cos(pLat * Math.PI / 180)));
            outer = [
              [pLat - dLat, pLng - dLng],
              [pLat - dLat, pLng + dLng],
              [pLat + dLat, pLng + dLng],
              [pLat + dLat, pLng - dLng]
            ];
          }

          var allPts = outer.slice();
          zones.forEach(function (z) {
            if (Array.isArray(z.points)) allPts = allPts.concat(z.points);
          });
          var origin = computeCenter(allPts);

          var outerMeters = projectPointsToMeters(outer, origin.lat, origin.lng);
          var maxExtent = 25;
          outerMeters.forEach(function (p) {
            var d = Math.hypot(p.x, p.z);
            if (d > maxExtent) maxExtent = d;
          });
          zones.forEach(function (z) {
            projectPointsToMeters(z.points, origin.lat, origin.lng).forEach(function (p) {
              var d = Math.hypot(p.x, p.z);
              if (d > maxExtent) maxExtent = d;
            });
          });

          // Ground grid
          var gridSize = Math.max(80, Math.ceil(maxExtent * 3.4));
          var grid = new THREE.GridHelper(gridSize, 16, 0xC8C0B2, 0xDFD9CE);
          grid.position.y = -0.05;
          group.add(grid);

          // Outer boundary base pad
          if (outerMeters.length >= 3) {
            var baseColor = data.outerColor || '#DDD4C3';
            var baseMesh = makeExtrudedPolygon(THREE, outerMeters, CATEGORY_HEIGHTS.boundary, baseColor, 0, 0.94);
            if (baseMesh) group.add(baseMesh);
          }

          // Extrude each drawn zone/amenity with realistic architectural height
          zones.forEach(function (z) {
            var zm = projectPointsToMeters(z.points, origin.lat, origin.lng);
            if (zm.length < 3) return;
            var cat = z.category || 'plot';
            var hVal = CATEGORY_HEIGHTS[cat] || CATEGORY_HEIGHTS.custom;
            var yOff = cat === 'road' ? 0.28 : 0.3;
            var zoneColor = z.color || (cat === 'park' ? '#56634C' : (cat === 'road' ? '#3A3A3A' : '#B23C27'));
            var zoneMesh = makeExtrudedPolygon(THREE, zm, hVal, zoneColor, yOff, 0.95);
            if (zoneMesh) group.add(zoneMesh);
            if (cat === 'park') {
              var parkTrees = addTreesForPark(THREE, zm, yOff + hVal);
              if (parkTrees) group.add(parkTrees);
            }
          });

          scene.add(group);
          orbit.radius = Math.max(32, Math.min(260, maxExtent * 2.45));
          orbit.theta = 0.85;
          orbit.phi = 0.82;
          orbit.autoRotate = true;

          if (!rafId) {
            var animate = function () {
              rafId = $window.requestAnimationFrame(animate);
              if (!activeMount || !activeMount.offsetParent) return;
              if (orbit.autoRotate) orbit.theta += 0.004;
              camera.position.set(
                orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta),
                orbit.radius * Math.cos(orbit.phi),
                orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta)
              );
              camera.lookAt(0, 1.2, 0);
              renderer.render(scene, camera);
            };
            animate();
          }

          return self;
        });
      };
    }]);
})();
