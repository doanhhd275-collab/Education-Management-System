/* ==========================================================================
   Education Management System — System Design Documentation
   Interactive SVG Diagram Viewer (Zoom, Fit, Pan, Grid, Fullscreen, Export)
   ========================================================================== */

(function () {
  'use strict';

  var MIN_SCALE = 0.2;
  var MAX_SCALE = 2.5;
  var STEP_SCALE = 0.2;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function getDiagramFilename(defaultExt) {
    var rawPath = window.location.pathname || 'diagram';
    var base = rawPath.split('/').pop().replace(/\.html$/i, '') || 'diagram';
    base = base.replace(/[^a-zA-Z0-9_-]/g, '_');
    return base + '.' + defaultExt;
  }

  function serializeSvg(svg) {
    var clone = svg.cloneNode(true);
    var vb = svg.getAttribute('viewBox');
    var baseW = parseFloat(svg.getAttribute('data-base-width')) || 1200;
    var baseH = parseFloat(svg.getAttribute('data-base-height')) || 700;
    if (vb) {
      var parts = vb.trim().split(/\s+/);
      if (parts.length === 4) {
        baseW = parseFloat(parts[2]) || baseW;
        baseH = parseFloat(parts[3]) || baseH;
      }
    }
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(baseW));
    clone.setAttribute('height', String(baseH));
    clone.removeAttribute('style');

    var serializer = new XMLSerializer();
    return {
      xml: '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone),
      width: baseW,
      height: baseH
    };
  }

  function triggerBlobDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement('a');
    anchor.setAttribute('href', url);
    anchor.setAttribute('download', filename);
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  function initDiagramViewer(card) {
    var viewport = card.querySelector('.diagram-viewport');
    var svg = card.querySelector('.diagram-stage svg');
    if (!viewport || !svg) {
      return;
    }

    var vbAttr = svg.getAttribute('viewBox');
    var baseW = parseFloat(svg.getAttribute('data-base-width')) || parseFloat(svg.getAttribute('width')) || 1200;
    var baseH = parseFloat(svg.getAttribute('data-base-height')) || parseFloat(svg.getAttribute('height')) || 700;
    if (vbAttr) {
      var parts = vbAttr.trim().split(/\s+/);
      if (parts.length === 4) {
        baseW = parseFloat(parts[2]) || baseW;
        baseH = parseFloat(parts[3]) || baseH;
      }
    }
    svg.setAttribute('data-base-width', String(baseW));
    svg.setAttribute('data-base-height', String(baseH));

    var scale = 1;
    var readout = card.querySelector('[data-zoom-readout]');
    var btnZoomIn = card.querySelector('[data-action="zoom-in"]');
    var btnZoomOut = card.querySelector('[data-action="zoom-out"]');
    var btnZoomReset = card.querySelector('[data-action="zoom-reset"]');
    var btnFit = card.querySelector('[data-action="zoom-fit"]');
    var btnGrid = card.querySelector('[data-action="toggle-grid"]');
    var btnFullscreen = card.querySelector('[data-action="fullscreen"]');
    var btnExportSvg = card.querySelector('[data-action="export-svg"]');
    var btnExportPng = card.querySelector('[data-action="export-png"]');

    function applyScale(nextScale, preserveCenter) {
      var prevScale = scale;
      scale = clamp(Math.round(nextScale * 100) / 100, MIN_SCALE, MAX_SCALE);

      var centerRatioX = 0.5;
      var centerRatioY = 0.5;
      if (preserveCenter && viewport.scrollWidth > 0 && viewport.scrollHeight > 0) {
        centerRatioX = (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth;
        centerRatioY = (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight;
      }

      svg.style.width = Math.round(baseW * scale) + 'px';
      svg.style.height = Math.round(baseH * scale) + 'px';

      if (readout) {
        readout.textContent = Math.round(scale * 100) + '%';
      }

      if (preserveCenter && prevScale !== scale) {
        viewport.scrollLeft = Math.max(0, centerRatioX * viewport.scrollWidth - viewport.clientWidth / 2);
        viewport.scrollTop = Math.max(0, centerRatioY * viewport.scrollHeight - viewport.clientHeight / 2);
      }
    }

    function fitToViewport() {
      var pad = window.innerWidth < 768 ? 32 : 56;
      var availW = Math.max(200, viewport.clientWidth - pad);
      var availH = Math.max(200, viewport.clientHeight - pad);
      var ratioW = availW / baseW;
      var ratioH = availH / baseH;
      // For tall sequence diagrams, fit width comfortably if full fit would make text microscopic
      var targetScale = Math.min(ratioW, ratioH);
      if (baseH > baseW * 1.15 && targetScale < 0.65) {
        targetScale = Math.min(ratioW, 1.0);
      }
      applyScale(clamp(targetScale, MIN_SCALE, 1.25), false);
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
    }

    // Initial sizing: fit gently on desktop if slightly wider than container, while keeping >= 78% readability
    var initialAvailW = Math.max(320, viewport.clientWidth - 56);
    if (window.innerWidth >= 1024 && baseW > initialAvailW) {
      var autoScale = clamp(initialAvailW / baseW, 0.78, 1.0);
      applyScale(autoScale, false);
    } else {
      applyScale(1, false);
    }

    if (btnZoomIn) {
      btnZoomIn.addEventListener('click', function () {
        applyScale(scale + STEP_SCALE, true);
      });
    }

    if (btnZoomOut) {
      btnZoomOut.addEventListener('click', function () {
        applyScale(scale - STEP_SCALE, true);
      });
    }

    if (btnZoomReset) {
      btnZoomReset.addEventListener('click', function () {
        applyScale(1, true);
      });
    }

    if (btnFit) {
      btnFit.addEventListener('click', fitToViewport);
    }

    if (btnGrid) {
      btnGrid.addEventListener('click', function () {
        var active = viewport.classList.toggle('has-grid');
        btnGrid.classList.toggle('is-active', active);
        btnGrid.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    // Fullscreen support (Native Fullscreen API + CSS fallback for file:// environments)
    function syncFullscreenState() {
      var isNativeFs = document.fullscreenElement === card;
      var isCssFs = card.classList.contains('is-fullscreen');
      var active = isNativeFs || isCssFs;
      if (btnFullscreen) {
        btnFullscreen.classList.toggle('is-active', active);
        btnFullscreen.textContent = active ? 'Exit Fullscreen' : 'Fullscreen';
      }
    }

    if (btnFullscreen) {
      btnFullscreen.addEventListener('click', function () {
        var isNativeFs = document.fullscreenElement === card;
        var isCssFs = card.classList.contains('is-fullscreen');
        if (isNativeFs) {
          document.exitFullscreen().catch(function () {});
        } else if (isCssFs) {
          card.classList.remove('is-fullscreen');
          document.body.style.overflow = '';
          syncFullscreenState();
        } else if (card.requestFullscreen) {
          card.requestFullscreen().then(function () {
            syncFullscreenState();
          }).catch(function () {
            card.classList.add('is-fullscreen');
            document.body.style.overflow = 'hidden';
            syncFullscreenState();
          });
        } else {
          card.classList.add('is-fullscreen');
          document.body.style.overflow = 'hidden';
          syncFullscreenState();
        }
      });

      document.addEventListener('fullscreenchange', syncFullscreenState);
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && card.classList.contains('is-fullscreen')) {
          card.classList.remove('is-fullscreen');
          document.body.style.overflow = '';
          syncFullscreenState();
        }
      });
    }

    // Ctrl / Cmd + Wheel Zoom
    viewport.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        var delta = e.deltaY < 0 ? 0.1 : -0.1;
        applyScale(scale + delta, true);
      }
    }, { passive: false });

    // Drag-to-pan inside viewport
    var isDragging = false;
    var startX = 0;
    var startY = 0;
    var startScrollLeft = 0;
    var startScrollTop = 0;

    viewport.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startScrollLeft = viewport.scrollLeft;
      startScrollTop = viewport.scrollTop;
      viewport.classList.add('is-panning');
    });

    window.addEventListener('mousemove', function (e) {
      if (!isDragging) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      viewport.scrollLeft = startScrollLeft - dx;
      viewport.scrollTop = startScrollTop - dy;
    });

    window.addEventListener('mouseup', function () {
      if (!isDragging) return;
      isDragging = false;
      viewport.classList.remove('is-panning');
    });

    // Export standalone SVG
    if (btnExportSvg) {
      btnExportSvg.addEventListener('click', function () {
        var exported = serializeSvg(svg);
        var blob = new Blob([exported.xml], { type: 'image/svg+xml;charset=utf-8' });
        triggerBlobDownload(blob, getDiagramFilename('svg'));
      });
    }

    // Export high-resolution 2x PNG
    if (btnExportPng) {
      btnExportPng.addEventListener('click', function () {
        var exported = serializeSvg(svg);
        var svgBlob = new Blob([exported.xml], { type: 'image/svg+xml;charset=utf-8' });
        var url = URL.createObjectURL(svgBlob);
        var img = new Image();
        img.onload = function () {
          var dpr = 2;
          var canvas = document.createElement('canvas');
          canvas.width = Math.round(exported.width * dpr);
          canvas.height = Math.round(exported.height * dpr);
          var ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(function (pngBlob) {
              if (pngBlob) {
                triggerBlobDownload(pngBlob, getDiagramFilename('png'));
              }
            }, 'image/png');
          }
          URL.revokeObjectURL(url);
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
        };
        img.src = url;
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var cards = document.querySelectorAll('.diagram-card');
    for (var i = 0; i < cards.length; i++) {
      initDiagramViewer(cards[i]);
    }
  });
})();
