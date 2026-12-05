/* ==========================================================================
   Education Management System — System Design Documentation
   Global Navigation, Active State & Portal Filtering Controller
   ========================================================================== */

(function () {
  'use strict';

  function initSidebarToggle() {
    var toggleBtn = document.getElementById('nav-toggle-btn');
    var sidebar = document.getElementById('app-sidebar');
    var backdrop = document.getElementById('sidebar-backdrop');

    if (!toggleBtn || !sidebar || !backdrop) {
      return;
    }

    function setOpen(open) {
      sidebar.classList.toggle('is-open', open);
      backdrop.classList.toggle('is-open', open);
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    toggleBtn.addEventListener('click', function () {
      var isOpen = sidebar.classList.contains('is-open');
      setOpen(!isOpen);
    });

    backdrop.addEventListener('click', function () {
      setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sidebar.classList.contains('is-open')) {
        setOpen(false);
      }
    });
  }

  function highlightActiveLinks() {
    var path = window.location.pathname || '';
    var currentFile = path.split('/').pop() || 'index_diagrams.html';
    if (!currentFile || currentFile.indexOf('.html') === -1) {
      currentFile = 'index_diagrams.html';
    }

    var links = document.querySelectorAll('.app-sidebar a[href], .uc-tabs a[href]');
    for (var i = 0; i < links.length; i++) {
      var link = links[i];
      var href = link.getAttribute('href');
      if (!href) continue;
      var targetFile = href.split('#')[0].split('?')[0];
      if (targetFile === currentFile) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
        var parentGroup = link.closest('.nav-uc-item');
        if (parentGroup) {
          var parentHeader = parentGroup.querySelector('.nav-link');
          if (parentHeader && parentHeader !== link) {
            parentHeader.classList.add('is-parent-active');
          }
        }
      }
    }
  }

  function initPortalFiltering() {
    var searchInput = document.getElementById('portal-search');
    var filterBtns = document.querySelectorAll('[data-diagram-filter]');
    var cards = document.querySelectorAll('[data-portal-card]');
    var visibleCountEl = document.getElementById('visible-diagram-count');
    var emptyState = document.getElementById('portal-empty-state');

    if (!searchInput && filterBtns.length === 0) {
      return;
    }

    var activeType = 'all';

    function applyFilter() {
      var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
      var visibleDiagrams = 0;
      var visibleCards = 0;

      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var searchText = (card.getAttribute('data-search-text') || '').toLowerCase();
        var itemLinks = card.querySelectorAll('[data-diagram-type]');
        var matchesQuery = !query || searchText.indexOf(query) !== -1;

        var matchingItemsInCard = 0;
        for (var j = 0; j < itemLinks.length; j++) {
          var item = itemLinks[j];
          var dType = item.getAttribute('data-diagram-type');
          var itemText = (item.textContent || '').toLowerCase();
          var typeOk = (activeType === 'all') || (dType === activeType);
          var textOk = matchesQuery || (query && itemText.indexOf(query) !== -1);

          if (typeOk && textOk) {
            item.removeAttribute('hidden');
            matchingItemsInCard++;
            visibleDiagrams++;
          } else {
            item.setAttribute('hidden', 'hidden');
          }
        }

        if (matchingItemsInCard > 0) {
          card.removeAttribute('hidden');
          visibleCards++;
        } else {
          card.setAttribute('hidden', 'hidden');
        }
      }

      var sections = document.querySelectorAll('[data-portal-section]');
      for (var s = 0; s < sections.length; s++) {
        var sec = sections[s];
        var openCards = sec.querySelectorAll('[data-portal-card]:not([hidden])');
        if (openCards.length === 0) {
          sec.setAttribute('hidden', 'hidden');
        } else {
          sec.removeAttribute('hidden');
        }
      }

      if (visibleCountEl) {
        visibleCountEl.textContent = String(visibleDiagrams) + (visibleDiagrams === 1 ? ' item' : ' items');
      }

      if (emptyState) {
        if (visibleCards === 0) {
          emptyState.removeAttribute('hidden');
        } else {
          emptyState.setAttribute('hidden', 'hidden');
        }
      }
    }

    if (searchInput) {
      searchInput.addEventListener('input', applyFilter);
      document.addEventListener('keydown', function (e) {
        if (e.key === '/' && document.activeElement !== searchInput) {
          var tag = document.activeElement ? document.activeElement.tagName : '';
          if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
            e.preventDefault();
            searchInput.focus();
          }
        }
      });
    }

    for (var b = 0; b < filterBtns.length; b++) {
      filterBtns[b].addEventListener('click', function (ev) {
        var btn = ev.currentTarget;
        activeType = btn.getAttribute('data-diagram-filter') || 'all';
        for (var k = 0; k < filterBtns.length; k++) {
          var isCurrent = filterBtns[k] === btn;
          filterBtns[k].classList.toggle('is-active', isCurrent);
          filterBtns[k].setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
        }
        applyFilter();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initSidebarToggle();
    highlightActiveLinks();
    initPortalFiltering();
  });
})();
