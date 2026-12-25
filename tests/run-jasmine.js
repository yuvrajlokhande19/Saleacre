'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM } = require('jsdom');
const Jasmine = require('jasmine');

const dom = new JSDOM('<!DOCTYPE html><html lang="en"><head></head><body></body></html>', {
  url: 'https://yuvrajlokhande19.github.io/Saleacre/',
  runScripts: 'outside-only'
});

const win = dom.window;
win.scrollTo = function () {};
win.supabase = {
  createClient: function () {
    return {
      auth: {
        getSession: function () { return Promise.resolve({ data: { session: null }, error: null }); },
        onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
        signOut: function () { return Promise.resolve({ error: null }); }
      },
      from: function () {
        return {
          select: function () { return this; },
          order: function () { return this; },
          eq: function () { return this; },
          single: function () { return Promise.resolve({ data: null, error: null }); },
          then: function (cb) { return Promise.resolve({ data: [], error: null }).then(cb); }
        };
      }
    };
  }
};

const jasmineRunner = new Jasmine();
const ctx = dom.getInternalVMContext();

win.jasmine = jasmineRunner.jasmine;
['describe', 'xdescribe', 'it', 'xit', 'beforeEach', 'afterEach', 'beforeAll', 'afterAll', 'expect', 'spyOn'].forEach(function (k) {
  ctx[k] = jasmineRunner.env[k].bind(jasmineRunner.env);
});
ctx.jasmine = jasmineRunner.jasmine;

const rootDir = path.resolve(__dirname, '..');

function loadIntoDom(relPath) {
  const fullPath = path.join(rootDir, relPath);
  const code = fs.readFileSync(fullPath, 'utf8');
  vm.runInContext(code, ctx, { filename: fullPath });
}

loadIntoDom('node_modules/angular/angular.js');
loadIntoDom('node_modules/angular-mocks/angular-mocks.js');

// ngMock binds module/inject onto window inside JSDOM
ctx.module = win.angular.mock.module;
ctx.inject = win.angular.mock.inject;

const appFiles = [
  'src/config/app.config.js',
  'src/i18n/translations.js',
  'src/services/validation.service.js',
  'src/services/cache.service.js',
  'src/services/supabase.service.js',
  'src/services/property.service.js',
  'src/services/map.service.js',
  'src/services/search.service.js',
  'src/services/catalog.service.js',
  'src/services/landmarks.service.js',
  'src/services/logger.service.js',
  'src/services/layout3d.service.js',
  'src/services/three.service.js',
  'src/controllers/main.controller.js',
  'src/controllers/explore.controller.js',
  'src/controllers/map.controller.js',
  'src/controllers/sell.controller.js',
  'src/controllers/auth.controller.js',
  'src/controllers/admin.controller.js',
  'src/app.module.js',
  'tests/specs/saleacre.spec.js'
];

appFiles.forEach(loadIntoDom);

jasmineRunner.execute().then(function (result) {
  process.exit(result.overallStatus === 'passed' ? 0 : 1);
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
