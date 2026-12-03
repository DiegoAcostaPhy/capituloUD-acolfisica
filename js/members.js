/*
 * Renders people from data/members.json.
 *   <div data-members="board|academic|outreach|professional|policy">  -> row of cards
 *   <span data-org="board:president">                                 -> name (organization chart)
 */
(function () {
  'use strict';

  var VISIBLE = 5;
  var i18n = window.siteI18n;
  var data = null;
  var open = {}; // expanded groups, kept when the language changes

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text) { node.textContent = text; }
    return node;
  }

  function group(id) {
    return (id === 'board' ? data.board : data.departments[id]) || [];
  }

  function roleLabel(role) {
    return i18n.t('role.' + role.replace('-', ''));
  }

  function fullName(p) {
    return p.vacant ? i18n.t('role.vacant') : (p.title ? p.title + ' ' : '') + p.name;
  }

  // First name + first surname (third word when there are two given names).
  function initials(name) {
    var w = name.split(/\s+/);
    var second = w.length > 3 ? w[2] : w[w.length - 1];
    return (w[0][0] + (w.length > 1 ? second[0] : '')).toUpperCase();
  }

  // One side of the photo: the fallback stays visible if the image is missing.
  function face(cls, fallback, src) {
    var side = el('span', 'flip-face ' + cls);
    side.appendChild(fallback);
    if (src) {
      var img = el('img');
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = function () { img.remove(); };
      img.src = src;
      side.appendChild(img);
    }
    return side;
  }

  function photo(p) {
    if (p.vacant) {
      var empty = el('div', 'flip flip--vacant', '?');
      empty.setAttribute('aria-hidden', 'true');
      return empty;
    }
    var button = el('button', 'flip');
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', i18n.t('team.flip') + ' ' + p.name);
    var inner = el('span', 'flip-inner');
    inner.appendChild(face('flip-front', el('span', '', initials(p.name)), p.photo));
    inner.appendChild(face('flip-back', el('span', 'flip-silhouette'), p.memoji));
    button.appendChild(inner);
    button.addEventListener('click', function () {
      var flipped = button.getAttribute('aria-pressed') === 'true';
      button.setAttribute('aria-pressed', String(!flipped));
    });
    return button;
  }

  function card(p) {
    var node = el('article', 'card profile-card' + (p.vacant ? ' profile-card--vacant' : ''));
    node.appendChild(photo(p));
    node.appendChild(el('h3', 'profile-name', fullName(p)));
    node.appendChild(el('p', 'profile-role', roleLabel(p.role)));
    if (p.program) { node.appendChild(el('p', 'profile-meta', i18n.pick(p.program))); }
    if (p.bio) { node.appendChild(el('p', 'profile-bio', i18n.pick(p.bio))); }
    return node;
  }

  // The mouse wheel moves the row sideways; at either end the page scrolls as usual.
  function wheelScroll(row) {
    row.addEventListener('wheel', function (e) {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { return; }
      var max = row.scrollWidth - row.clientWidth;
      var canMove = e.deltaY < 0 ? row.scrollLeft > 0 : row.scrollLeft < max - 1;
      if (!canMove) { return; }
      e.preventDefault();
      row.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    }, { passive: false });
  }

  function renderRow(box) {
    var id = box.getAttribute('data-members');
    var cards = group(id).map(card);
    var row = el('div', 'team-scroller');
    row.id = 'team-' + id;
    cards.forEach(function (c) { row.appendChild(c); });
    wheelScroll(row);
    box.replaceChildren(row);
    if (cards.length <= VISIBLE) { return; }

    var button = el('button', 'expand-btn');
    button.type = 'button';
    button.setAttribute('aria-controls', row.id);
    function update() {
      var on = Boolean(open[id]);
      cards.slice(VISIBLE).forEach(function (c) { c.hidden = !on; });
      button.textContent = on ? '−' : '+';
      button.setAttribute('aria-expanded', String(on));
      button.setAttribute('aria-label', i18n.t(on ? 'team.less' : 'team.more'));
      if (!on) { row.scrollLeft = 0; }
    }
    button.addEventListener('click', function () {
      open[id] = !open[id];
      update();
    });
    update();
    box.appendChild(button);
  }

  function renderName(node) {
    var ref = node.getAttribute('data-org').split(':');
    var names = group(ref[0]).filter(function (p) { return p.role === ref[1]; }).map(fullName);
    node.textContent = names.join(', ');
  }

  function render() {
    document.querySelectorAll('[data-members]').forEach(renderRow);
    document.querySelectorAll('[data-org]').forEach(renderName);
  }

  fetch('data/members.json').then(function (r) {
    if (!r.ok) { throw new Error('data/members.json: ' + r.status); }
    return r.json();
  }).then(function (json) {
    data = json;
    i18n.onChange(render);
  }).catch(function (error) {
    console.warn(error);
    i18n.onChange(function () {
      document.querySelectorAll('[data-members]').forEach(function (box) {
        box.replaceChildren(el('p', 'text-muted', i18n.t('data.error')));
      });
    });
  });
})();
