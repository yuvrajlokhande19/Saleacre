(function () {
  'use strict';

  angular.module('saleacre.controllers')
    .controller('AdminCtrl', ['$scope', '$window', '$timeout', 'SupabaseService', 'PropertyService', 'MapService', 'Layout3DService', function ($scope, $window, $timeout, SupabaseService, PropertyService, MapService, Layout3DService) {
      var vm = this;
      var charts = {};

      vm.activeTab = 'overview'; // 'overview' | 'properties' | 'brokers' | 'offers'
      vm.users = [];
      vm.loadingUsers = false;
      vm.usersError = null;
      vm.busyId = null;
      vm.inspectProp = null;
      vm.emailDraft = {
        to: '',
        subject: 'Update from SaleAcre Wardha',
        template: 'approved'
      };

      vm.inspectView = 'photo'; // 'photo' | 'blueprint' | '3d'

      vm.openInspect = function (prop) {
        vm.inspectProp = prop;
        vm.inspectView = 'photo';
      };
      vm.setInspectView = function (v) {
        vm.inspectView = v;
        if (v === 'blueprint' && vm.inspectProp) {
          Layout3DService.destroy();
          $timeout(function () {
            MapService.initBlueprintMap('admin-inspect-blueprint', vm.inspectProp, vm.inspectProp.layout_data, 'satellite');
          }, 140);
        } else if (v === '3d' && vm.inspectProp) {
          MapService.destroyBlueprintMap();
          $timeout(function () {
            Layout3DService.mount('admin-inspect-3d', vm.inspectProp.layout_data, vm.inspectProp);
          }, 140);
        } else {
          Layout3DService.destroy();
          MapService.destroyBlueprintMap();
        }
      };
      vm.closeInspect = function () {
        MapService.destroyBlueprintMap();
        Layout3DService.destroy();
        vm.inspectProp = null;
      };
      vm.setReviewPriority = function (prop, priority) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.moderateProperty(prop.id, { review_priority: priority })
          .then(function (updated) {
            vm.busyId = null;
            prop.review_priority = updated.review_priority;
            if (main) main.notify('Priority updated to ' + priority.toUpperCase() + '.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Priority update failed.', 'error');
          });
      };
      vm.sortedProperties = function (list) {
        var rankStatus = { pending: 3, approved: 2, rejected: 1, sold: 0 };
        var rankPrio = { urgent: 3, high: 2, normal: 1 };
        return (list || []).slice().sort(function (a, b) {
          var sd = (rankStatus[b.status] || 0) - (rankStatus[a.status] || 0);
          if (sd !== 0) return sd;
          var lb = b.is_layout ? 1 : 0;
          var la = a.is_layout ? 1 : 0;
          if (lb !== la) return lb - la;
          return (rankPrio[b.review_priority] || 1) - (rankPrio[a.review_priority] || 1);
        });
      };

      vm.listerListingCount = function (prop) {
        var main = getMainCtrl();
        if (!main || !prop) return 0;
        var name = (prop.lister_name || '').toLowerCase();
        var owner = prop.owner_id;
        return (main.properties || []).filter(function (p) {
          return (owner && p.owner_id === owner) || (name && (p.lister_name || '').toLowerCase() === name);
        }).length;
      };

      function downloadCsv(filename, rows) {
        var headerMeta = [
          '"SaleAcre — Wardha & Maharashtra Real Estate Registry"',
          '"Generated: ' + new Date().toISOString() + '"'
        ].join('\n') + '\n\n';
        var csv = headerMeta + rows.map(function (r) {
          return r.map(function (cell) {
            return '"' + String(cell == null ? '' : cell).replace(/"/g, '""') + '"';
          }).join(',');
        }).join('\n');
        var blob = new $window.Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var url = $window.URL.createObjectURL(blob);
        var a = $window.document.createElement('a');
        a.href = url;
        a.download = filename;
        $window.document.body.appendChild(a);
        a.click();
        $window.document.body.removeChild(a);
        $window.setTimeout(function () { $window.URL.revokeObjectURL(url); }, 1000);
      }

      vm.exportPropertiesCsv = function () {
        var main = getMainCtrl();
        var props = (main && main.properties) || [];
        var rows = [['ID', 'Title', 'Type', 'City', 'Locality', 'Price (Cr)', 'Sq.Ft', 'Acres', 'Dimensions', 'Lister', 'Status']];
        props.forEach(function (p) {
          rows.push([p.id, p.title, p.typology, p.city, p.location_name, p.price_cr, p.sqft, p.acres, p.dimension_label || '', p.lister_name || '', p.status]);
        });
        downloadCsv('saleacre-properties-' + new Date().toISOString().slice(0, 10) + '.csv', rows);
        if (main) main.notify('Exported ' + props.length + ' properties to CSV.', 'success');
      };

      vm.exportUsersCsv = function () {
        var main = getMainCtrl();
        var rows = [['ID', 'Name', 'Email', 'Role', 'Phone', 'City', 'Verified', 'Created At']];
        (vm.users || []).forEach(function (u) {
          rows.push([u.id, u.full_name, u.email, u.role, u.phone || '', u.city || '', u.broker_verified ? 'Yes' : 'No', u.created_at || '']);
        });
        downloadCsv('saleacre-users-' + new Date().toISOString().slice(0, 10) + '.csv', rows);
        if (main) main.notify('Exported ' + vm.users.length + ' users to CSV.', 'success');
      };

      vm.generateAiEmail = function (targetType) {
        var editor = $window.document.getElementById('sa-email-editor');
        var recipient = (vm.emailDraft.to || 'Valued Member').split('@')[0];
        var t = targetType || vm.emailDraft.template || 'approved';
        var subjects = {
          approved: 'Your property listing is now LIVE on SaleAcre',
          membership: 'Unlock direct owner contacts — SaleAcre Pro Membership',
          match: 'New Wardha & Vidarbha listings matching your search',
          followup: 'Quick check-in from SaleAcre Team'
        };
        var bodies = {
          approved: 'Namaste ' + recipient + ',<br><br>Great news! Your property listing has been reviewed and <strong>approved</strong> on SaleAcre. Buyers across Wardha and Vidarbha can now discover it on Explore and Map View.<br><br>Keep your contact phone active for incoming enquiries.<br><br>Warm regards,<br><strong>SaleAcre Team · Wardha</strong>',
          membership: 'Namaste ' + recipient + ',<br><br>We noticed you recently explored 5+ properties on SaleAcre! Upgrade to <strong>SaleAcre Pro Membership</strong> for unlimited direct owner phone numbers, priority Wardha plot alerts, and legal document checklists.<br><br>Reply to this email to activate your plan.<br><br>Warm regards,<br><strong>SaleAcre Team · Wardha</strong>',
          match: 'Namaste ' + recipient + ',<br><br>We added fresh verified plots, homes, and farmland around <strong>Wardha, Sawangi Meghe, and Nagpur Road</strong> matching your recent activity. Visit SaleAcre to compare 2D plot sizes and live map locations.<br><br>Warm regards,<br><strong>SaleAcre Team · Wardha</strong>',
          followup: 'Namaste ' + recipient + ',<br><br>Thank you for exploring properties on SaleAcre. Let us know if you would like a free shortlist or site visit coordination in Wardha or Vidarbha.<br><br>Warm regards,<br><strong>SaleAcre Team · Wardha</strong>'
        };
        vm.emailDraft.subject = subjects[t] || subjects.followup;
        if (editor) editor.innerHTML = bodies[t] || bodies.followup;
      };

      vm.copyEmailDraft = function () {
        var main = getMainCtrl();
        var editor = $window.document.getElementById('sa-email-editor');
        var text = editor ? editor.innerText : '';
        if ($window.navigator && $window.navigator.clipboard) {
          $window.navigator.clipboard.writeText(text).then(function () {
            if (main) $scope.$applyAsync(function () { main.notify('Email draft copied to clipboard.', 'success'); });
          });
        }
      };

      vm.openMailClient = function () {
        var editor = $window.document.getElementById('sa-email-editor');
        var body = editor ? editor.innerText : '';
        var href = 'mailto:' + encodeURIComponent(vm.emailDraft.to || '') +
          '?subject=' + encodeURIComponent(vm.emailDraft.subject || 'SaleAcre Update') +
          '&body=' + encodeURIComponent(body);
        $window.location.href = href;
      };

      vm.newBroker = {
        full_name: '',
        agency_name: '',
        rera_license: '',
        city: 'Mumbai',
        commission_rate_pct: 1.75,
        avg_rate_sqft: 22000,
        total_volume_cr: 25.0,
        properties_managed: 4,
        closed_deals: 6,
        specialtiesText: 'Luxury Villas, RERA Audit, Escrow Support',
        bio: ''
      };
      vm.brokerSaving = false;

      function getMainCtrl() {
        return $scope.$parent && $scope.$parent.main ? $scope.$parent.main : null;
      }

      vm.setTab = function (tab) {
        vm.activeTab = tab;
        if (tab === 'overview') {
          $timeout(function () { vm.renderAnalyticsCharts(); }, 80);
        }
      };

      vm.renderAnalyticsCharts = function () {
        var Chart = $window.Chart;
        var doc = $window.document;
        if (!Chart || !doc) return;
        var main = getMainCtrl();
        var props = (main && main.properties) || [];
        var brokers = (main && main.brokers) || [];
        var isDark = !!(main && main.resolvedDark);
        var textColor = isDark ? '#DCE8F0' : '#0F3957';
        var gridColor = isDark ? 'rgba(167,208,222,0.12)' : 'rgba(15,57,87,0.08)';

        function destroyChart(key) {
          if (charts[key] && typeof charts[key].destroy === 'function') {
            charts[key].destroy();
            charts[key] = null;
          }
        }

        // 1. Portfolio Value by Typology (Doughnut)
        var typeEl = doc.getElementById('chart-typology');
        if (typeEl) {
          destroyChart('typology');
          var typeTotals = { villa: 0, tower: 0, estate: 0, commercial: 0 };
          props.forEach(function (p) {
            var k = p.typology || 'villa';
            typeTotals[k] = (typeTotals[k] || 0) + (Number(p.price_cr) || 0);
          });
          charts.typology = new Chart(typeEl.getContext('2d'), {
            type: 'doughnut',
            data: {
              labels: ['Villas', 'Penthouses', 'Acreage', 'Commercial'],
              datasets: [{
                data: [typeTotals.villa, typeTotals.tower, typeTotals.estate, typeTotals.commercial],
                backgroundColor: ['#0F3957', '#C84B28', '#5BA1B8', '#C7B494'],
                borderWidth: 2,
                borderColor: isDark ? '#112436' : '#FFFFFF',
                hoverOffset: 8
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '64%',
              plugins: {
                legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, padding: 12, font: { family: 'Plus Jakarta Sans', size: 11 } } }
              }
            }
          });
        }

        // 2. Broker Deal Volume (Bar)
        var brokerEl = doc.getElementById('chart-brokers');
        if (brokerEl && brokers.length > 0) {
          destroyChart('brokers');
          charts.brokers = new Chart(brokerEl.getContext('2d'), {
            type: 'bar',
            data: {
              labels: brokers.map(function (b) { return (b.full_name || '').split(' ')[0]; }),
              datasets: [{
                label: 'Deal Volume (₹ Cr)',
                data: brokers.map(function (b) { return Number(b.total_volume_cr) || 0; }),
                backgroundColor: ['#0F3957', '#C84B28', '#5BA1B8', '#C7B494'],
                borderRadius: 12,
                borderSkipped: false
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: textColor }, grid: { display: false } },
                y: { ticks: { color: textColor }, grid: { color: gridColor } }
              }
            }
          });
        }

        // 3. City Rate / Sq.Ft Benchmark (Horizontal Bar)
        var cityEl = doc.getElementById('chart-city-rates');
        if (cityEl && props.length > 0) {
          destroyChart('cityRates');
          var cityMap = {};
          props.forEach(function (p) {
            var c = p.city || 'Other';
            var rate = vm.ratePerSqft(p);
            if (!cityMap[c]) cityMap[c] = { sum: 0, count: 0 };
            cityMap[c].sum += rate;
            cityMap[c].count += 1;
          });
          var cities = Object.keys(cityMap);
          var avgRates = cities.map(function (c) { return Math.round(cityMap[c].sum / cityMap[c].count); });
          charts.cityRates = new Chart(cityEl.getContext('2d'), {
            type: 'bar',
            data: {
              labels: cities,
              datasets: [{
                label: 'Avg Rate (₹/sq.ft)',
                data: avgRates,
                backgroundColor: 'rgba(15, 57, 87, 0.82)',
                hoverBackgroundColor: '#C84B28',
                borderRadius: 10,
                borderSkipped: false
              }]
            },
            options: {
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: textColor }, grid: { color: gridColor } },
                y: { ticks: { color: textColor }, grid: { display: false } }
              }
            }
          });
        }
      };

      vm.loadAdminData = function () {
        var main = getMainCtrl();
        if (!main || !main.profile || main.profile.role !== 'admin') return;
        vm.loadingUsers = true;
        vm.usersError = null;
        Promise.all([
          SupabaseService.listProfilesAdmin(),
          main.loadBrokers(),
          main.loadProperties(true)
        ])
          .then(function (results) {
            vm.users = results[0] || [];
            vm.loadingUsers = false;
            vm.metrics();
            $timeout(function () { vm.renderAnalyticsCharts(); }, 120);
            $scope.$applyAsync();
          })
          .catch(function (err) {
            vm.loadingUsers = false;
            vm.usersError = err && err.message ? err.message : 'Could not load user directory.';
            $scope.$applyAsync();
          });
      };

      vm.summary = {
        totalProperties: 0,
        pendingCount: 0,
        totalPropCr: 0,
        totalBrokerVolumeCr: 0,
        avgCommissionPct: 0,
        avgRateSqft: 0,
        verifiedBrokersCount: 0,
        offersCount: 0,
        offerSumCr: 0
      };

      vm.metrics = function () {
        var main = getMainCtrl();
        var props = (main && main.properties) || [];
        var brokers = (main && main.brokers) || [];
        var inquiries = (main && main.inquiries) || [];

        var totalPropCr = props.reduce(function (s, p) { return s + (Number(p.price_cr) || 0); }, 0);
        var pendingCount = props.filter(function (p) { return p.status === 'pending'; }).length;
        var totalBrokerVolumeCr = brokers.reduce(function (s, b) { return s + (Number(b.total_volume_cr) || 0); }, 0);
        var avgComm = brokers.length
          ? brokers.reduce(function (s, b) { return s + (Number(b.commission_rate_pct) || 0); }, 0) / brokers.length
          : 0;
        var avgRateSqft = brokers.length
          ? brokers.reduce(function (s, b) { return s + (Number(b.avg_rate_sqft) || 0); }, 0) / brokers.length
          : 0;
        var offerSumCr = inquiries.reduce(function (s, q) { return s + (Number(q.offer_cr) || 0); }, 0);

        vm.summary.totalProperties = props.length;
        vm.summary.pendingCount = pendingCount;
        vm.summary.totalPropCr = totalPropCr;
        vm.summary.totalBrokerVolumeCr = totalBrokerVolumeCr;
        vm.summary.avgCommissionPct = avgComm;
        vm.summary.avgRateSqft = Math.round(avgRateSqft);
        vm.summary.verifiedBrokersCount = brokers.filter(function (b) { return b.verified; }).length;
        vm.summary.offersCount = inquiries.length;
        vm.summary.offerSumCr = offerSumCr;
        return vm.summary;
      };

      vm.ratePerSqft = function (prop) {
        if (!prop || !prop.sqft) return 0;
        return Math.round(((Number(prop.price_cr) || 0) * 10000000) / Number(prop.sqft));
      };

      vm.setListingStatus = function (prop, status) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.moderateProperty(prop.id, { status: status })
          .then(function (updated) {
            vm.busyId = null;
            prop.status = updated.status;
            if (main) main.notify('Listing marked as ' + updated.status + '.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Update failed.', 'error');
          });
      };

      vm.savePropertyRates = function (prop) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.moderateProperty(prop.id, {
          price_cr: Number(prop.price_cr),
          acres: Number(prop.acres),
          sqft: Math.round(Number(prop.sqft))
        })
          .then(function (updated) {
            vm.busyId = null;
            prop.price_cr = updated.price_cr;
            prop.acres = updated.acres;
            prop.sqft = updated.sqft;
            if (main) main.notify('Property price & dimensions updated.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Price update failed.', 'error');
          });
      };

      vm.removeProperty = function (prop) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.deleteProperty(prop.id)
          .then(function () {
            vm.busyId = null;
            if (main) {
              main.properties = main.properties.filter(function (p) { return p.id !== prop.id; });
              main.notify('Property deleted from registry.', 'info');
            }
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Delete failed.', 'error');
          });
      };

      vm.toggleFeatured = function (prop) {
        var main = getMainCtrl();
        vm.busyId = prop.id;
        PropertyService.moderateProperty(prop.id, { is_featured: !prop.is_featured })
          .then(function (updated) {
            vm.busyId = null;
            prop.is_featured = updated.is_featured;
            if (main) main.notify('Featured flag updated.', 'info');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Update failed.', 'error');
          });
      };

      vm.saveBrokerRates = function (broker) {
        var main = getMainCtrl();
        vm.busyId = broker.id;
        SupabaseService.upsertBrokerShowcase({
          id: broker.id,
          commission_rate_pct: Number(broker.commission_rate_pct),
          avg_rate_sqft: Math.round(Number(broker.avg_rate_sqft)),
          total_volume_cr: Number(broker.total_volume_cr),
          verified: !!broker.verified
        })
          .then(function (updated) {
            vm.busyId = null;
            angular.extend(broker, updated);
            if (main) main.notify('Broker rates & financials saved.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Broker update failed.', 'error');
          });
      };

      vm.createBrokerProfile = function () {
        var main = getMainCtrl();
        if (!vm.newBroker.full_name || !vm.newBroker.agency_name || !vm.newBroker.rera_license) {
          if (main) main.notify('Enter broker name, agency, and RERA ID.', 'error');
          return;
        }
        vm.brokerSaving = true;
        var specs = String(vm.newBroker.specialtiesText || '')
          .split(',')
          .map(function (s) { return s.trim(); })
          .filter(Boolean);

        SupabaseService.upsertBrokerShowcase({
          full_name: vm.newBroker.full_name.trim(),
          agency_name: vm.newBroker.agency_name.trim(),
          rera_license: vm.newBroker.rera_license.trim(),
          city: vm.newBroker.city.trim(),
          commission_rate_pct: Number(vm.newBroker.commission_rate_pct),
          avg_rate_sqft: Math.round(Number(vm.newBroker.avg_rate_sqft)),
          total_volume_cr: Number(vm.newBroker.total_volume_cr),
          properties_managed: Math.round(Number(vm.newBroker.properties_managed)),
          closed_deals: Math.round(Number(vm.newBroker.closed_deals)),
          specialties: specs,
          bio: vm.newBroker.bio.trim(),
          verified: true,
          is_demo: false
        })
          .then(function (created) {
            vm.brokerSaving = false;
            if (main) {
              main.brokers.unshift(created);
              main.notify('Partner broker added to registry.', 'success');
            }
            vm.newBroker.full_name = '';
            vm.newBroker.agency_name = '';
            vm.newBroker.rera_license = '';
            vm.newBroker.bio = '';
          })
          .catch(function (err) {
            vm.brokerSaving = false;
            if (main) main.notify(err && err.message ? err.message : 'Failed to create broker.', 'error');
          });
      };

      vm.deleteBroker = function (broker) {
        var main = getMainCtrl();
        vm.busyId = broker.id;
        SupabaseService.deleteBrokerShowcase(broker.id)
          .then(function () {
            vm.busyId = null;
            if (main) {
              main.brokers = main.brokers.filter(function (b) { return b.id !== broker.id; });
              main.notify('Broker profile removed.', 'info');
            }
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Delete failed.', 'error');
          });
      };

      vm.setInquiryStatus = function (inq, status) {
        var main = getMainCtrl();
        vm.busyId = inq.id;
        SupabaseService.updateInquiryStatus(inq.id, status)
          .then(function (updated) {
            vm.busyId = null;
            inq.status = updated.status;
            if (main) main.notify('Offer/inquiry updated to ' + updated.status + '.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Inquiry update failed.', 'error');
          });
      };

      vm.verifyBroker = function (user) {
        var main = getMainCtrl();
        vm.busyId = user.id;
        SupabaseService.adminUpdateProfile(user.id, { broker_verified: !user.broker_verified })
          .then(function (updated) {
            vm.busyId = null;
            user.broker_verified = updated.broker_verified;
            if (main) main.notify('Broker verification updated.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Could not update broker status.', 'error');
          });
      };

      vm.changeUserRole = function (user, newRole) {
        var main = getMainCtrl();
        vm.busyId = user.id;
        SupabaseService.adminUpdateProfile(user.id, { role: newRole })
          .then(function (updated) {
            vm.busyId = null;
            user.role = updated.role;
            if (main) main.notify('User role updated to ' + updated.role + '.', 'success');
          })
          .catch(function (err) {
            vm.busyId = null;
            if (main) main.notify(err && err.message ? err.message : 'Role update failed.', 'error');
          });
      };

      $scope.$on('saleacre:viewChanged', function (_e, viewName) {
        if (viewName === 'admin') {
          vm.loadAdminData();
        }
      });
    }]);
})();
