/*
 * Language switch (Spanish / English).
 * Spanish is written directly in the HTML. Translations live in lang/es.json and lang/en.json.
 *   data-i18n="key"                    -> replaces the element's text
 *   data-i18n-attr="alt:key;title:key2" -> replaces attribute values
 * The choice is stored in localStorage.
 * Note: fetch() does not work from file://, so test with a local server.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'lang';
  var DEFAULT_LANG = 'es';
  var SUPPORTED = ['es', 'en'];
  var cache = {};
  var current = DEFAULT_LANG;
  var labels = null;
  var listeners = [];
  var request = 0;

  // Small API for js/members.js and js/events.js.
  window.siteI18n = {
    lang: function () { return current; },
    t: function (key) { return (labels && labels[key]) || key; },
    // Text from data files: a plain string or { "es": "...", "en": "..." }.
    pick: function (value) {
      if (value && typeof value === 'object') {
        return value[current] || value[DEFAULT_LANG] || '';
      }
      return value || '';
    },
    // Calls fn once labels are loaded and again on every language change.
    onChange: function (fn) {
      listeners.push(fn);
      if (labels) { fn(); }
    }
  };

  function notify(dict) {
    labels = dict;
    listeners.forEach(function (fn) { fn(); });
  }

  function getStored() {
    try {
      var value = localStorage.getItem(STORAGE_KEY);
      return SUPPORTED.indexOf(value) !== -1 ? value : null;
    } catch (e) {
      return null;
    }
  }

  function store(lang) {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) {
      /* Storage unavailable: the choice lasts for this page only. */
    }
  }

  function load(lang) {
    if (cache[lang]) {
      return Promise.resolve(cache[lang]);
    }
    return fetch('lang/' + lang + '.json').then(function (response) {
      if (!response.ok) {
        throw new Error('Could not load lang/' + lang + '.json (' + response.status + ')');
      }
      return response.json();
    }).then(function (dict) {
      cache[lang] = dict;
      return dict;
    });
  }

  function apply(dict, lang) {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var value = dict[el.getAttribute('data-i18n')];
      if (typeof value === 'string') {
        el.textContent = value;
      }
    });

    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var parts = pair.split(':');
        var name = (parts[0] || '').trim();
        var key = (parts[1] || '').trim();
        if (name && key && typeof dict[key] === 'string') {
          el.setAttribute(name, dict[key]);
        }
      });
    });

    document.documentElement.setAttribute('lang', lang);
  }

  function setLang(lang) {
    var id = ++request;
    return load(lang).then(function (dict) {
      if (id !== request) { return; } // a newer click won
      apply(dict, lang);
      current = lang;
      store(lang);
      notify(dict);
    }).catch(function (error) {
      // Keep the current text if a translation file cannot be loaded.
      console.warn(error);
      if (!labels && lang !== DEFAULT_LANG) { loadDefault(); }
    });
  }

  // Spanish text is already in the HTML: only the labels for the other scripts are needed.
  function loadDefault() {
    var id = request;
    load(DEFAULT_LANG).then(function (dict) {
      if (id === request) { notify(dict); }
    }).catch(function (error) { console.warn(error); });
  }

  function init() {
    var stored = getStored();
    if (stored && stored !== DEFAULT_LANG) {
      setLang(stored);
    } else {
      loadDefault();
    }

    var button = document.querySelector('[data-lang-toggle]');
    if (button) {
      button.addEventListener('click', function () {
        setLang(current === 'es' ? 'en' : 'es');
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
