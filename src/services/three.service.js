(function () {
  'use strict';

  /**
   * Optional secondary 3D architectural inspector using Three.js.
   * Never rendered as the primary listing visual; mounted on demand inside
   * the secondary "Additional 3D View" tab of Property Modal.
   */
  angular.module('saleacre.three', ['saleacre.config'])
    .service('ThreeService', ['$window', 'AppConfig', function ($window, AppConfig) {
      var scene = null;
      var camera = null;
      var renderer = null;
      var modelGroup = null;
      var animFrameId = null;
      var theta = 0.72;
      var phi = 0.56;
      var radius = 16;
      var autoRotate = true;
      var cutaway = false;
      var wireframe = false;
      var activeMount = null;

      function disposeModel() {
        if (!scene || !modelGroup) return;
        scene.remove(modelGroup);
        modelGroup.traverse(function (obj) {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        });
        modelGroup = null;
      }

      this.mount = function (containerId, prop, paletteKey) {
        var THREE = $window.THREE;
        var mountEl = $window.document.getElementById(containerId);
        if (!THREE || !mountEl) return false;

        activeMount = mountEl;
        var pal = AppConfig.WADA_PALETTES[paletteKey] || AppConfig.WADA_PALETTES['wada-084'];

        if (!renderer) {
          scene = new THREE.Scene();
          scene.background = new THREE.Color(pal.skyMorning);
          camera = new THREE.PerspectiveCamera(42, (mountEl.clientWidth || 480) / (mountEl.clientHeight || 280), 0.1, 120);
          renderer = new THREE.WebGLRenderer({ antialias: true });
          renderer.setPixelRatio(Math.min($window.devicePixelRatio || 1, 2));
          scene.add(new THREE.HemisphereLight(0xFFFFFF, 0x8A8273, 0.9));
          var dirLight = new THREE.DirectionalLight(0xFFF6E6, 1.05);
          dirLight.position.set(10, 18, 10);
          scene.add(dirLight);
          var ground = new THREE.Mesh(
            new THREE.CylinderGeometry(11, 11, 0.3, 40),
            new THREE.MeshStandardMaterial({ color: pal.ground, roughness: 0.9 })
          );
          ground.position.y = -0.15;
          scene.add(ground);

          var dragging = false;
          var prevX = 0;
          var prevY = 0;
          renderer.domElement.addEventListener('pointerdown', function (e) {
            dragging = true;
            prevX = e.clientX;
            prevY = e.clientY;
            autoRotate = false;
          });
          $window.addEventListener('pointermove', function (e) {
            if (!dragging) return;
            theta -= (e.clientX - prevX) * 0.008;
            phi = Math.max(0.2, Math.min(1.3, phi + (e.clientY - prevY) * 0.006));
            prevX = e.clientX;
            prevY = e.clientY;
          });
          $window.addEventListener('pointerup', function () { dragging = false; });
        }

        if (renderer.domElement.parentNode !== mountEl) {
          mountEl.innerHTML = '';
          mountEl.appendChild(renderer.domElement);
        }
        renderer.setSize(mountEl.clientWidth || 480, mountEl.clientHeight || 280);

        this.buildPropertyMassing(prop, paletteKey);

        if (!animFrameId) {
          var tick = function () {
            animFrameId = $window.requestAnimationFrame(tick);
            if (!activeMount || !activeMount.offsetParent) return;
            if (autoRotate) theta += 0.004;
            camera.position.set(
              radius * Math.sin(phi) * Math.cos(theta),
              radius * Math.cos(phi) + 1.5,
              radius * Math.sin(phi) * Math.sin(theta)
            );
            camera.lookAt(0, 1.8, 0);
            renderer.render(scene, camera);
          };
          tick();
        }
        return true;
      };

      this.buildPropertyMassing = function (prop, paletteKey) {
        var THREE = $window.THREE;
        if (!scene || !THREE || !prop) return;
        disposeModel();

        var pal = AppConfig.WADA_PALETTES[paletteKey] || AppConfig.WADA_PALETTES['wada-084'];
        scene.background = new THREE.Color(pal.skyMorning);

        modelGroup = new THREE.Group();
        var mainMat = new THREE.MeshStandardMaterial({ color: 0xF5F1E8, roughness: 0.72, wireframe: wireframe });
        var accentMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(prop.facade_pigment || pal.accent), roughness: 0.55, wireframe: wireframe });
        var darkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.ink), roughness: 0.6, wireframe: wireframe });

        var offsetLift = cutaway ? 2.1 : 0;
        if (prop.typology === 'tower') {
          for (var i = 0; i < 4; i++) {
            var tier = new THREE.Mesh(new THREE.BoxGeometry(3.6 - i * 0.25, 1.4, 3.6 - i * 0.25), i % 2 === 0 ? mainMat : accentMat);
            tier.position.y = 0.7 + i * (1.42 + (cutaway ? 0.55 : 0));
            modelGroup.add(tier);
          }
        } else if (prop.typology === 'estate') {
          var wingA = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.5, 2.2), mainMat);
          wingA.position.set(0, 0.75, -1.5);
          var wingB = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 4.6), darkMat);
          wingB.position.set(-2.1, 0.75, 0.6);
          var roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 5.2), accentMat);
          roof.position.set(-0.2, 1.7 + offsetLift, 0.1);
          modelGroup.add(wingA, wingB, roof);
        } else {
          var base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 3.8), mainMat);
          base.position.y = 0.9;
          var upper = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.6, 3.2), accentMat);
          upper.position.set(0.6, 2.6 + offsetLift, 0);
          var core = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 2.2), darkMat);
          core.position.set(-1.6, 1.4, 0);
          modelGroup.add(base, upper, core);
        }

        scene.add(modelGroup);
      };

      this.toggleCutaway = function (prop, paletteKey) {
        cutaway = !cutaway;
        this.buildPropertyMassing(prop, paletteKey);
        return cutaway;
      };

      this.toggleWireframe = function (prop, paletteKey) {
        wireframe = !wireframe;
        this.buildPropertyMassing(prop, paletteKey);
        return wireframe;
      };

      this.toggleAutoRotate = function () {
        autoRotate = !autoRotate;
        return autoRotate;
      };
    }]);
})();
