/*
 * Renders events from data/events.json.
 *   data-events="latest"                         -> the 3 most recent (home)
 *   data-events="list"                           -> 5 most recent + "See more" (events page)
 *   data-events="series" data-department="..."   -> event series of one department
 *   data-events="calendar"                       -> month calendar of upcoming events
 * An entry with "talks" is a series; an entry without it is a single event.
 */
(function () {
  'use strict';

  var LATEST = 3;
  var FEATURED = 5;
  var i18n = window.siteI18n;
  var series = [];
  var items = []; // every talk or single event, newest first
  // Interface state, kept when the language changes
  var showAll = false;
  var openSeries = {};
  var now = new Date();
  var month = new Date(now.getFullYear(), now.getMonth(), 1);
  var selected = null;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text) { node.textContent = text; }
    return node;
  }

  function locale() {
    return i18n.lang() === 'en' ? 'en-US' : 'es-CO';
  }

  // Local date as YYYY-MM-DD.
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function formatDate(date) {
    var p = date.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function flatten() {
    items = [];
    series.forEach(function (s) {
      var talks = s.talks && s.talks.length ? s.talks : [s];
      talks.forEach(function (talk) { items.push({ talk: talk, series: s }); });
    });
    items.sort(byDate);
  }

  // Newest first; unknown dates last.
  function byDate(a, b) {
    var x = a.talk.date || '';
    var y = b.talk.date || '';
    return x < y ? 1 : x > y ? -1 : 0;
  }

  function flyer(src) {
    var box = el('div', 'event-flyer event-flyer--placeholder');
    box.setAttribute('aria-hidden', 'true');
    box.appendChild(el('span', '', i18n.t('event.flyer')));
    if (src) {
      var img = el('img');
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = function () { img.remove(); };
      img.src = src;
      box.appendChild(img);
    }
    return box;
  }

  function eventCard(item, heading) {
    var talk = item.talk;
    var s = item.series;
    var node = el('article', 'card event-card');
    var body = el('div', 'event-body');
    node.appendChild(flyer(talk.flyer));
    node.appendChild(body);

    var tag = el('a', 'tag', i18n.t('dept.' + s.department + '.short'));
    tag.href = 'department-' + s.department + '.html';
    body.appendChild(tag);
    if (talk !== s) { body.appendChild(el('p', 'event-series', i18n.pick(s.title))); }
    body.appendChild(el(heading, 'event-title', i18n.pick(talk.title)));
    if (talk.speaker) { body.appendChild(el('p', 'event-speaker', talk.speaker)); }

    var meta = el('p', 'event-meta');
    var when = el(talk.date ? 'time' : 'span', '', talk.date ? formatDate(talk.date) : i18n.t('event.dateTbd'));
    if (talk.date) { when.dateTime = talk.date; }
    if (talk.date && talk.time) { when.textContent += ', ' + talk.time; }
    meta.appendChild(when);
    meta.appendChild(el('span', '', '·'));
    meta.appendChild(el('span', '', i18n.pick(talk.place) || i18n.t('event.placeTbd')));
    body.appendChild(meta);

    body.appendChild(el('p', 'event-desc', i18n.pick(talk.description)));
    if (talk.link) {
      var link = el('a', 'event-link', i18n.t('event.link'));
      link.href = talk.link;
      link.target = '_blank';
      link.rel = 'noopener';
      body.appendChild(link);
    }
    return node;
  }

  function grid(list, heading, cls) {
    var node = el('div', 'grid ' + (cls || ''));
    list.forEach(function (item) { node.appendChild(eventCard(item, heading)); });
    return node;
  }

  function renderLatest(box) {
    box.replaceChildren(grid(items.slice(0, LATEST), 'h3'));
  }

  function renderList(box) {
    box.replaceChildren(grid(items.slice(0, FEATURED), 'h3', 'grid--featured'));
    if (items.length <= FEATURED) { return; }
    var rest = grid(items.slice(FEATURED), 'h3', 'grid--rest');
    var wrap = el('p', 'see-more');
    var button = el('button', 'btn btn-primary');
    rest.id = 'more-events';
    button.type = 'button';
    button.setAttribute('aria-controls', rest.id);
    function update() {
      rest.hidden = !showAll;
      button.textContent = i18n.t(showAll ? 'events.less' : 'events.more');
      button.setAttribute('aria-expanded', String(showAll));
    }
    button.addEventListener('click', function () {
      showAll = !showAll;
      update();
    });
    update();
    wrap.appendChild(button);
    box.append(rest, wrap);
  }

  function renderSeries(box) {
    var dept = box.getAttribute('data-department');
    var list = series.filter(function (s) { return s.department === dept; });
    box.replaceChildren();
    if (!list.length) {
      box.appendChild(el('p', 'text-muted', i18n.t('dept.noEvents')));
      return;
    }
    list.forEach(function (s) {
      var details = el('details', 'card series-card');
      var summary = el('summary');
      summary.appendChild(el('h3', '', i18n.pick(s.title)));
      summary.appendChild(el('p', '', i18n.pick(s.description)));
      details.appendChild(summary);
      details.appendChild(grid(items.filter(function (i) { return i.series === s; }), 'h4'));
      details.open = Boolean(openSeries[s.id]);
      details.addEventListener('toggle', function () { openSeries[s.id] = details.open; });
      box.appendChild(details);
    });
  }

  function renderCalendar(box) {
    var today = iso(new Date());
    var upcoming = items.filter(function (i) { return i.talk.date && i.talk.date >= today; });
    var head = el('div', 'cal-head');
    var title = el('h3', 'cal-title');
    var table = el('table', 'cal-table');
    var panel = el('div', 'cal-panel');
    title.setAttribute('aria-live', 'polite');
    panel.setAttribute('aria-live', 'polite');

    function navButton(label, text, step) {
      var b = el('button', 'cal-nav', text);
      b.type = 'button';
      b.setAttribute('aria-label', i18n.t(label));
      b.addEventListener('click', function () {
        month = new Date(month.getFullYear(), month.getMonth() + step, 1);
        selected = null;
        draw();
      });
      return b;
    }

    function on(date) {
      return upcoming.filter(function (i) { return i.talk.date === date; });
    }

    function dayCell(d) {
      var cell = el('td');
      var date = iso(d);
      if (on(date).length) {
        var b = el('button', 'cal-day', String(d.getDate()));
        b.type = 'button';
        b.setAttribute('aria-label', formatDate(date) + ': ' + on(date).map(function (i) { return i18n.pick(i.talk.title); }).join(', '));
        b.setAttribute('aria-pressed', String(date === selected));
        b.addEventListener('click', function () {
          selected = selected === date ? null : date;
          table.querySelectorAll('.cal-day').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b && selected === date)); });
          drawPanel();
        });
        cell.appendChild(b);
      } else {
        cell.textContent = d.getDate();
      }
      if (date === today) {
        cell.className = 'cal-today';
        cell.setAttribute('aria-current', 'date');
      }
      return cell;
    }

    function drawPanel() {
      panel.replaceChildren();
      if (selected) {
        panel.appendChild(grid(on(selected), 'h4'));
      } else {
        panel.appendChild(el('p', 'text-muted', i18n.t(upcoming.length ? 'calendar.hint' : 'calendar.none')));
      }
    }

    function draw() {
      title.textContent = month.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
      var row = el('tr');
      for (var w = 0; w < 7; w++) { // 1 January 2024 was a Monday
        var th = el('th', '', new Date(2024, 0, 1 + w).toLocaleDateString(locale(), { weekday: 'short' }));
        th.scope = 'col';
        row.appendChild(th);
      }
      var thead = el('thead');
      thead.appendChild(row);
      var tbody = el('tbody');
      var lead = (month.getDay() + 6) % 7; // weeks start on Monday
      var days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
      for (var start = 1 - lead; start <= days; start += 7) {
        var tr = el('tr');
        for (var n = start; n < start + 7; n++) {
          tr.appendChild(n < 1 || n > days ? el('td') : dayCell(new Date(month.getFullYear(), month.getMonth(), n)));
        }
        tbody.appendChild(tr);
      }
      table.replaceChildren(thead, tbody);
      drawPanel();
    }

    head.append(navButton('calendar.prev', '‹', -1), title, navButton('calendar.next', '›', 1));
    draw();
    var wrapper = el('div', 'cal-month');
    wrapper.append(head, table);
    box.replaceChildren(wrapper, panel);
  }

  var RENDER = { latest: renderLatest, list: renderList, series: renderSeries, calendar: renderCalendar };

  function render() {
    document.querySelectorAll('[data-events]').forEach(function (box) {
      RENDER[box.getAttribute('data-events')](box);
    });
  }

  fetch('data/events.json').then(function (r) {
    if (!r.ok) { throw new Error('data/events.json: ' + r.status); }
    return r.json();
  }).then(function (json) {
    series = json;
    flatten();
    i18n.onChange(render);
  }).catch(function (error) {
    console.warn(error);
    i18n.onChange(function () {
      document.querySelectorAll('[data-events]').forEach(function (box) {
        box.replaceChildren(el('p', 'text-muted', i18n.t('data.error')));
      });
    });
  });
})();
