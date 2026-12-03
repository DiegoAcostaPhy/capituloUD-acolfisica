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
    return load(lang).then(function (dict) {
      apply(dict, lang);
      current = lang;
      store(lang);
    }).catch(function (error) {
      // Keep the current text if a translation file cannot be loaded.
      console.warn(error);
    });
  }

  function init() {
    var stored = getStored();
    if (stored && stored !== DEFAULT_LANG) {
      setLang(stored);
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
