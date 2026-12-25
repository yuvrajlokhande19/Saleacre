(function () {
  'use strict';

  angular.module('saleacreApp', [
    'saleacre.config',
    'saleacre.i18n',
    'saleacre.validation',
    'saleacre.cache',
    'saleacre.supabase',
    'saleacre.properties',
    'saleacre.map',
    'saleacre.search',
    'saleacre.catalog',
    'saleacre.landmarks',
    'saleacre.logger',
    'saleacre.layout3d',
    'saleacre.three',
    'saleacre.controllers'
  ]).directive('fileChange', function () {
    return {
      restrict: 'A',
      link: function (scope, element, attrs) {
        element.on('change', function (e) {
          var files = e.target.files;
          scope.$applyAsync(function () {
            scope.$eval(attrs.fileChange, { $files: files });
          });
        });
      }
    };
  });
})();
