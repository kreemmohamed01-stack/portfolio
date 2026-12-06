/* Pricing page (story layout). Renders categories, packages, the live
   product / AI-agent calculator and the comparison table from
   PRICING_DATA; orders are copied for an Instagram DM. */
(function () {
  var D = typeof PRICING_DATA !== 'undefined' ? PRICING_DATA : window.PRICING_DATA;
  if (!D) return;
  var CATS = [
    { key: 'websites', label: 'Websites', short: 'Stores & brand websites' },
    { key: 'dashboards', label: 'Dashboards', short: 'Admin panels for your business' },
    { key: 'ai', label: 'AI Agents', short: 'Assistants that sell 24/7' }
  ];
  var current = 'websites';
  var state = {}; // per plan: { extra: n, ai: bool }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  /* Prices are set in EGP; other currencies are approximate conversions. */
  var RATES = { EGP: 1, AED: 13.5, SAR: 13.2, USD: 49.5, EUR: 53 }; // EGP per 1 unit
  var cur = 'EGP';
  try { if (RATES[localStorage.getItem('ps-cur')]) cur = localStorage.getItem('ps-cur'); } catch (e) {}
  function conv(n) {
    if (cur === 'EGP') return n;
    var v = n / RATES[cur], step = v >= 1000 ? 50 : 5;
    return Math.round(v / step) * step;
  }
  function amt(n) { return fmt(conv(n)); }
  function money(n) { return (cur === 'EGP' ? '' : '~') + amt(n) + ' ' + cur; }
  function convText(h) {
    return cur === 'EGP' ? h : String(h).replace(/(\d[\d,]*)(\s*\/\s*(\d[\d,]*))?\s*EGP/g, function (m, a, b, c) {
      return '~' + amt(+a.replace(/,/g, '')) + (c ? ' / ~' + amt(+c.replace(/,/g, '')) : '') + ' ' + cur;
    });
  }
  function strip(h) { var d = document.createElement('div'); d.innerHTML = h; return d.textContent; }
  function minPrice(cat) {
    var ps = D[cat].plans.map(function (p) { return p.configurable ? p.basePrice : p.price; }).filter(function (x) { return x; });
    return Math.min.apply(null, ps);
  }
  function total(plan) {
    var st = state[plan.id] || { extra: 0, ai: false, host: false };
    var hostAdd = plan.hostingUpgrade && st.host ? plan.hostingUpgrade : 0;
    if (!plan.configurable) return plan.price === null ? null : plan.price + hostAdd;
    return plan.basePrice + st.extra * plan.productStepPrice + (st.ai ? plan.aiAgent.price : 0) + hostAdd;
  }
  var IG = 'https://ig.me/m/kreemaly.dev';
  function orderText(cat, plan) {
    var lines = ['Hi Kreem! I\'d like to order:', '', '• ' + CATS.filter(function (c) { return c.key === cat; })[0].label + ' — ' + plan.name + ' package'];
    if (plan.configurable) {
      var st = state[plan.id] || { extra: 0, ai: false };
      lines.push('• Products: ' + fmt(plan.baseProducts + st.extra * plan.productStep));
      if (st.ai) lines.push('• + ' + strip(plan.aiAgent.label));
    }
    if (plan.hostingUpgrade) {
      var hs = state[plan.id] || {};
      lines.push('• Hosting: ' + (hs.host ? 'Pro (up to 2,000 visitors/day) — renewal 4,500 EGP/year' : 'Standard (300–400 visitors/day) — renewal 3,000 EGP/year'));
    }
    if (plan.price === null && !plan.configurable) lines.push('', 'I\'d like a custom quote.');
    else lines.push('', 'Total: ' + fmt(total(plan)) + ' EGP' + (cur === 'EGP' ? '' : ' (' + money(total(plan)) + ')'));
    return lines.join('\n');
  }
  // Instagram can't prefill a DM, so copy the order and tell the visitor to paste it
  function toast(msg) {
    var t = document.querySelector('.ps-toast');
    if (!t) { t = document.createElement('div'); t.className = 'ps-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('on'); }, 4200);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('.ps-order'); if (!a) return;
    var art = a.closest('.ps-plan'), plan = find(art.dataset.plan), text = orderText(current, plan);
    var done = function () { toast('Order copied — paste it in the Instagram chat'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
      else { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); }
    } catch (err) { done(); }
  });

  /* ---------- categories (services-style list) ---------- */
  var list = document.getElementById('svcList');
  CATS.forEach(function (c, i) {
    var li = document.createElement('li');
    li.innerHTML = '<button type="button" class="ps-svc" data-cat="' + c.key + '">' +
      '<span class="ps-svc-num">' + pad(i + 1) + '</span>' +
      '<span class="ps-svc-name">' + c.label + '</span>' +
      '<span class="ps-svc-meta"><em>' + c.short + '</em><b data-min="' + c.key + '">from ' + money(minPrice(c.key)) + '</b></span>' +
      '</button>';
    list.appendChild(li);
  });
  function showImg(cat) {
    document.querySelectorAll('[data-svc-img]').forEach(function (im) { im.classList.toggle('is-on', im.dataset.svcImg === cat); });
  }
  list.addEventListener('pointerover', function (e) { var b = e.target.closest('.ps-svc'); if (b) showImg(b.dataset.cat); });
  list.addEventListener('pointerleave', function () { showImg(current); });
  list.addEventListener('click', function (e) {
    var b = e.target.closest('.ps-svc'); if (!b) return;
    select(b.dataset.cat);
    var plans = document.getElementById('plans');
    if (window.__lenis) window.__lenis.scrollTo(plans, { offset: -40 });
    else plans.scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------- tabs ---------- */
  var tabs = document.getElementById('psTabs');
  CATS.forEach(function (c) {
    var t = document.createElement('button');
    t.type = 'button'; t.className = 'ps-tab'; t.setAttribute('role', 'tab'); t.dataset.cat = c.key; t.textContent = c.label;
    t.addEventListener('click', function () { select(c.key); });
    tabs.appendChild(t);
  });

  /* ---------- plans ---------- */
  var planList = document.getElementById('planList');
  var check = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  function planHTML(cat, plan, i) {
    var price;
    if (plan.configurable) price = '<span class="ps-price-num" data-total>' + amt(total(plan)) + '</span><span class="ps-cur">' + cur + '</span>';
    else if (plan.price === null) price = '<span class="ps-price-num ps-talk">' + (plan.priceLabel || 'Let\'s Talk') + '</span>';
    else price = '<span class="ps-price-num"' + (plan.hostingUpgrade ? ' data-total' : '') + '>' + amt(total(plan)) + '</span><span class="ps-cur">' + cur + '</span>';
    var calc = '';
    if (plan.hostingUpgrade && !state[plan.id]) state[plan.id] = { extra: 0, ai: false, host: false };
    if (plan.configurable) {
      var st = state[plan.id] || (state[plan.id] = { extra: 0, ai: false });
      calc = '<div class="ps-calc">' +
        '<div class="ps-calc-row"><span>Products</span>' +
          '<div class="ps-step"><button type="button" data-step="-1" aria-label="Fewer products">&minus;</button>' +
          '<b data-products>' + fmt(plan.baseProducts + st.extra * plan.productStep) + '</b>' +
          '<button type="button" data-step="1" aria-label="More products">+</button></div></div>' +
        '<p class="ps-calc-note">' + plan.baseProducts + ' included &middot; +' + money(plan.productStepPrice) + ' per ' + plan.productStep + ' more</p>' +
        '<label class="ps-ai"><input type="checkbox" data-ai' + (st.ai ? ' checked' : '') + '><span class="ps-ai-box" aria-hidden="true"></span>' +
          '<span><b>Add AI Agent &middot; +' + money(plan.aiAgent.price) + '</b><small>' + plan.aiAgent.desc + '</small></span></label>' +
        '</div>';
    }
    if (plan.hostingUpgrade) {
      var hst = state[plan.id];
      calc += '<div class="ps-calc ps-host"><label class="ps-ai"><input type="checkbox" data-host' + (hst.host ? ' checked' : '') + '><span class="ps-ai-box" aria-hidden="true"></span>' +
        '<span><b>Pro hosting &middot; +' + money(plan.hostingUpgrade) + '</b><small>Up to 2,000 visitors/day (~70,000/month), lots of photos &amp; videos. Renewal ' + money(4500) + '/year instead of ' + money(3000) + '.</small></span></label>' +
        '<p class="ps-calc-note">Price includes domain + Standard hosting for 1 year (300&ndash;400 visitors/day, ~10,000/month).</p></div>';
    }
    return '<article class="ps-plan' + (plan.highlight ? ' is-featured' : '') + '" data-plan="' + plan.id + '" data-r>' +
      '<div class="ps-plan-id"><span class="ps-plan-num">' + pad(i + 1) + '</span>' +
        (plan.tag ? '<span class="ps-tag">' + plan.tag + '</span>' : '') +
        '<h3 class="ps-plan-name">' + plan.name + '</h3><p class="ps-blurb">' + plan.blurb + '</p></div>' +
      '<ul class="ps-feats">' + plan.features.map(function (f) { return '<li>' + check + '<span>' + convText(f) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="ps-buy"><div class="ps-price">' + price + '</div>' + calc +
        '<a class="btn ' + (plan.highlight ? 'btn-white' : '') + ' ps-order" target="_blank" rel="noopener noreferrer" href="' + IG + '">' +
        (plan.price === null && !plan.configurable ? 'Request a quote' : 'Order on Instagram') +
        ' <svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg></a></div>' +
      '</article>';
  }
  function renderPlans(cat) {
    var d = D[cat];
    document.getElementById('plansKicker').innerHTML = d.eyebrow;
    document.getElementById('plansTitle').innerHTML = d.sectionTitle;
    document.getElementById('plansNotes').innerHTML = (d.commonNotes || []).map(function (n) { return '<li>' + check + '<span>' + convText(n) + '</span></li>'; }).join('');
    planList.innerHTML = d.plans.map(function (p, i) { return planHTML(cat, p, i); }).join('');
    planList.querySelectorAll('[data-r]').forEach(function (el, i) {
      el.style.setProperty('--d', (i * 0.08) + 's');
      requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('in'); }); });
    });
  }
  planList.addEventListener('click', function (e) {
    var b = e.target.closest('[data-step]'); if (!b) return;
    var art = b.closest('.ps-plan'), plan = find(art.dataset.plan), st = state[plan.id];
    st.extra = Math.max(0, Math.min(40, st.extra + (+b.dataset.step)));
    refresh(art, plan);
  });
  planList.addEventListener('change', function (e) {
    var isHost = e.target.matches('[data-host]');
    if (!isHost && !e.target.matches('[data-ai]')) return;
    var art = e.target.closest('.ps-plan'), plan = find(art.dataset.plan);
    state[plan.id][isHost ? 'host' : 'ai'] = e.target.checked;
    refresh(art, plan);
  });
  function find(id) { return D[current].plans.filter(function (p) { return p.id === id; })[0]; }
  function refresh(art, plan) {
    var st = state[plan.id];
    var pr = art.querySelector('[data-products]');
    if (pr) pr.textContent = fmt(plan.baseProducts + st.extra * plan.productStep);
    var t = art.querySelector('[data-total]');
    t.textContent = amt(total(plan));
    t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump');
  }

  /* ---------- comparison ---------- */
  function renderCompare(cat) {
    var c = D[cat].compare, tbl = document.getElementById('compareTable');
    var cell = function (v) { return v === true ? '<span class="ps-yes" aria-label="Included">' + check + '</span>' : v === false ? '<span class="ps-no" aria-label="Not included">&mdash;</span>' : v; };
    tbl.innerHTML = '<thead><tr>' + c.headers.map(function (h) { return '<th scope="col">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      c.rows.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th>' + r.slice(1).map(function (v) { return '<td>' + convText(cell(v)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
  }

  function select(cat) {
    current = cat;
    document.querySelectorAll('.ps-tab').forEach(function (t) { var on = t.dataset.cat === cat; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on); });
    document.querySelectorAll('.ps-svc').forEach(function (b) { b.classList.toggle('is-on', b.dataset.cat === cat); });
    showImg(cat);
    renderPlans(cat);
    renderCompare(cat);
  }
  /* ---------- currency switch ---------- */
  var sw = document.createElement('div');
  sw.className = 'ps-curswitch'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Currency');
  sw.innerHTML = '<span>Currency</span>' + Object.keys(RATES).map(function (k) {
    return '<button type="button" data-cur="' + k + '">' + k + '</button>';
  }).join('') + '<small>Prices are set in EGP. Other currencies are approximate.</small>';
  tabs.parentNode.insertBefore(sw, tabs.nextSibling);
  function markCur() {
    sw.querySelectorAll('[data-cur]').forEach(function (b) { var on = b.dataset.cur === cur; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    sw.querySelector('small').hidden = cur === 'EGP';
  }
  sw.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cur]'); if (!b) return;
    cur = b.dataset.cur;
    try { localStorage.setItem('ps-cur', cur); } catch (err) {}
    markCur();
    document.querySelectorAll('[data-min]').forEach(function (el) { el.textContent = 'from ' + money(minPrice(el.dataset.min)); });
    select(current);
  });
  markCur();
  select(current);
})();
