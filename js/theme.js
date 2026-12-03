/*
 * Light/dark theme switch.
 * Loaded in <head> without defer so the theme is applied before the page paints.
 * First visit follows the system preference; a click stores the choice in localStorage.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'theme';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function getStored() {
    try {
      var value = localStorage.getItem(STORAGE_KEY);
      return value === 'dark' || value === 'light' ? value : null;
    } catch (e) {
      return null;
    }
  }

  function store(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      /* Storage unavailable (private mode, blocked cookies): the choice lasts for this page only. */
    }
  }

  function systemTheme() {
    return media && media.matches ? 'dark' : 'light';
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var button = document.querySelector('[data-theme-toggle]');
    if (button) {
      button.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
  }

  apply(getStored() || systemTheme());

  // Follow system changes until the visitor picks a theme.
  if (media && media.addEventListener) {
    media.addEventListener('change', function () {
      if (!getStored()) {
        apply(systemTheme());
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var button = document.querySelector('[data-theme-toggle]');
    if (!button) {
      return;
    }
    apply(root.getAttribute('data-theme'));
    button.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      store(next);
      apply(next);
    });
  });
})();
