/* HMS demo — Medical shop: POS counter billing and stock (Doc 08 · P4 POS, P6 Stock & Expiry, P8 H1 register).
 *
 * Stock is kept per pharmacy, per batch. Every change is a row in an append-only ledger
 * (opening, purchase/GRN, sale, dispense, sale return, transfer, adjustment, count, write-off,
 * return to supplier), and a batch's balance always equals the sum of its rows — Stock › Ledger
 * checks that live. Nothing edits a balance directly: everything goes through mv().
 *
 * POS sells from batches FEFO (first expiring, first out) at the batch MRP, which already
 * includes GST; the bill splits CGST/SGST per item rate. A POS bill is an ordinary pharmacy slip
 * in D().invoices ({ kind: 'pharmacy', rx: null, pos: true }), so it shows in Sales & Slips,
 * the pharmacy's analytics, billing and — when the buyer is a registered patient — their profile.
 * Dispensing a prescription (pages-pharmacy.js) takes stock through the same ledger.
 */
(() => {
  'use strict';
  const K = window.PG;
  const { $, esc, T, D, me, card, badge, ico, tile, tiles, btn, iconBtn, seg, select, search, toolbar, cardHead, table, td, td0, empty, note, field, readForm, modal, on, rerender, ui,
    iso, todayISO, addDays, fmtDate, fmtShort, nowTime, audit, who, pad } = K;
  const H = () => window.HMS;
  const toast = (...a) => H().toast(...a);
  const P = () => window.PGPharmacy;
  const isPh = () => H().state.role === 'pharmacy';
  const r2 = n => Math.round(n * 100) / 100;
  const money = n => (n < -0.004 ? '−' : '') + '₹' + Math.abs(r2(n)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const inr = n => (n < 0 ? '−' : '') + '₹' + Math.round(Math.abs(n)).toLocaleString('en-IN');
  const num = n => Math.round(n).toLocaleString('en-IN');
  const daysTo = d => Math.round((new Date(d) - new Date(todayISO())) / 864e5);
  const mmyy = d => { const x = new Date(d); return pad(x.getMonth() + 1) + '/' + String(x.getFullYear()).slice(2); };
  const byName = () => isPh() ? (P().myPh() || {}).name || me().person : me().person;
  const doctors = () => T().employees.filter(e => e.type === 'Doctor');

  /* ======================= product master ======================= */
  // name → [generic, manufacturer, HSN, GST %, schedule]
  const META = {
    'Paracetamol 650 mg': ['Paracetamol', 'Aarogya Labs', '3004', 5, 'OTC'], 'Amoxicillin 500 mg': ['Amoxicillin', 'Curewell Pharma', '3004', 5, 'H'],
    'Azithromycin 500 mg': ['Azithromycin', 'Zenith Remedies', '3004', 5, 'H1'], 'Pantoprazole 40 mg': ['Pantoprazole', 'Novacare', '3004', 5, 'H'],
    'Metformin 500 mg': ['Metformin', 'Aarogya Labs', '3004', 5, 'H'], 'Atorvastatin 20 mg': ['Atorvastatin', 'Medilab', '3004', 5, 'H'],
    'Amlodipine 5 mg': ['Amlodipine', 'Medilab', '3004', 5, 'H'], 'Cetirizine 10 mg': ['Cetirizine', 'Curewell Pharma', '3004', 5, 'OTC'],
    'ORS sachet': ['Oral rehydration salts', 'Novacare', '3004', 5, 'OTC'], 'Insulin Glargine': ['Insulin glargine 100 IU/ml', 'Bioserve', '3004', 5, 'H'],
    'Ceftriaxone 1 g': ['Ceftriaxone', 'Zenith Remedies', '3004', 5, 'H1'], 'Salbutamol inhaler': ['Salbutamol 100 mcg', 'Respira', '3004', 5, 'H'],
    'Ibuprofen 400 mg': ['Ibuprofen', 'Aarogya Labs', '3004', 5, 'H'], 'Clopidogrel 75 mg': ['Clopidogrel', 'Medilab', '3004', 5, 'H'],
  };
  // Shop-only retail items: name, form, MRP per pack, units per pack, generic, mfr, HSN, GST, schedule, units at the main counter, reorder level
  const RETAIL = [
    ['Cough syrup 100 ml', 'Syrup', 98, 1, 'Dextromethorphan + Chlorpheniramine', 'Zenith Remedies', '3004', 5, 'OTC', 46, 20],
    ['Vitamin C 500 mg', 'Tablet', 35, 10, 'Ascorbic acid', 'Novacare', '2936', 5, 'OTC', 600, 100],
    ['Hand sanitizer 500 ml', 'Bottle', 250, 1, 'Isopropyl alcohol 70%', 'Cleanwell', '3808', 18, 'OTC', 30, 10],
    ['Digital thermometer', 'Device', 199, 1, '—', 'Medisense', '9025', 18, 'OTC', 14, 5],
    ['Adhesive bandage ×20', 'Pack', 60, 1, '—', 'Curewell Pharma', '3005', 5, 'OTC', 40, 15],
  ];
  const SCH = { OTC: ['slate', 'OTC'], H: ['amber', 'Sch H'], H1: ['rose', 'Sch H1'], X: ['rose', 'Sch X'] };
  const schBadge = x => x.sch && x.sch !== 'OTC' ? badge(...SCH[x.sch]) : '';
  // EAN-13 with a real check digit, so a scanner-style input of the code works.
  const ean = n => { const s = String(n).padStart(12, '0').slice(-12); const c = (10 - [...s].reduce((a, d, i) => a + +d * (i % 2 ? 3 : 1), 0) % 10) % 10; return s + c; };

  const S = () => { const d = D(); if (!d.shop) seed(d); return d.shop; };
  const products = () => D().drugs.concat(S().retail);
  const prod = id => products().find(x => x.id === id);
  const prodByName = n => products().find(x => x.name === n);
  const bat = id => S().batches.find(b => b.id === id);
  const SHARE = [1, 0.3, 0.45];
  const phIdx = ph => Math.max(0, P().PH().findIndex(p => p.id === ph));

  /* ======================= ledger ======================= */
  // The only way stock changes. qty is signed (+ in, − out); bal is the batch balance after the row.
  function mv(b, kind, qty, ref, noteText = '', t = Date.now(), by = byName()) {
    const sh = D().shop; b.qty += qty;
    sh.ledger.unshift({ id: 'MV-' + (++sh.seq.mv), t, ph: b.ph, sku: b.sku, bid: b.id, batch: b.no, kind, qty, bal: b.qty, ref, note: noteText, by });
  }
  const KIND = { 'Opening stock': 'slate', 'Purchase (GRN)': 'emerald', 'Transfer in': 'teal', 'Sale return': 'teal', Sale: 'sky', Dispense: 'sky', 'Transfer out': 'violet',
    Adjustment: 'amber', 'Stock count': 'amber', 'Expiry write-off': 'rose', 'Return to supplier': 'rose' };

  function seed(d) {
    const sh = d.shop = { retail: [], batches: [], ledger: [], held: [], h1: [], ro: {}, seq: { mv: 0, grn: 412, trf: 20, adj: 30, aud: 5, dn: 14, cn: 300, hold: 0 },
      suppliers: ['MedPlus Distributors', 'Apollo Wholesale', 'Shree Ganesh Pharma Agency', 'Bengal Medical C&F'] };
    let r = 11; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    RETAIL.forEach(([name, form, price, pack, generic, mfr, hsn, gst, sch, stock, reorder], i) =>
      sh.retail.push({ id: 'SKU-' + (2101 + i), name, form, price, pack, generic, mfr, hsn, gst, sch, stock, reorder, retail: true }));
    d.drugs.forEach(x => { const m = META[x.name] || [x.name, 'Aarogya Labs', '3004', 5, 'H'];
      Object.assign(x, { generic: m[0], mfr: m[1], hsn: m[2], gst: m[3], sch: m[4], pack: /Tablet|Capsule/.test(x.form) ? 10 : 1 }); });
    const all = d.drugs.concat(sh.retail), now = Date.now(), day = 864e5;
    all.forEach((x, i) => { x.barcode = ean(890100000000 + 4211 * (i + 3)); });
    P().PH().forEach((ph, pi) => all.forEach((x, k) => {
      const f = SHARE[pi] ?? 0.3, total = Math.round(x.stock * f / x.pack) * x.pack, unit = r2(x.price / x.pack), by = ph.name;
      const cost = r2(unit * (0.68 + rnd() * 0.08)), sup = sh.suppliers[(k + pi) % 3];
      const near = x.retail ? iso(addDays(new Date(), 240 + k * 45)) : x.expiry;
      const parts = total >= x.pack * 4 ? [Math.round(total * 0.35 / x.pack) * x.pack] : [total];
      if (parts.length && total >= x.pack * 4) parts.push(total - parts[0]);
      parts.forEach((q, bi) => {
        const b = { id: `BT-${pi}-${k}-${bi}`, sku: x.id, ph: ph.id, no: (bi ? 'C' : 'B') + (24000 + Math.floor(rnd() * 9000)), qty: 0, cost, mrp: unit, sup,
          exp: bi ? iso(addDays(new Date(near), 300 + Math.floor(rnd() * 200))) : near };
        sh.batches.push(b);
        const sold = q ? Math.round(q * (0.1 + rnd() * 0.25)) : 0, gone = !x.stock && !bi ? Math.round(200 * f) : 0;
        mv(b, 'Opening stock', q + sold + gone, 'OPEN', 'Opening stock at go-live', now - (40 + Math.floor(rnd() * 15)) * day, by);
        if (sold) mv(b, 'Sale', -sold, 'Counter', '', now - (1 + Math.floor(rnd() * 20)) * day - rnd() * day * 0.4, by);
        if (gone) mv(b, 'Sale', -gone, 'Counter', '', now - 3 * day, by);
      });
    }));
    // A few real-looking movements on the main counter.
    const main = P().PH()[0].id, bOf = (name, i = 0) => sh.batches.filter(b => b.ph === main && b.sku === all.find(x => x.name === name).id)[i];
    const syrup = all.find(x => x.name === 'Cough syrup 100 ml'), exp = { id: 'BT-x-1', sku: syrup.id, ph: main, no: 'A23871', qty: 0, cost: 66.4, mrp: 98, sup: sh.suppliers[2], exp: iso(addDays(new Date(), -12)) };
    sh.batches.push(exp); mv(exp, 'Opening stock', 8, 'OPEN', 'Opening stock at go-live', now - 50 * day, 'Main Pharmacy');
    const para = bOf('Paracetamol 650 mg', 1); if (para) mv(para, 'Purchase (GRN)', 1000, 'GRN-0412', 'MedPlus Distributors · inv MPD/4471', now - day + 3600e3, 'Main Pharmacy');
    const ors = bOf('ORS sachet'); if (ors && ors.qty > 3) mv(ors, 'Adjustment', -3, 'ADJ-0030', 'Damaged — sachets torn', now - day + 7200e3, 'Main Pharmacy');
    if (P().PH()[1]) { const cef = bOf('Ceftriaxone 1 g'); if (cef && cef.qty > 10) {
      const er = P().PH()[1].id, to = sh.batches.find(b => b.ph === er && b.sku === cef.sku && b.no === cef.no) || (sh.batches.push({ ...cef, id: 'BT-t-1', ph: er, qty: 0 }), sh.batches[sh.batches.length - 1]);
      mv(cef, 'Transfer out', -10, 'TRF-0020', 'To Emergency Pharmacy', now - 2 * day, 'Main Pharmacy'); mv(to, 'Transfer in', 10, 'TRF-0020', 'From Main Pharmacy', now - 2 * day, 'Emergency Pharmacy'); } }
    sh.ledger.sort((a, b) => b.t - a.t);
    // Schedule H1 register history.
    const az = bOf('Azithromycin 500 mg'), docs = d.patients.length ? T().employees.filter(e => e.type === 'Doctor') : [];
    if (az) [2, 4, 9].forEach((ago, i) => { const p = d.patients[i + 2] || d.patients[0], dr = docs[i % docs.length] || {};
      sh.h1.unshift({ t: now - ago * day, ph: main, bill: 'PHB-50' + (40 + i), patient: p.name, phone: p.phone || '', doctor: dr.name || 'Dr. —', reg: dr.reg || '—', drug: 'Azithromycin 500 mg', batch: az.no, qty: 3 }); });
    syncDrugs(d);
  }

  /* ======================= stock queries ======================= */
  const expired = b => daysTo(b.exp) < 0;
  const batchesOf = (ph, sku) => S().batches.filter(b => b.ph === ph && (!sku || b.sku === sku));
  const fefo = (ph, sku) => batchesOf(ph, sku).filter(b => b.qty > 0 && !expired(b)).sort((a, b) => (a.exp < b.exp ? -1 : 1));
  const avail = (ph, sku) => fefo(ph, sku).reduce((a, b) => a + b.qty, 0);
  const onHand = (ph, sku) => batchesOf(ph, sku).reduce((a, b) => a + b.qty, 0);
  const reorderOf = (ph, x) => { const k = ph + '|' + x.id;
    if (S().ro[k] == null) S().ro[k] = Math.max(x.pack, Math.round(x.reorder * (SHARE[phIdx(ph)] ?? 0.3) / x.pack) * x.pack); return S().ro[k]; };
  const stat = (ph, x) => { const a = avail(ph, x.id); return a === 0 ? 'out' : a <= reorderOf(ph, x) ? 'low' : 'ok'; };
  const STAT = { out: ['rose', 'Out of stock'], low: ['amber', 'Low'], ok: ['emerald', 'In stock'] };
  const unitMrp = (ph, x) => (fefo(ph, x.id)[0] || {}).mrp || r2(x.price / x.pack);
  const packs = (q, x) => x.pack > 1 ? (q < x.pack ? `${q} loose` : `${Math.floor(q / x.pack)} strip${Math.floor(q / x.pack) === 1 ? '' : 's'}${q % x.pack ? ` + ${q % x.pack} loose` : ''}`) : `${num(q)} ${x.form === 'Injection' ? 'vial' : 'pc'}${q === 1 ? '' : 's'}`;
  const expTag = b => { const n = daysTo(b.exp); return n < 0 ? badge('rose', 'Expired') : n <= 30 ? badge('rose', `${n} d left`) : n <= 90 ? badge('amber', `${n} d left`) : ''; };
  // Keep the old per-drug numbers (used by the Rx composer and dispense screens) equal to the batches.
  function syncDrugs(d = D()) {
    d.drugs.concat(d.shop.retail).forEach(x => { const bs = d.shop.batches.filter(b => b.sku === x.id && b.qty > 0 && !expired(b)).sort((a, b) => (a.exp < b.exp ? -1 : 1));
      x.stock = bs.reduce((a, b) => a + b.qty, 0); if (bs[0]) { x.batch = bs[0].no; x.expiry = bs[0].exp; } });
  }
  const cur = () => (isPh() ? P().myPh() : P().phById(ui.shopPh)) || P().defaultFor() || P().PH()[0];
  const phPicker = () => isPh() ? `<span class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">${ico('store', 'h-3.5 w-3.5')}${esc(cur().name)}</span>`
    : select('shopPh', P().PH().map(p => [p.id, p.name + (p.status === 'active' ? '' : ' (paused)')]), cur().id, 'Pharmacy');
  const when = t => { const d = new Date(t), dd = iso(d), tm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    return dd === todayISO() ? 'Today ' + tm : dd === iso(addDays(new Date(), -1)) ? 'Yesterday ' + tm : fmtShort(dd) + ' ' + tm; };
  const nextId = (k, pre, w = 4) => pre + String(++S().seq[k]).padStart(w, '0');
  const nextSlip = () => { let n = 5100 + D().invoices.filter(i => i.kind === 'pharmacy').length; while (D().invoices.some(i => i.id === 'PHB-' + n)) n++; return 'PHB-' + n; };

  // Dispense from pages-pharmacy: take stock FEFO, return slip lines with batch + GST.
  function dispense(ph, lines, ref) {
    const items = [], short = []; let gst = 0;
    lines.forEach(l => { const x = prodByName(l.drug); if (!x) { short.push(l.drug); return; }
      let left = l.qty;
      fefo(ph, x.id).forEach(b => { if (!left) return; const q = Math.min(left, b.qty); mv(b, 'Dispense', -q, ref); left -= q;
        items.push({ desc: `${x.name} · ${b.no} · exp ${mmyy(b.exp)}`, qty: q, rate: b.mrp }); gst += q * b.mrp * (1 - 1 / (1 + x.gst / 100)); });
      if (left) short.push(`${x.name} (${left} short)`); });
    syncDrugs(); return { items, gst: r2(gst), short };
  }
  const gstOf = (name, amount) => { const x = prodByName(name); return x ? amount * (1 - 1 / (1 + x.gst / 100)) : amount * (1 - 1 / 1.05); };

  /* ======================= POS ======================= */
  const fresh = () => ({ lines: [], name: '', phone: '', disc: 0, pay: 'Cash', tender: '', doctor: '', reg: '', seen: false, q: '', hi: 0 });
  const posKey = () => T().slug + '|' + cur().id;
  const pos = () => { ui.pos = ui.pos || {}; return ui.pos[posKey()] || (ui.pos[posKey()] = fresh()); };
  const inCart = (st, bid) => st.lines.filter(l => l.bid === bid).reduce((a, l) => a + l.qty, 0);

  function calc(st) {
    const L = st.lines.map(l => { const b = bat(l.bid), x = prod(b.sku), amt = r2(l.qty * b.mrp), net = amt * (1 - st.disc / 100), taxable = net / (1 + x.gst / 100);
      return { l, b, x, amt, net, taxable, tax: net - taxable }; });
    const gross = L.reduce((a, y) => a + y.amt, 0), disc = gross * st.disc / 100, net = gross - disc, payable = Math.round(net);
    const slabs = {}; L.forEach(y => { const s = slabs[y.x.gst] || (slabs[y.x.gst] = { rate: y.x.gst, taxable: 0, tax: 0 }); s.taxable += y.taxable; s.tax += y.tax; });
    const sch = L.some(y => y.x.sch === 'H1' || y.x.sch === 'X') ? 'H1' : L.some(y => y.x.sch === 'H') ? 'H' : '';
    return { L, gross, disc, net, payable, round: payable - net, tax: L.reduce((a, y) => a + y.tax, 0), taxable: L.reduce((a, y) => a + y.taxable, 0), slabs: Object.values(slabs).sort((a, b) => a.rate - b.rate), sch,
      units: L.reduce((a, y) => a + y.l.qty, 0) };
  }

  // Top sellers at this counter over 30 days (from the ledger), for the quick-pick grid.
  function quick(ph) {
    const since = Date.now() - 30 * 864e5, n = {};
    S().ledger.forEach(m => { if (m.ph === ph && m.t > since && (m.kind === 'Sale' || m.kind === 'Dispense')) n[m.sku] = (n[m.sku] || 0) - m.qty; });
    return products().slice().sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0)).slice(0, 12);
  }
  function matches(q) {
    q = q.trim().toLowerCase(); if (!q) return [];
    return products().filter(x => [x.name, x.generic, x.barcode, x.id, x.mfr].some(s => String(s || '').toLowerCase().includes(q)))
      .sort((a, b) => (a.name.toLowerCase().startsWith(q) ? 0 : 1) - (b.name.toLowerCase().startsWith(q) ? 0 : 1)).slice(0, 10);
  }

  function renderPOS(c) {
    const ph = cur(), st = pos(), held = S().held.filter(h => h.ph === ph.id), t = D().invoices.filter(i => i.kind === 'pharmacy' && i.pharmacy === ph.id && i.date === todayISO() && i.pos);
    c.innerHTML = `<div class="fade-in space-y-4" id="posRoot">
      ${ph.status !== 'active' ? note('amber', 'pause', `<b>${esc(ph.name)} is paused.</b> The admin can bill here for testing, but its own login is blocked.`) : ''}
      <div class="flex flex-wrap items-center gap-2">${phPicker()}
        <span class="text-xs text-slate-500">${t.length} counter bill${t.length === 1 ? '' : 's'} today · ${inr(t.reduce((a, i) => a + i.total, 0))}</span><span class="flex-1"></span>
        ${btn('ghost', `Held bills${held.length ? ' · ' + held.length : ''}`, 'pause', 'data-pos="held"')}${btn('ghost', 'Sale return', 'undo-2', 'data-pos="return"')}${btn('ghost', 'Stock', 'boxes', 'data-nav="pharmacy:stock"')}</div>
      <div class="grid items-start gap-4 xl:grid-cols-5">
        <section class="${card} xl:col-span-3">
          <div class="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4 dark:border-slate-800">
            <div class="relative min-w-[220px] flex-1">${ico('scan-barcode', 'pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400')}
              <input id="posQ" type="search" autocomplete="off" value="${esc(st.q)}" placeholder="Scan a barcode or type a medicine, salt or brand" aria-label="Scan or search medicine"
                class="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-14 text-[15px] outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 dark:border-slate-700 dark:bg-slate-900"/>
              <kbd class="absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-slate-200 px-1.5 text-[11px] text-slate-400 dark:border-slate-700">F2</kbd></div>
            ${btn('soft', 'Simulate scan', 'barcode', 'data-pos="scan" title="Pretend a barcode scanner read a pack"', 'h-12 px-4')}</div>
          <div id="posResults"></div></section>
        <section class="${card} xl:sticky xl:top-20 xl:col-span-2" id="posBill"></section></div>
      <p class="text-center text-xs text-slate-400">F2 search · ↑ ↓ Enter add · F4 customer · F8 hold · F9 charge — a barcode scanner types the code and presses Enter, which adds the pack.</p>
    </div>`;
    const root = $('#posRoot', c);
    root.addEventListener('click', posClick);
    root.addEventListener('change', posChange);
    root.addEventListener('input', posInput);
    root.addEventListener('keydown', posKeys);
    drawResults(); drawBill();
    if (!ui.posNoFocus) setTimeout(() => { const q = $('#posQ'); q && q.focus(); }, 30);
    ui.posNoFocus = false;
  }

  function drawResults() {
    const box = $('#posResults'); if (!box) return;
    const ph = cur().id, st = pos(), q = st.q.trim(), list = q ? matches(q) : quick(ph);
    st.hi = Math.min(st.hi, Math.max(0, list.length - 1));
    const line = (x, i) => { const a = avail(ph, x.id), s = stat(ph, x), b = fefo(ph, x.id)[0], left = a - st.lines.filter(l => bat(l.bid).sku === x.id).reduce((n, l) => n + l.qty, 0);
      return { a, s, b, left, mrp: unitMrp(ph, x) }; };
    box.innerHTML = q ? (list.length ? `<ul class="divide-y divide-slate-100 dark:divide-slate-800">${list.map((x, i) => { const y = line(x, i);
        return `<li><button type="button" data-pos="add" data-sku="${x.id}" class="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-emerald-50/60 dark:hover:bg-emerald-500/5 ${i === st.hi ? 'bg-emerald-50 dark:bg-emerald-500/10' : ''} ${y.a ? '' : 'opacity-60'}">
          <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl ${K.tone(y.s === 'out' ? 'slate' : 'emerald')}">${ico(x.form === 'Injection' ? 'syringe' : x.form === 'Syrup' || x.form === 'Bottle' ? 'flask-conical' : x.form === 'Device' ? 'thermometer' : 'pill')}</span>
          <span class="min-w-0 flex-1"><span class="flex items-center gap-2"><b class="truncate text-sm text-slate-900 dark:text-white">${esc(x.name)}</b>${schBadge(x)}</span>
            <span class="block truncate text-xs text-slate-500">${esc(x.generic)} · ${esc(x.mfr)} · <span class="font-mono">${x.barcode}</span></span></span>
          <span class="text-right text-xs"><b class="block text-sm tabular-nums text-slate-900 dark:text-white">${money(y.mrp)}<span class="font-normal text-slate-400">/${x.pack > 1 ? 'tab' : 'pc'}</span></b>
            ${y.a ? `<span class="${y.s === 'low' ? 'text-amber-600' : 'text-slate-500'}">${num(y.left)} left${y.b && daysTo(y.b.exp) <= 90 ? ' · exp ' + mmyy(y.b.exp) : ''}</span>` : '<span class="font-semibold text-rose-600">Out of stock</span>'}</span></button></li>`; }).join('')}</ul>`
      : empty('search-x', 'Nothing matches', `No medicine, salt or barcode matches “${esc(q)}”. Add new items from Stock › Receive stock.`))
      : `<div class="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Top sellers at this counter</div>
        <div class="grid grid-cols-2 gap-2 p-4 pt-2 sm:grid-cols-3 lg:grid-cols-4">${list.map(x => { const y = line(x);
          return `<button type="button" data-pos="add" data-sku="${x.id}" class="group rounded-xl border border-slate-200 p-3 text-left transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-sm dark:border-slate-700 ${y.a ? '' : 'opacity-50'}">
            <span class="flex items-start justify-between gap-1"><b class="line-clamp-2 text-[13px] leading-tight text-slate-900 dark:text-white">${esc(x.name)}</b>${x.sch !== 'OTC' ? `<span class="shrink-0 text-[10px] font-bold ${x.sch === 'H1' ? 'text-rose-600' : 'text-amber-600'}">${x.sch}</span>` : ''}</span>
            <span class="mt-1 block truncate text-[11px] text-slate-500">${esc(x.form)} · ${esc(x.generic)}</span>
            <span class="mt-2 flex items-end justify-between"><b class="text-sm tabular-nums">${money(y.mrp)}</b><span class="text-[11px] ${y.s === 'out' ? 'font-semibold text-rose-600' : y.s === 'low' ? 'text-amber-600' : 'text-slate-400'}">${y.a ? num(y.left) + ' left' : 'Out'}</span></span></button>`; }).join('')}</div>`;
    H().icons();
  }

  function drawBill() {
    const box = $('#posBill'); if (!box) return;
    const ph = cur(), st = pos(), k = calc(st), pts = D().patients;
    const tenders = [k.payable, Math.ceil(k.payable / 100) * 100, Math.ceil(k.payable / 500) * 500, Math.ceil(k.payable / 2000) * 2000].filter((v, i, a) => v > 0 && a.indexOf(v) === i).slice(0, 4);
    const tender = +st.tender || 0;
    box.innerHTML = `<div class="flex items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <span class="grid h-9 w-9 place-items-center rounded-xl ${K.tone('emerald')}">${ico('shopping-cart')}</span>
        <div class="min-w-0 flex-1"><p class="font-semibold">Counter bill <span class="font-mono text-xs text-slate-400">${nextSlip()}</span></p><p class="text-xs text-slate-500">${k.L.length ? `${k.L.length} item${k.L.length === 1 ? '' : 's'} · ${num(k.units)} units` : 'Empty — scan or pick a medicine'}</p></div>
        ${k.L.length ? btn('ghost', 'Clear', 'x', 'data-pos="clear"', 'h-8 px-3') : ''}</div>
      <div class="grid grid-cols-5 gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <label class="col-span-3"><span class="sr-only">Customer</span><input id="posName" list="posPts" class="field !h-9" placeholder="Walk-in customer (F4)" value="${esc(st.name)}" data-pos-k="name" autocomplete="off"/></label>
        <label class="col-span-2"><span class="sr-only">Phone</span><input class="field !h-9" placeholder="Phone (bill on WhatsApp)" inputmode="tel" value="${esc(st.phone)}" data-pos-k="phone" autocomplete="off"/></label>
        <datalist id="posPts">${pts.map(p => `<option value="${esc(p.name)}">${esc(p.mrn)}</option>`).join('')}</datalist>
        ${(() => { const p = pts.find(x => x.name === st.name); return p ? `<p class="col-span-5 -mt-1 text-xs text-emerald-700 dark:text-emerald-300">${ico('link', 'mr-1 inline h-3 w-3')}Registered patient ${esc(p.mrn)} — the bill also goes on their profile${p.allergies ? ` · <b class="text-rose-600">Allergy: ${esc(p.allergies)}</b>` : ''}</p>` : ''; })()}</div>
      ${k.L.length ? `<ul class="max-h-[42vh] divide-y divide-slate-100 overflow-y-auto thin-scroll dark:divide-slate-800">${k.L.map((y, i) => { const opts = fefo(ph.id, y.x.id);
        if (!opts.includes(y.b)) opts.unshift(y.b);
        return `<li class="px-4 py-3 ${ui.posFlash === y.b.id ? 'row-flash' : ''}"><div class="flex items-start gap-2">
          <div class="min-w-0 flex-1"><p class="flex items-center gap-1.5 text-sm font-medium"><span class="truncate">${esc(y.x.name)}</span>${schBadge(y.x)}</p>
            <div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <select class="rounded-md border border-slate-200 bg-transparent px-1 py-0.5 font-mono text-[11px] dark:border-slate-700" data-pos-k="bid" data-i="${i}" aria-label="Batch">${opts.map(b => `<option value="${b.id}" ${b.id === y.b.id ? 'selected' : ''}>${b.no} · exp ${mmyy(b.exp)} · ${num(b.qty)}</option>`).join('')}</select>
              ${expTag(y.b)}<span>${money(y.b.mrp)} each · GST ${y.x.gst}%</span></div></div>
          <b class="text-sm tabular-nums">${money(y.amt)}</b></div>
          <div class="mt-2 flex items-center gap-1.5">
            <button type="button" class="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" data-pos="dec" data-i="${i}" aria-label="One less">${ico('minus', 'h-3.5 w-3.5')}</button>
            <input type="number" min="0" class="field !h-8 !w-16 text-center tabular-nums" value="${y.l.qty}" data-pos-k="qty" data-i="${i}" aria-label="Quantity"/>
            <button type="button" class="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" data-pos="inc" data-i="${i}" aria-label="One more">${ico('plus', 'h-3.5 w-3.5')}</button>
            ${y.x.pack > 1 ? `<button type="button" class="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" data-pos="strip" data-i="${i}">+ strip of ${y.x.pack}</button>` : ''}
            <span class="text-[11px] text-slate-400">${packs(y.l.qty, y.x)}</span><span class="flex-1"></span>
            ${iconBtn('trash-2', 'Remove', `data-pos="del" data-i="${i}"`)}</div></li>`; }).join('')}</ul>`
        : `<div class="px-6 py-10 text-center text-sm text-slate-500">${ico('scan-barcode', 'mx-auto mb-2 h-8 w-8 text-slate-300')}Scan a pack or click a medicine to start the bill.</div>`}
      ${k.sch ? `<div class="mx-4 mb-1 mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100">
          <p class="flex items-center gap-1.5 font-semibold">${ico('shield-alert', 'h-4 w-4')}Prescription-only: ${k.L.filter(y => y.x.sch !== 'OTC').map(y => esc(y.x.name)).filter((v, i, a) => a.indexOf(v) === i).join(', ')}</p>
          <p class="mt-0.5 text-xs">${k.sch === 'H1' ? 'Schedule H1 — patient name and prescriber are required. The sale is written to the H1 register.' : 'Schedule H — sell only against a prescription. Record the prescriber.'}</p>
          <div class="mt-2 grid grid-cols-5 gap-2"><input class="field col-span-3 !h-9" list="posDocs" placeholder="Prescribing doctor *" value="${esc(st.doctor)}" data-pos-k="doctor" autocomplete="off"/>
            <input class="field col-span-2 !h-9 font-mono" placeholder="Reg. no." value="${esc(st.reg)}" data-pos-k="reg" autocomplete="off"/>
            <datalist id="posDocs">${doctors().map(d => `<option value="${esc(d.name)}">${esc(d.reg || '')}</option>`).join('')}</datalist>
            <label class="col-span-5 flex items-center gap-2 text-xs"><input type="checkbox" class="h-4 w-4 accent-amber-600" data-pos-k="seen" ${st.seen ? 'checked' : ''}/>Original prescription seen and stamped</label></div></div>` : ''}
      <div class="space-y-1.5 px-4 py-3 text-sm">
        <div class="flex justify-between text-slate-500"><span>MRP total</span><span class="tabular-nums">${money(k.gross)}</span></div>
        <div class="flex items-center justify-between text-slate-500"><span class="flex items-center gap-2">Discount <select class="rounded-md border border-slate-200 bg-transparent px-1 py-0.5 text-xs dark:border-slate-700" data-pos-k="disc" aria-label="Discount">${[0, 5, 10, 12, 15, 20].map(v => `<option value="${v}" ${v === st.disc ? 'selected' : ''}>${v}%</option>`).join('')}</select></span><span class="tabular-nums ${k.disc ? 'text-emerald-600' : ''}">${k.disc ? '−' + money(k.disc) : money(0)}</span></div>
        <div class="flex justify-between text-slate-500"><span>Taxable value</span><span class="tabular-nums">${money(k.taxable)}</span></div>
        ${k.slabs.map(s => `<div class="flex justify-between text-xs text-slate-400"><span>GST ${s.rate}% · CGST ${s.rate / 2}% ${money(s.tax / 2)} + SGST ${s.rate / 2}% ${money(s.tax / 2)}</span><span class="tabular-nums">${money(s.tax)}</span></div>`).join('')}
        ${Math.abs(k.round) > 0.004 ? `<div class="flex justify-between text-xs text-slate-400"><span>Round off</span><span class="tabular-nums">${k.round > 0 ? '+' : ''}${money(k.round)}</span></div>` : ''}
        <div class="flex items-end justify-between border-t border-dashed border-slate-200 pt-2 dark:border-slate-700"><span class="font-semibold">Net payable</span><span class="text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">${inr(k.payable)}</span></div></div>
      <div class="border-t border-slate-100 px-4 py-3 dark:border-slate-800">
        <div class="grid grid-cols-4 gap-1.5">${[['Cash', 'banknote'], ['UPI', 'qr-code'], ['Card', 'credit-card'], ['Credit', 'notebook-pen']].map(([m, i]) => `<button type="button" data-pos="pay" data-v="${m}" class="flex h-11 flex-col items-center justify-center rounded-xl border text-[11px] font-semibold transition ${st.pay === m ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}">${ico(i, 'h-4 w-4')}${m === 'Credit' ? 'Credit (khata)' : m}</button>`).join('')}</div>
        ${st.pay === 'Cash' ? `<div class="mt-3 flex flex-wrap items-center gap-2"><label class="flex-1"><span class="sr-only">Cash received</span><input type="number" min="0" class="field !h-10 tabular-nums" placeholder="Cash received" value="${esc(st.tender)}" data-pos-k="tender"/></label>
            ${tenders.map(v => `<button type="button" class="h-10 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold tabular-nums hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" data-pos="tender" data-v="${v}">${inr(v)}</button>`).join('')}</div>
          <p id="posChange" class="mt-2 text-sm">${changeText(tender, k.payable)}</p>`
        : st.pay === 'UPI' && k.payable ? `<div class="mt-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><div class="rounded-lg bg-white p-1.5 ring-1 ring-slate-200">${qr(`upi://pay?pa=${T().slug}hospital@hdfcbank&pn=${encodeURIComponent(ph.name)}&am=${k.payable}.00&cu=INR&tn=${nextSlip()}`)}</div>
            <p class="text-xs text-slate-500"><b class="block text-sm text-slate-900 dark:text-white">Customer scans to pay ${inr(k.payable)}</b>Charge once the payment shows on the counter phone.</p></div>`
        : st.pay === 'Card' ? `<p class="mt-3 text-xs text-slate-500">${ico('credit-card', 'mr-1 inline h-3.5 w-3.5')}Swipe or tap on the card machine, then charge.</p>`
        : st.pay === 'Credit' ? `<p class="mt-3 text-xs text-slate-500">${ico('notebook-pen', 'mr-1 inline h-3.5 w-3.5')}Goes on the customer’s khata as a due bill. Name and phone are required; collect later from Sales & Slips.</p>` : ''}
        <div class="mt-3 grid grid-cols-3 gap-2">${btn('ghost', 'Hold', 'pause', 'data-pos="hold" title="F8"', 'h-12')}
          <button type="button" data-pos="charge" class="col-span-2 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 text-[15px] font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-40" ${k.L.length ? '' : 'disabled'}>${ico('check')}${st.pay === 'Credit' ? 'Save on credit' : 'Charge'} ${inr(k.payable)}<kbd class="ml-1 rounded bg-white/20 px-1 text-[10px] font-semibold">F9</kbd></button></div></div>`;
    ui.posFlash = null; H().icons();
  }
  const changeText = (tender, payable) => !tender ? '<span class="text-slate-400">Leave empty if the customer pays exact.</span>'
    : tender < payable ? `<span class="font-semibold text-rose-600">${inr(payable - tender)} short</span>` : `Return change <b class="text-lg tabular-nums text-emerald-600">${inr(tender - payable)}</b>`;
  const qr = text => { if (!window.qrcode) return ''; const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }).replace('<svg ', '<svg width="84" height="84" '); };

  // Add n units of a product, FEFO across batches, never more than is on the shelf.
  function add(sku, n = 1) {
    const ph = cur().id, st = pos(), x = prod(sku); let left = n;
    for (const b of fefo(ph, sku)) { const room = b.qty - inCart(st, b.id); if (room <= 0) continue;
      const q = Math.min(room, left), l = st.lines.find(y => y.bid === b.id); if (l) l.qty += q; else st.lines.push({ bid: b.id, qty: q });
      left -= q; ui.posFlash = b.id; if (!left) break; }
    if (left === n) toast(avail(ph, sku) ? 'No more on the shelf' : 'Out of stock', `${x.name} — ${avail(ph, sku) ? 'everything in stock is already in the bill' : 'receive stock or transfer from another counter'}`, 'rose', 'package-x');
    else if (left) toast('Partly added', `Only ${n - left} of ${n} ${x.name} in stock`, 'amber', 'package');
    drawBill(); drawResults();
  }
  function setQty(i, v) {
    const st = pos(), l = st.lines[i]; if (!l) return; const b = bat(l.bid); v = Math.max(0, Math.floor(+v || 0));
    if (!v) st.lines.splice(i, 1);
    else if (v > b.qty) { l.qty = b.qty; drawBill(); return add(b.sku, v - b.qty); }
    else l.qty = v;
    drawBill(); drawResults();
  }

  function posClick(e) {
    const el = e.target.closest('[data-pos]'); if (!el) return;
    const st = pos(), i = +el.dataset.i, a = el.dataset.pos;
    if (a === 'add') { add(el.dataset.sku); st.q = ''; const q = $('#posQ'); if (q) { q.value = ''; q.focus(); } drawResults(); }
    else if (a === 'inc') setQty(i, st.lines[i].qty + 1);
    else if (a === 'dec') setQty(i, st.lines[i].qty - 1);
    else if (a === 'strip') setQty(i, st.lines[i].qty + prod(bat(st.lines[i].bid).sku).pack);
    else if (a === 'del') setQty(i, 0);
    else if (a === 'pay') { st.pay = el.dataset.v; drawBill(); }
    else if (a === 'tender') { st.tender = el.dataset.v; drawBill(); }
    else if (a === 'clear') { if (!st.lines.length) return; H().confirmDialog({ title: 'Clear this bill?', text: 'All items are removed. Nothing was charged.', ok: 'Clear', tone: 'rose', icon: 'x', onOk: () => { ui.pos[posKey()] = fresh(); rerender(); } }); }
    else if (a === 'scan') scan();
    else if (a === 'hold') hold();
    else if (a === 'held') heldList();
    else if (a === 'return') saleReturn();
    else if (a === 'charge') charge();
  }
  function posChange(e) {
    const el = e.target, k = el.dataset.posK; if (!k) return; const st = pos();
    if (k === 'qty') setQty(+el.dataset.i, el.value);
    else if (k === 'bid') { const l = st.lines[+el.dataset.i], b = bat(el.value), dup = st.lines.find(y => y !== l && y.bid === b.id);
      if (dup) { dup.qty += l.qty; st.lines.splice(+el.dataset.i, 1); } else l.bid = b.id;
      st.lines.forEach((y, n) => { const bb = bat(y.bid); if (y.qty > bb.qty) { const extra = y.qty - bb.qty; y.qty = bb.qty; setTimeout(() => add(bb.sku, extra)); } });
      ui.posFlash = b.id; drawBill(); }
    else if (k === 'disc') { st.disc = +el.value; drawBill(); }
    else if (k === 'seen') st.seen = el.checked;
    else if (k === 'name') { st.name = el.value; const p = D().patients.find(x => x.name === el.value); if (p && !st.phone) st.phone = p.phone || ''; drawBill(); }
  }
  function posInput(e) {
    const el = e.target, st = pos();
    if (el.id === 'posQ') { st.q = el.value; st.hi = 0; drawResults(); return; }
    const k = el.dataset.posK; if (!k || k === 'qty' || k === 'name') return;
    if (k === 'tender') { st.tender = el.value; const c = $('#posChange'); if (c) c.innerHTML = changeText(+el.value || 0, calc(st).payable); }
    else if (k === 'phone' || k === 'doctor' || k === 'reg') { st[k] = el.value;
      if (k === 'doctor') { const d = doctors().find(x => x.name === el.value); if (d && d.reg && !st.reg) { st.reg = d.reg; const r = el.parentElement.querySelector('[data-pos-k="reg"]'); if (r) r.value = d.reg; } } }
  }
  function posKeys(e) {
    if (e.target.id !== 'posQ') return;
    const st = pos(), q = st.q.trim(), list = q ? matches(q) : [];
    if (e.key === 'ArrowDown' && list.length) { e.preventDefault(); st.hi = Math.min(list.length - 1, st.hi + 1); drawResults(); }
    else if (e.key === 'ArrowUp' && list.length) { e.preventDefault(); st.hi = Math.max(0, st.hi - 1); drawResults(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!q) return;
      const hit = products().find(x => x.barcode === q) || list[st.hi];
      if (!hit) return toast('Not found', `No item for “${q}”`, 'amber', 'search-x');
      st.q = ''; e.target.value = ''; add(hit.id); }
  }
  function scan() {
    const ph = cur().id, list = products().filter(x => avail(ph, x.id) > 0), x = list[Math.floor(Math.random() * list.length)]; if (!x) return;
    const q = $('#posQ'); if (q) { q.value = x.barcode; q.focus(); }
    setTimeout(() => { if (q) q.value = ''; pos().q = ''; add(x.id); toast('Beep', `${x.barcode} · ${x.name}`, 'emerald', 'scan-barcode'); }, 280);
  }

  /* ---- hold / resume ---- */
  function hold() {
    const st = pos(); if (!st.lines.length) return toast('Nothing to hold', 'Add items first.', 'slate', 'pause');
    const k = calc(st), h = { id: 'H-' + (++S().seq.hold), ph: cur().id, at: nowTime(), name: st.name || 'Walk-in', total: k.payable, n: st.lines.length, st: JSON.parse(JSON.stringify(st)) };
    S().held.unshift(h); ui.pos[posKey()] = fresh(); toast('Bill held', `${h.name} · ${inr(h.total)} — resume it from Held bills`, 'sky', 'pause'); rerender();
  }
  function heldList() {
    const list = S().held.filter(h => h.ph === cur().id);
    modal({ title: 'Held bills', sub: 'Park a bill while the customer fetches something; serve the next one meanwhile.', icon: 'pause', tone: 'sky', foot: false,
      body: list.length ? `<ul class="space-y-2">${list.map(h => `<li class="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><span class="font-mono text-xs font-semibold">${h.id}</span>
          <span class="min-w-0 flex-1 text-sm"><b class="block truncate">${esc(h.name)}</b><span class="text-xs text-slate-500">${h.n} item${h.n === 1 ? '' : 's'} · held at ${h.at}</span></span><b class="tabular-nums">${inr(h.total)}</b>
          ${btn('primary', 'Resume', 'play', `data-pg="pos-resume" data-id="${h.id}"`, 'h-8 px-3')}${iconBtn('trash-2', 'Discard', `data-pg="pos-drop" data-id="${h.id}"`)}</li>`).join('')}</ul>`
        : empty('pause', 'No held bills', 'Press Hold (F8) to park the current bill.') });
  }
  on('pos-resume', el => { const sh = S(), h = sh.held.find(x => x.id === el.dataset.id); if (!h) return;
    const curSt = pos(); if (curSt.lines.length) { hold(); }
    sh.held.splice(sh.held.indexOf(h), 1);
    // Items may have sold meanwhile: keep only what is still on the shelf.
    h.st.lines = h.st.lines.filter(l => bat(l.bid) && bat(l.bid).qty > 0).map(l => ({ ...l, qty: Math.min(l.qty, bat(l.bid).qty) }));
    ui.pos[posKey()] = h.st; H().closeModal('pgModal'); toast('Bill resumed', `${h.name} · ${h.id}`, 'sky', 'play'); rerender(); });
  on('pos-drop', el => { const sh = S(); sh.held = sh.held.filter(x => x.id !== el.dataset.id); H().closeModal('pgModal'); toast('Held bill discarded', el.dataset.id, 'slate', 'trash-2'); rerender(); });

  /* ---- charge ---- */
  function charge() {
    const ph = cur(), st = pos(), k = calc(st); if (!k.L.length) return;
    const fail = (t, m, sel) => { toast(t, m, 'rose', 'triangle-alert'); if (sel) { const n = $(sel); n && n.focus(); } };
    if (k.sch && !st.doctor.trim()) return fail('Prescriber required', 'Prescription-only medicines need the prescribing doctor.', '[data-pos-k="doctor"]');
    if (k.sch && !st.seen) return fail('Check the prescription', 'Tick “Original prescription seen” before selling Schedule H / H1 medicines.');
    if (k.sch === 'H1' && !st.name.trim()) return fail('Patient name required', 'Schedule H1 sales are recorded against the patient’s name.', '#posName');
    if (st.pay === 'Credit' && (!st.name.trim() || !st.phone.trim())) return fail('Name and phone required', 'A credit (khata) bill needs someone to collect from.', st.name.trim() ? '[data-pos-k="phone"]' : '#posName');
    if (st.pay === 'Cash' && +st.tender && +st.tender < k.payable) return fail('Cash is short', `${inr(k.payable - +st.tender)} more needed.`, '[data-pos-k="tender"]');
    // Re-check the shelf: another counter may have sold the last pack meanwhile.
    const gone = k.L.find(y => y.l.qty > y.b.qty || expired(y.b)); if (gone) { fail('Stock changed', `${gone.x.name} batch ${gone.b.no} no longer has ${gone.l.qty}.`); return drawBill(); }
    const id = nextSlip(), pt = D().patients.find(p => p.name === st.name.trim()), credit = st.pay === 'Credit';
    k.L.forEach(y => mv(y.b, 'Sale', -y.l.qty, id, pt ? pt.mrn : (st.name.trim() || 'Walk-in')));
    const items = k.L.map(y => ({ desc: `${y.x.name} · ${y.b.no} · exp ${mmyy(y.b.exp)}`, qty: y.l.qty, rate: y.b.mrp }));
    if (k.disc) items.push({ desc: `Discount ${st.disc}%`, qty: 1, rate: -r2(k.disc) });
    if (Math.abs(k.round) > 0.004) items.push({ desc: 'Round off', qty: 1, rate: r2(k.round) });
    const inv = { id, kind: 'pharmacy', pos: true, pharmacy: ph.id, rx: null, patient: st.name.trim() || 'Walk-in customer', mrn: pt ? pt.mrn : '', phone: st.phone.trim(), date: todayISO(), time: nowTime(),
      items, total: k.payable, paid: credit ? 0 : k.payable, mode: credit ? '' : st.pay, status: credit ? 'due' : 'paid', payer: credit ? 'Credit (khata)' : 'Self', gst: r2(k.tax), disc: st.disc,
      doctor: st.doctor.trim(), lines: k.L.map(y => ({ bid: y.b.id, sku: y.x.id, qty: y.l.qty, rate: y.b.mrp, gst: y.x.gst, disc: st.disc, ret: 0 })) };
    D().invoices.unshift(inv);
    k.L.filter(y => y.x.sch === 'H1' || y.x.sch === 'X').forEach(y => S().h1.unshift({ t: Date.now(), ph: ph.id, bill: id, patient: inv.patient, phone: inv.phone, doctor: st.doctor.trim(), reg: st.reg.trim() || '—', drug: y.x.name, batch: y.b.no, qty: y.l.qty }));
    syncDrugs();
    if (!credit) H().bumpStat && H().bumpStat('revenue', k.payable);
    audit('shopping-cart', 'emerald', `<b>${who()}</b> billed ${id} at ${esc(ph.name)} · ${inr(k.payable)} ${credit ? 'on credit' : 'by ' + st.pay}${k.sch ? ' · Rx by ' + esc(st.doctor) : ''}`);
    const change = st.pay === 'Cash' && +st.tender > k.payable ? ` · change ${inr(+st.tender - k.payable)}` : '';
    toast(credit ? 'Saved on credit' : 'Paid', `${id} · ${inr(k.payable)}${change}${inv.phone ? ' · bill sent on WhatsApp' : ''}`, 'emerald', 'receipt');
    ui.pos[posKey()] = fresh(); ui.posNoFocus = true; rerender();
    setTimeout(() => window.PGInvoice.view(id), 40);
  }

  /* ---- sale return (credit note) ---- */
  function saleReturn() {
    const ph = cur(), bills = D().invoices.filter(i => i.kind === 'pharmacy' && i.pharmacy === ph.id && i.lines && i.status === 'paid' && i.lines.some(l => l.ret < l.qty)).slice(0, 30);
    if (!bills.length) return toast('Nothing to return', 'Paid counter bills from this pharmacy appear here.', 'slate', 'undo-2');
    ui.retBill = bills[0].id;
    modal({ title: 'Sale return', sub: 'Returned packs go back to the same batch and the customer gets a credit note.', icon: 'undo-2', tone: 'rose', size: 'max-w-2xl', ok: 'Issue credit note',
      body: `<div class="grid gap-4 sm:grid-cols-2">${field('bill', 'Bill', { opts: bills.map(i => [i.id, `${i.id} · ${i.patient} · ${inr(i.total)} · ${fmtShort(i.date)}`]), full: true })}</div>
        <div id="retLines" class="mt-4"></div>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">${field('reason', 'Reason', { opts: ['Doctor changed the medicine', 'Bought by mistake', 'Excess quantity', 'Damaged pack'] })}${field('mode', 'Refund by', { opts: ['Cash', 'UPI', 'Original mode'] })}</div>
        ${note('amber', 'info', 'Opened strips, fridge items and Schedule X medicines are not taken back. Expired batches cannot be resold, so returns into them are written off.')}`,
      onSubmit: f => {
        const i = D().invoices.find(x => x.id === f.elements.bill.value), qs = [...f.querySelectorAll('[data-ret]')].map(n => ({ l: i.lines[+n.dataset.ret], q: Math.max(0, Math.min(+n.value || 0, i.lines[+n.dataset.ret].qty - i.lines[+n.dataset.ret].ret)) })).filter(x => x.q);
        if (!qs.length) { toast('Pick what comes back', 'Enter a return quantity on at least one line.', 'amber', 'undo-2'); return false; }
        const cn = nextId('cn', 'CN-'), mode = f.elements.mode.value === 'Original mode' ? i.mode : f.elements.mode.value;
        let amt = 0, gst = 0;
        const items = qs.map(({ l, q }) => { const b = bat(l.bid), x = prod(l.sku), a = q * l.rate * (1 - (l.disc || 0) / 100); amt += a; gst += a * (1 - 1 / (1 + l.gst / 100)); l.ret += q;
          mv(b, 'Sale return', q, cn, `Against ${i.id} — ${f.elements.reason.value}`); if (expired(b)) mv(b, 'Expiry write-off', -q, cn, 'Returned into an expired batch');
          return { desc: `Return · ${x.name} · ${b.no}${l.disc ? ` (less ${l.disc}%)` : ''}`, qty: -q, rate: r2(l.rate * (1 - (l.disc || 0) / 100)) }; });
        const total = -Math.round(amt), rd = total + amt; if (Math.abs(rd) > 0.004) items.push({ desc: 'Round off', qty: 1, rate: r2(rd) });
        D().invoices.unshift({ id: cn, kind: 'pharmacy', pos: true, credit: true, pharmacy: ph.id, rx: null, ref: i.id, patient: i.patient, mrn: i.mrn, phone: i.phone, date: todayISO(), time: nowTime(),
          items, total, paid: total, mode, status: 'refunded', payer: 'Refund · ' + mode, gst: -r2(gst) });
        syncDrugs(); H().bumpStat && H().bumpStat('revenue', total);
        audit('undo-2', 'rose', `<b>${who()}</b> took back ${qs.length} item${qs.length === 1 ? '' : 's'} on ${i.id} · credit note ${cn} ${inr(-total)} (${esc(mode)})`);
        toast('Credit note issued', `${cn} · refund ${inr(-total)} by ${mode}`, 'rose', 'undo-2'); ui.posNoFocus = true; rerender(); setTimeout(() => window.PGInvoice.view(cn), 40); } });
    const draw = () => { const f = $('#pgForm'), i = D().invoices.find(x => x.id === f.elements.bill.value);
      $('#retLines').innerHTML = table(['Item', 'Batch', 'Sold', 'Returned', 'Return now'], i.lines.map((l, n) => { const x = prod(l.sku), b = bat(l.bid), left = l.qty - l.ret;
        return `<tr>${td0(`<span class="font-medium">${esc(x.name)}</span><span class="block text-xs text-slate-500">${money(l.rate)} each${l.disc ? ` · less ${l.disc}%` : ''}</span>`)}${td(`<span class="font-mono text-xs">${b.no}</span> ${expTag(b)}`)}
          ${td(l.qty, 'tabular-nums')}${td(l.ret || '—', 'tabular-nums')}${td(left ? `<input type="number" min="0" max="${left}" value="0" class="field !h-8 !w-20 tabular-nums" data-ret="${n}" aria-label="Return quantity"/>` : '<span class="text-xs text-slate-400">All back</span>', 'pr-5')}</tr>`; }).join(''), { min: '520px' }); };
    $('#pgForm').elements.bill.addEventListener('change', draw); draw();
  }

  /* ======================= Stock page ======================= */
  function renderStock(c) {
    const ph = cur(), tab = ui.stTab || 'items', all = products(), bs = batchesOf(ph.id);
    const value = bs.reduce((a, b) => a + (expired(b) ? 0 : b.qty * b.cost), 0), mrpValue = bs.reduce((a, b) => a + (expired(b) ? 0 : b.qty * b.mrp), 0);
    const low = all.filter(x => stat(ph.id, x) !== 'ok'), out = low.filter(x => stat(ph.id, x) === 'out');
    const soon = bs.filter(b => b.qty > 0 && !expired(b) && daysTo(b.exp) <= 90), dead = bs.filter(b => b.qty > 0 && expired(b));
    const h1n = S().h1.filter(h => h.ph === ph.id).length;
    c.innerHTML = `<div class="fade-in space-y-5">
      <div class="flex flex-wrap items-center gap-2">${phPicker()}<span class="flex-1"></span>
        ${P().PH().length > 1 ? btn('ghost', 'Transfer', 'arrow-left-right', 'data-pg="st-transfer"') : ''}${btn('ghost', 'Adjust', 'sliders-horizontal', 'data-pg="st-adjust"')}${btn('primary', 'Receive stock', 'package-plus', 'data-pg="st-grn"')}</div>
      ${tiles([tile('boxes', 'emerald', 'Stock value at cost', inr(value), 'MRP ' + inr(mrpValue)), tile('package', 'sky', 'Items in stock', `${all.length - out.length}<span class="text-sm font-medium text-slate-400"> / ${all.length}</span>`),
        tile('package-x', low.length ? 'rose' : 'slate', 'Low or out of stock', low.length, out.length ? out.length + ' out' : ''), tile('calendar-x', soon.length || dead.length ? 'amber' : 'slate', 'Expiring in 90 days', soon.length, dead.length ? dead.length + ' expired' : '')])}
      ${dead.length ? note('rose', 'calendar-x', `<b>${dead.length} expired batch${dead.length === 1 ? '' : 'es'} still on the shelf</b> (${dead.map(b => esc(prod(b.sku).name) + ' ' + b.no).join(', ')}). POS will not sell them — return them to the supplier or write them off. <button type="button" class="font-semibold underline" data-pg="seg" data-key="stTab" data-val="expiry">Open expiry</button>`) : ''}
      <div class="${card}">${toolbar(`${seg('stTab', [['items', 'Items', all.length], ['expiry', 'Expiry', soon.length + dead.length], ['reorder', 'Reorder', low.length], ['ledger', 'Ledger'], ['count', 'Stock count'], ['h1', 'H1 register', h1n]], tab)}<span class="flex-1"></span>
        ${tab === 'items' || tab === 'ledger' || tab === 'count' ? search('stQ', ui.stQ || '', tab === 'ledger' ? 'Item, batch or reference' : 'Medicine, salt or barcode') : ''}
        ${tab === 'items' ? select('stF', [['all', 'All items'], ['low', 'Low / out'], ['rx', 'Prescription-only'], ['otc', 'OTC']], ui.stF || 'all', 'Filter') : ''}
        ${tab === 'ledger' ? select('stK', [['all', 'All movements'], ...Object.keys(KIND).map(k => [k, k])], ui.stK || 'all', 'Movement') : ''}
        ${tab === 'h1' ? btn('ghost', 'Export CSV', 'download', 'data-pg="st-h1csv"', 'h-9 px-3') : ''}${tab === 'reorder' && low.length ? btn('soft', 'Order list', 'clipboard-list', 'data-pg="st-order"', 'h-9 px-3') : ''}`)}
        ${({ items: tabItems, expiry: tabExpiry, reorder: tabReorder, ledger: tabLedger, count: tabCount, h1: tabH1 }[tab] || tabItems)(ph)}</div></div>`;
    ui.flash = null;
  }
  const qMatch = (x, q) => !q || [x.name, x.generic, x.barcode, x.id, x.mfr].some(s => String(s || '').toLowerCase().includes(q));

  function tabItems(ph) {
    const q = (ui.stQ || '').trim().toLowerCase(), f = ui.stF || 'all';
    const list = products().filter(x => qMatch(x, q) && (f === 'all' || (f === 'low' ? stat(ph.id, x) !== 'ok' : f === 'rx' ? x.sch !== 'OTC' : x.sch === 'OTC')));
    return table(['Item', 'Schedule', 'HSN · GST', 'Batches', 'In stock', 'Reorder at', 'Value', 'Status', ''], list.map(x => {
      const bs = fefo(ph.id, x.id), a = avail(ph.id, x.id), s = stat(ph.id, x), v = bs.reduce((n, b) => n + b.qty * b.cost, 0), dead = batchesOf(ph.id, x.id).filter(b => b.qty > 0 && expired(b)).reduce((n, b) => n + b.qty, 0);
      return `<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40 ${ui.flash === x.id ? 'row-flash' : ''}">
        ${td0(`<button type="button" class="text-left" data-pg="st-item" data-id="${x.id}"><span class="font-medium text-slate-900 hover:text-emerald-700 dark:text-white">${esc(x.name)}</span><span class="block text-xs text-slate-500">${esc(x.generic)} · ${esc(x.mfr)} · ${x.id}</span></button>`)}
        ${td(x.sch === 'OTC' ? '<span class="text-xs text-slate-400">OTC</span>' : schBadge(x))}${td(`<span class="font-mono text-xs">${x.hsn}</span><span class="block text-xs text-slate-500">${x.gst}%</span>`)}
        ${td(bs.length ? `${bs.length}<span class="block text-xs ${daysTo(bs[0].exp) <= 90 ? 'font-semibold text-amber-600' : 'text-slate-500'}">next exp ${mmyy(bs[0].exp)}</span>` : '<span class="text-slate-400">—</span>')}
        ${td(`<span class="font-semibold tabular-nums">${num(a)}</span><span class="block text-xs text-slate-500">${packs(a, x)}${dead ? ` · <span class="text-rose-600">${dead} expired</span>` : ''}</span>`, 'text-right')}
        ${td(num(reorderOf(ph.id, x)), 'text-right tabular-nums text-slate-500')}${td(inr(v), 'text-right tabular-nums')}${td(badge(...STAT[s]))}
        ${td(`<div class="flex justify-end gap-1">${iconBtn('layers', 'Batches & history', `data-pg="st-item" data-id="${x.id}"`)}${iconBtn('pencil', 'Edit item', `data-pg="st-edit" data-id="${x.id}"`)}</div>`, 'pr-5')}</tr>`; }).join(''),
      { min: '1040px', empty: 'No items match.' });
  }

  function tabExpiry(ph) {
    const list = batchesOf(ph.id).filter(b => b.qty > 0 && daysTo(b.exp) <= 90).sort((a, b) => (a.exp < b.exp ? -1 : 1));
    const v = f => inr(list.filter(f).reduce((a, b) => a + b.qty * b.cost, 0));
    return `<div class="grid grid-cols-3 gap-3 border-b border-slate-100 p-4 text-center dark:border-slate-800">${[['Expired', v(expired), 'rose'], ['Within 30 days', v(b => !expired(b) && daysTo(b.exp) <= 30), 'amber'], ['31–90 days', v(b => daysTo(b.exp) > 30), 'sky']].map(([l, val, t]) =>
        `<div class="rounded-xl p-3 ${K.tone(t)}"><p class="text-lg font-bold tabular-nums">${val}</p><p class="text-xs">${l} · at cost</p></div>`).join('')}</div>
      ${table(['Item', 'Batch', 'Expiry', 'Qty', 'Value at cost', 'Supplier', ''], list.map(b => { const x = prod(b.sku);
        return `<tr class="${ui.flash === b.id ? 'row-flash' : ''}">${td0(`<span class="font-medium">${esc(x.name)}</span><span class="block text-xs text-slate-500">${esc(x.mfr)}</span>`)}${td(`<span class="font-mono text-xs">${b.no}</span>`)}
          ${td(`${fmtDate(b.exp)} ${expTag(b)}`)}${td(`${num(b.qty)}<span class="block text-xs text-slate-500">${packs(b.qty, x)}</span>`, 'tabular-nums')}${td(inr(b.qty * b.cost), 'text-right tabular-nums')}${td(esc(b.sup))}
          ${td(`<div class="flex justify-end gap-2">${btn('ghost', 'Return to supplier', 'truck', `data-pg="st-out" data-id="${b.id}" data-kind="Return to supplier"`, 'h-8 px-3')}${btn('ghost', 'Write off', 'trash-2', `data-pg="st-out" data-id="${b.id}" data-kind="Expiry write-off"`, 'h-8 px-3')}</div>`, 'pr-5')}</tr>`; }).join(''),
        { min: '940px', empty: 'Nothing expires in the next 90 days.' })}
      <p class="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800">POS sells the earliest-expiring batch first and never sells an expired one. Most suppliers take back packs 60–90 days before expiry — send them early.</p>`;
  }

  const suggest = (ph, x) => { const a = avail(ph, x.id), want = reorderOf(ph, x) * 3 - a; return Math.max(x.pack, Math.ceil(want / x.pack) * x.pack); };
  const lastSup = (ph, x) => (batchesOf(ph, x.id).slice(-1)[0] || {}).sup || S().suppliers[0];
  function tabReorder(ph) {
    const list = products().filter(x => stat(ph.id, x) !== 'ok').sort((a, b) => avail(ph.id, a.id) - avail(ph.id, b.id));
    return table(['Item', 'In stock', 'Reorder at', 'Suggested order', 'Last supplier', ''], list.map(x => { const a = avail(ph.id, x.id), n = suggest(ph.id, x), other = P().PH().filter(p => p.id !== ph.id && avail(p.id, x.id) > reorderOf(p.id, x));
      return `<tr>${td0(`<span class="font-medium">${esc(x.name)}</span> ${schBadge(x)}<span class="block text-xs text-slate-500">${esc(x.generic)}</span>`)}${td(`<span class="font-semibold tabular-nums ${a ? 'text-amber-600' : 'text-rose-600'}">${num(a)}</span>`, 'text-right')}
        ${td(num(reorderOf(ph.id, x)), 'text-right tabular-nums text-slate-500')}${td(`<b class="tabular-nums">${num(n)}</b><span class="block text-xs text-slate-500">${packs(n, x)} · ≈ ${inr(n * (fefo(ph.id, x.id)[0] || { cost: x.price / x.pack * 0.72 }).cost)}</span>`)}
        ${td(esc(lastSup(ph.id, x)) + (other.length ? `<span class="block text-xs text-teal-700 dark:text-teal-300">${esc(other[0].name)} has ${num(avail(other[0].id, x.id))}</span>` : ''))}
        ${td(`<div class="flex justify-end gap-2">${other.length ? btn('ghost', 'Transfer', 'arrow-left-right', `data-pg="st-transfer" data-sku="${x.id}" data-from="${other[0].id}"`, 'h-8 px-3') : ''}${btn('soft', 'Receive', 'package-plus', `data-pg="st-grn" data-sku="${x.id}"`, 'h-8 px-3')}</div>`, 'pr-5')}</tr>`; }).join(''),
      { min: '900px', empty: 'Everything is above its reorder level.' })
      + '<p class="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800">Suggested order brings the item to three times its reorder level, rounded to whole strips. Purchase orders with supplier approval come with the Purchase module (P5).</p>';
  }

  function tabLedger(ph) {
    const q = (ui.stQ || '').trim().toLowerCase(), k = ui.stK || 'all';
    const rows = S().ledger.filter(m => m.ph === ph.id && (k === 'all' || m.kind === k) && (!q || [prod(m.sku).name, m.batch, m.ref, m.note].some(s => String(s || '').toLowerCase().includes(q)))).slice(0, 150);
    const bs = batchesOf(ph.id), bad = bs.filter(b => S().ledger.filter(m => m.bid === b.id).reduce((a, m) => a + m.qty, 0) !== b.qty);
    return `<div class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3 text-xs dark:border-slate-800">${bad.length ? badge('rose', `${bad.length} batch balance${bad.length === 1 ? '' : 's'} off`, 'triangle-alert') : badge('emerald', 'Ledger balanced', 'circle-check')}
        <span class="text-slate-500">${bs.length} batches · every balance equals the sum of its movements. Rows are never edited or deleted — a mistake is fixed with a new adjustment.</span></div>
      ${table(['When', 'Movement', 'Item · Batch', 'Qty', 'Balance', 'Reference', 'By'], rows.map(m => { const x = prod(m.sku);
        return `<tr>${td0(`<span class="whitespace-nowrap text-xs">${when(m.t)}</span>`)}${td(badge(KIND[m.kind] || 'slate', m.kind))}${td(`<span class="font-medium">${esc(x.name)}</span><span class="block font-mono text-xs text-slate-500">${m.batch}</span>`)}
          ${td(`<span class="font-semibold tabular-nums ${m.qty > 0 ? 'text-emerald-600' : 'text-rose-600'}">${m.qty > 0 ? '+' : '−'}${num(Math.abs(m.qty))}</span>`, 'text-right')}${td(num(m.bal), 'text-right tabular-nums text-slate-500')}
          ${td(`${/^(PHB|CN)-/.test(m.ref) ? `<button type="button" class="font-mono text-xs font-semibold text-teal-700 hover:underline dark:text-teal-300" data-pg="inv-view" data-id="${m.ref}">${m.ref}</button>` : `<span class="font-mono text-xs">${esc(m.ref)}</span>`}${m.note ? `<span class="block max-w-[220px] truncate text-xs text-slate-500">${esc(m.note)}</span>` : ''}`)}${td(esc(m.by), 'text-xs')}</tr>`; }).join(''),
        { min: '960px', empty: 'No movements match.' })}`;
  }

  function tabCount(ph) {
    const q = (ui.stQ || '').trim().toLowerCase(); ui.stCount = ui.stCount || {};
    const list = batchesOf(ph.id).filter(b => (b.qty > 0 || ui.stCount[b.id] != null) && qMatch(prod(b.sku), q)).sort((a, b) => prod(a.sku).name.localeCompare(prod(b.sku).name) || (a.exp < b.exp ? -1 : 1));
    const n = Object.keys(ui.stCount).filter(id => bat(id) && bat(id).ph === ph.id && ui.stCount[id] !== '').length;
    return `<div class="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3 dark:border-slate-800"><p class="flex-1 text-xs text-slate-500">Count each batch on the shelf and type what you find. Leave a row empty to skip it. Posting writes one <b>Stock count</b> row per difference.</p>
        <span id="stCountN" class="text-xs font-semibold text-slate-500">${n} counted</span>${btn('primary', 'Post count', 'clipboard-check', 'data-pg="st-count-post"', 'h-9 px-3')}</div>
      <div id="stCountBox">${table(['Item', 'Batch · Expiry', 'System', 'Counted', 'Difference'], list.map(b => { const x = prod(b.sku), v = ui.stCount[b.id] ?? '';
        return `<tr>${td0(`<span class="font-medium">${esc(x.name)}</span><span class="block text-xs text-slate-500">${esc(x.form)} · ${x.pack > 1 ? 'strip of ' + x.pack : 'single'}</span>`)}${td(`<span class="font-mono text-xs">${b.no}</span> <span class="text-xs text-slate-500">${mmyy(b.exp)}</span> ${expTag(b)}`)}
          ${td(num(b.qty), 'text-right tabular-nums')}${td(`<input type="number" min="0" class="field !h-8 !w-24 tabular-nums" value="${esc(v)}" data-count="${b.id}" aria-label="Counted quantity"/>`)}${td(diffTag(v, b.qty), 'tabular-nums')}</tr>`; }).join(''), { min: '720px', empty: 'No batches match.' })}</div>`;
  }
  const diffTag = (v, sys) => v === '' || v == null ? '<span class="text-xs text-slate-400">—</span>' : +v === sys ? badge('emerald', 'Matches') : `<span class="font-semibold ${+v > sys ? 'text-emerald-600' : 'text-rose-600'}">${+v > sys ? '+' : '−'}${num(Math.abs(+v - sys))}</span>`;
  // Count inputs update in place, without re-rendering the table.
  document.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-count]'); if (!el) return; ui.stCount = ui.stCount || {};
    ui.stCount[el.dataset.count] = el.value; const b = bat(el.dataset.count); el.closest('tr').lastElementChild.innerHTML = diffTag(el.value, b.qty);
    const n = $('#stCountN'); if (n) n.textContent = Object.keys(ui.stCount).filter(id => bat(id) && bat(id).ph === b.ph && ui.stCount[id] !== '').length + ' counted'; });
  on('st-count-post', () => { const ph = cur(), c = ui.stCount || {}, rows = Object.entries(c).filter(([id, v]) => v !== '' && bat(id) && bat(id).ph === ph.id);
    if (!rows.length) return toast('Nothing counted yet', 'Type the quantity you find on the shelf.', 'amber', 'clipboard-check');
    const diff = rows.filter(([id, v]) => +v !== bat(id).qty), loss = diff.reduce((a, [id, v]) => a + (+v - bat(id).qty) * bat(id).cost, 0);
    H().confirmDialog({ title: `Post stock count for ${rows.length} batch${rows.length === 1 ? '' : 'es'}?`, text: diff.length ? `${diff.length} differ${diff.length === 1 ? 's' : ''} from the system · net ${loss < 0 ? 'loss' : 'gain'} ${inr(Math.abs(loss))} at cost. One ledger row is written per difference.` : 'Everything matches — the count is recorded with no changes.',
      ok: 'Post count', tone: 'teal', icon: 'clipboard-check', onOk: () => { const ref = nextId('aud', 'AUD-');
        diff.forEach(([id, v]) => { const b = bat(id); mv(b, 'Stock count', +v - b.qty, ref, `Counted ${v}, system ${b.qty}`); });
        rows.forEach(([id]) => delete c[id]); syncDrugs();
        audit('clipboard-check', 'amber', `<b>${who()}</b> posted stock count ${ref} at ${esc(ph.name)} · ${rows.length} batches, ${diff.length} differences (${inr(loss)})`);
        toast('Stock count posted', `${ref} · ${diff.length} adjustment${diff.length === 1 ? '' : 's'}`, 'teal', 'clipboard-check'); ui.stTab = 'ledger'; ui.stK = 'Stock count'; rerender(); } }); });

  function tabH1(ph) {
    const rows = S().h1.filter(h => h.ph === ph.id);
    return table(['Date', 'Bill', 'Patient', 'Prescriber', 'Medicine', 'Batch', 'Qty'], rows.map(h => `<tr>${td0(`<span class="whitespace-nowrap text-xs">${when(h.t)}</span>`)}
        ${td(D().invoices.some(i => i.id === h.bill) ? `<button type="button" class="font-mono text-xs font-semibold text-teal-700 hover:underline dark:text-teal-300" data-pg="inv-view" data-id="${h.bill}">${h.bill}</button>` : `<span class="font-mono text-xs">${h.bill}</span>`)}
        ${td(`${esc(h.patient)}${h.phone ? `<span class="block text-xs text-slate-500">${esc(h.phone)}</span>` : ''}`)}${td(`${esc(h.doctor)}<span class="block font-mono text-xs text-slate-500">${esc(h.reg)}</span>`)}${td(esc(h.drug))}${td(`<span class="font-mono text-xs">${h.batch}</span>`)}${td(h.qty, 'tabular-nums')}</tr>`).join(''),
      { min: '860px', empty: 'No Schedule H1 sales yet.' }) + '<p class="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800">Kept automatically from POS bills: every Schedule H1 sale with patient, prescriber, batch and quantity. Keep for three years; export for the drug inspector.</p>';
  }
  on('st-h1csv', () => { const ph = cur(), rows = S().h1.filter(h => h.ph === ph.id), q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const csv = [['Date', 'Bill', 'Patient', 'Phone', 'Doctor', 'Reg no', 'Medicine', 'Batch', 'Qty'], ...rows.map(h => [new Date(h.t).toLocaleString('en-IN'), h.bill, h.patient, h.phone, h.doctor, h.reg, h.drug, h.batch, h.qty])].map(r => r.map(q).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `h1-register-${ph.id}-${todayISO()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('H1 register exported', `${rows.length} rows`, 'teal', 'download'); });

  /* ---- item detail / edit ---- */
  on('st-item', el => { const ph = cur(), x = prod(el.dataset.id), bs = batchesOf(ph.id, x.id).filter(b => b.qty > 0 || S().ledger.some(m => m.bid === b.id && Date.now() - m.t < 30 * 864e5));
    const hist = S().ledger.filter(m => m.ph === ph.id && m.sku === x.id).slice(0, 12);
    modal({ title: x.name, sub: `${esc(x.generic)} · ${esc(x.mfr)} · ${esc(ph.name)}`, icon: 'pill', tone: 'emerald', size: 'max-w-3xl',
      foot: `${btn('ghost', 'Edit item', 'pencil', `data-pg="st-edit" data-id="${x.id}"`)}${btn('ghost', 'Adjust', 'sliders-horizontal', `data-pg="st-adjust" data-sku="${x.id}"`)}${btn('primary', 'Receive stock', 'package-plus', `data-pg="st-grn" data-sku="${x.id}"`)}`,
      body: `<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">${[['In stock', num(avail(ph.id, x.id))], ['Reorder at', num(reorderOf(ph.id, x))], ['MRP / unit', money(unitMrp(ph.id, x))], ['Schedule', x.sch]].map(([l, v]) => `<div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><p class="text-lg font-bold tabular-nums">${v}</p><p class="text-xs text-slate-500">${l}</p></div>`).join('')}</div>
        <div class="mt-4">${K.dl([['Barcode', `<span class="font-mono">${x.barcode}</span>`], ['HSN · GST', `${x.hsn} · ${x.gst}%`], ['Form · pack', `${esc(x.form)} · ${x.pack > 1 ? 'strip of ' + x.pack : 'single unit'}`], ['SKU', x.id]])}</div>
        <p class="mb-2 mt-5 text-sm font-semibold">Batches</p>${table(['Batch', 'Expiry', 'Qty', 'Cost', 'MRP', 'Supplier'], bs.map(b => `<tr>${td0(`<span class="font-mono text-xs">${b.no}</span>`)}${td(`${mmyy(b.exp)} ${expTag(b)}`)}${td(num(b.qty), 'tabular-nums')}${td(money(b.cost), 'tabular-nums')}${td(money(b.mrp), 'tabular-nums')}${td(esc(b.sup), 'text-xs')}</tr>`).join(''), { min: '560px', empty: 'No stock at this pharmacy.' })}
        <p class="mb-2 mt-5 text-sm font-semibold">Recent movements</p><ul class="divide-y divide-slate-100 text-sm dark:divide-slate-800">${hist.map(m => `<li class="flex items-center gap-2 py-2"><span class="w-28 shrink-0 text-xs text-slate-500">${when(m.t)}</span>${badge(KIND[m.kind] || 'slate', m.kind)}<span class="font-mono text-xs text-slate-400">${m.batch}</span><span class="flex-1 truncate text-xs text-slate-500">${esc(m.ref)}</span><b class="tabular-nums ${m.qty > 0 ? 'text-emerald-600' : 'text-rose-600'}">${m.qty > 0 ? '+' : '−'}${num(Math.abs(m.qty))}</b></li>`).join('') || '<li class="py-3 text-center text-slate-500">No movements.</li>'}</ul>` }); });
  on('st-edit', el => { const ph = cur(), x = prod(el.dataset.id);
    modal({ title: 'Edit item', sub: `${esc(x.name)} · name, tax and schedule apply to every pharmacy; the reorder level is for ${esc(ph.name)}`, icon: 'pencil', tone: 'emerald', ok: 'Save item',
      body: `<div class="grid gap-4 sm:grid-cols-2">${field('generic', 'Generic / salt', { value: x.generic, req: true, full: true })}${field('mfr', 'Manufacturer', { value: x.mfr, req: true })}${field('barcode', 'Barcode', { value: x.barcode, mono: true, req: true })}
        ${field('hsn', 'HSN code', { value: x.hsn, mono: true, req: true })}${field('gst', 'GST rate', { opts: [[0, '0%'], [5, '5%'], [12, '12%'], [18, '18%']], value: x.gst })}
        ${field('sch', 'Schedule', { opts: [['OTC', 'OTC — no prescription'], ['H', 'Schedule H — Rx only'], ['H1', 'Schedule H1 — Rx + register'], ['X', 'Schedule X — narcotic / psychotropic']], value: x.sch })}${field('reorder', `Reorder level at ${ph.name}`, { type: 'number', min: 0, value: reorderOf(ph.id, x), req: true })}</div>`,
      onSubmit: f => { const v = readForm(f, ['generic', 'mfr', 'barcode', 'hsn', 'reorder']); if (!v) return false;
        if (products().some(y => y !== x && y.barcode === v.barcode.trim())) { toast('Barcode in use', 'Another item already has this barcode.', 'rose', 'barcode'); return false; }
        Object.assign(x, { generic: v.generic.trim(), mfr: v.mfr.trim(), barcode: v.barcode.trim(), hsn: v.hsn.trim(), gst: +v.gst, sch: v.sch }); S().ro[ph.id + '|' + x.id] = Math.max(0, +v.reorder);
        audit('pencil', 'slate', `<b>${who()}</b> edited item ${esc(x.name)} (GST ${x.gst}%, ${x.sch})`); ui.flash = x.id; toast('Item saved', x.name, 'emerald', 'pill'); rerender(); } }); });

  /* ---- receive stock (GRN) ---- */
  const grnLine = sku => { const x = prod(sku) || products()[0], unit = r2(x.price / x.pack);
    return { sku: x.id, no: 'B' + (25000 + Math.floor(Math.random() * 9000)), exp: iso(addDays(new Date(), 540)).slice(0, 7), qty: x.pack * 10, cost: r2(unit * 0.72), mrp: unit }; };
  on('st-grn', el => { const ph = cur(), sh = S(), pre = el.dataset.sku;
    ui.grn = [grnLine(pre)]; if (pre) ui.grn[0].qty = suggest(ph.id, prod(pre));
    modal({ title: 'Receive stock (GRN)', sub: `Into ${esc(ph.name)} · one line per batch on the supplier’s invoice`, icon: 'package-plus', tone: 'emerald', size: 'max-w-5xl', ok: 'Post GRN',
      body: `<div class="grid gap-4 sm:grid-cols-3">${field('sup', 'Supplier', { opts: sh.suppliers, value: pre ? lastSup(ph.id, prod(pre)) : sh.suppliers[0] })}${field('inv', 'Supplier invoice no.', { req: true, mono: true, ph: 'e.g. MPD/4512' })}${field('date', 'Invoice date', { type: 'date', value: todayISO() })}</div>
        <div class="mb-2 mt-5 flex items-center justify-between"><p class="text-sm font-medium">Items received</p>${btn('soft', 'Add line', 'plus', 'data-pg="grn-add"', 'h-8 px-3')}</div>
        <div class="hidden grid-cols-12 gap-2 px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 lg:grid"><span class="col-span-3">Item</span><span class="col-span-2">Batch</span><span class="col-span-2">Expiry</span><span class="col-span-1">Units</span><span class="col-span-1">Cost/unit</span><span class="col-span-1">MRP/unit</span><span class="col-span-2 text-right">Amount</span></div>
        <div id="grnLines" class="space-y-2"></div><div id="grnTotal" class="mt-4 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60"></div>`,
      onSubmit: f => { const v = readForm(f, ['inv']); if (!v) return false;
        const lines = ui.grn.filter(l => l.qty > 0); if (!lines.length) { toast('Add at least one item', '', 'amber', 'package-plus'); return false; }
        const bad = lines.find(l => !l.no.trim() || !l.exp || new Date(l.exp + '-28') < new Date() || !(l.mrp > 0) || !(l.cost > 0));
        if (bad) { toast('Check the lines', `${prod(bad.sku).name}: batch, a future expiry, cost and MRP are required.`, 'rose', 'triangle-alert'); return false; }
        const low = lines.find(l => l.cost > l.mrp); if (low) { toast('Cost above MRP', `${prod(low.sku).name} would sell at a loss — check the invoice.`, 'rose', 'triangle-alert'); return false; }
        const grn = nextId('grn', 'GRN-');
        lines.forEach(l => { const no = l.no.trim().toUpperCase(), exp = l.exp + '-' + String(new Date(+l.exp.slice(0, 4), +l.exp.slice(5, 7), 0).getDate());
          let b = sh.batches.find(y => y.ph === ph.id && y.sku === l.sku && y.no === no);
          if (!b) { b = { id: 'BT-' + grn + '-' + no, sku: l.sku, ph: ph.id, no, exp, qty: 0, cost: l.cost, mrp: l.mrp, sup: v.sup }; sh.batches.push(b); } else Object.assign(b, { cost: l.cost, mrp: l.mrp });
          mv(b, 'Purchase (GRN)', l.qty, grn, `${v.sup} · inv ${v.inv}`); });
        syncDrugs(); const tot = lines.reduce((a, l) => a + l.qty * l.cost, 0);
        audit('package-plus', 'emerald', `<b>${who()}</b> received ${grn} at ${esc(ph.name)} from ${esc(v.sup)} · ${lines.length} line${lines.length === 1 ? '' : 's'}, ${inr(tot)}`);
        toast('Stock received', `${grn} · ${lines.length} batch${lines.length === 1 ? '' : 'es'} · ${inr(tot)} to ${v.sup}`, 'emerald', 'package-check');
        if (lines.length === 1) ui.flash = lines[0].sku; ui.stTab = ui.stTab === 'reorder' ? 'reorder' : 'items'; rerender(); } });
    drawGrn();
    $('#grnLines').addEventListener('change', e => { const t = e.target, i = t.dataset.g; if (i == null) return; const l = ui.grn[+i], k = t.dataset.k;
      if (k === 'sku') Object.assign(l, grnLine(t.value), { no: l.no }); else l[k] = k === 'no' || k === 'exp' ? t.value : Math.max(0, +t.value || 0); drawGrn(); });
  });
  function drawGrn() {
    const box = $('#grnLines'); if (!box) return;
    box.innerHTML = ui.grn.map((l, i) => { const x = prod(l.sku);
      return `<div class="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 p-2 dark:border-slate-700">
        <select class="field col-span-12 !h-9 lg:col-span-3" data-g="${i}" data-k="sku" aria-label="Item">${products().map(y => `<option value="${y.id}" ${y.id === l.sku ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</select>
        <input class="field col-span-4 !h-9 font-mono uppercase lg:col-span-2" data-g="${i}" data-k="no" value="${esc(l.no)}" aria-label="Batch number" placeholder="Batch"/>
        <input type="month" class="field col-span-4 !h-9 lg:col-span-2" data-g="${i}" data-k="exp" value="${l.exp}" aria-label="Expiry month"/>
        <input type="number" min="0" class="field col-span-4 !h-9 tabular-nums lg:col-span-1" data-g="${i}" data-k="qty" value="${l.qty}" aria-label="Units"/>
        <input type="number" min="0" step="0.01" class="field col-span-4 !h-9 tabular-nums lg:col-span-1" data-g="${i}" data-k="cost" value="${l.cost}" aria-label="Cost per unit"/>
        <input type="number" min="0" step="0.01" class="field col-span-4 !h-9 tabular-nums lg:col-span-1" data-g="${i}" data-k="mrp" value="${l.mrp}" aria-label="MRP per unit"/>
        <span class="col-span-3 text-right text-xs lg:col-span-1"><b class="block text-sm tabular-nums">${inr(l.qty * l.cost)}</b><span class="text-slate-400">${packs(l.qty, x)}</span></span>
        <button type="button" class="col-span-1 justify-self-end rounded-lg p-1.5 text-slate-400 hover:text-rose-600" data-pg="grn-del" data-i="${i}" aria-label="Remove line">${ico('trash-2')}</button></div>`; }).join('');
    const tot = ui.grn.reduce((a, l) => a + l.qty * l.cost, 0), mrp = ui.grn.reduce((a, l) => a + l.qty * l.mrp, 0);
    $('#grnTotal').innerHTML = `<div class="flex justify-between text-slate-500"><span>${ui.grn.length} line${ui.grn.length === 1 ? '' : 's'} · ${num(ui.grn.reduce((a, l) => a + l.qty, 0))} units · margin ${mrp ? Math.round((1 - tot / mrp) * 100) : 0}% on MRP</span><span class="tabular-nums">MRP value ${inr(mrp)}</span></div>
      <div class="mt-1 flex items-center justify-between"><span class="font-semibold">Invoice value (cost)</span><span class="text-xl font-bold tabular-nums">${inr(tot)}</span></div>`;
    H().icons();
  }
  on('grn-add', () => { ui.grn.push(grnLine(products()[ui.grn.length % products().length].id)); drawGrn(); });
  on('grn-del', el => { ui.grn.splice(+el.dataset.i, 1); drawGrn(); });
  on('st-order', () => { const ph = cur(), list = products().filter(x => stat(ph.id, x) !== 'ok'), by = {};
    list.forEach(x => (by[lastSup(ph.id, x)] = by[lastSup(ph.id, x)] || []).push(x));
    modal({ title: 'Order list', sub: `${esc(ph.name)} · items at or below reorder level, grouped by supplier`, icon: 'clipboard-list', tone: 'sky', size: 'max-w-2xl',
      foot: `${btn('ghost', 'Print', 'printer', 'onclick="window.print()"')}${btn('primary', 'Send on WhatsApp', 'message-circle', 'data-pg="st-order-send"')}`,
      body: Object.entries(by).map(([s, xs]) => `<div class="mb-4"><p class="mb-1.5 flex items-center gap-2 text-sm font-semibold">${ico('truck', 'h-4 w-4 text-slate-400')}${esc(s)}</p>
        <ul class="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-700">${xs.map(x => `<li class="flex items-center gap-3 px-3 py-2"><span class="flex-1">${esc(x.name)}</span><span class="text-xs text-slate-500">${packs(suggest(ph.id, x), x)}</span><b class="w-16 text-right tabular-nums">${num(suggest(ph.id, x))}</b></li>`).join('')}</ul></div>`).join('') }); });
  on('st-order-send', () => { H().closeModal('pgModal'); toast('Order list sent', 'Each supplier gets its own list on WhatsApp.', 'emerald', 'message-circle'); });

  /* ---- transfer / adjust / return-to-supplier ---- */
  const batchOpts = (ph, sku, sel) => { const bs = batchesOf(ph, sku).filter(b => b.qty > 0).sort((a, b) => (a.exp < b.exp ? -1 : 1));
    return bs.length ? bs.map(b => `<option value="${b.id}" ${b.id === sel ? 'selected' : ''}>${b.no} · exp ${mmyy(b.exp)} · ${num(b.qty)} in stock${expired(b) ? ' · EXPIRED' : ''}</option>`).join('') : '<option value="">No stock</option>'; };
  function linkBatch(phOf) { const f = $('#pgForm'); f.elements.sku.addEventListener('change', () => { f.elements.bid.innerHTML = batchOpts(phOf(), f.elements.sku.value); }); }
  on('st-transfer', el => { const others = P().PH().filter(p => p.id !== cur().id), from = el.dataset.from ? P().phById(el.dataset.from) : cur(), to = el.dataset.from ? cur() : others[0];
    const sku = el.dataset.sku || products().find(x => avail(from.id, x.id))?.id;
    modal({ title: 'Transfer stock', sub: 'Move packs between your pharmacies. Both counters get a ledger row.', icon: 'arrow-left-right', tone: 'violet', ok: 'Transfer',
      body: `<div class="grid gap-4 sm:grid-cols-2">${field('from', 'From', { opts: P().PH().map(p => [p.id, p.name]), value: from.id })}${field('to', 'To', { opts: P().PH().map(p => [p.id, p.name]), value: to.id })}
        ${field('sku', 'Item', { opts: products().map(x => [x.id, x.name]), value: sku, full: true })}<label class="block sm:col-span-2"><span class="mb-1.5 block text-sm font-medium">Batch</span><select name="bid" class="field">${batchOpts(from.id, sku)}</select></label>
        ${field('qty', 'Units', { type: 'number', min: 1, req: true, value: el.dataset.sku ? suggest(to.id, prod(sku)) : 10 })}${field('why', 'Note', { ph: 'e.g. Emergency ran out at night' })}</div>`,
      onSubmit: f => { const v = readForm(f, ['qty']); if (!v) return false; const b = bat(v.bid), q = Math.floor(+v.qty);
        if (v.from === v.to) { toast('Pick two different pharmacies', '', 'amber', 'arrow-left-right'); return false; }
        if (!b) { toast('No stock to move', 'This item has no stock at the source pharmacy.', 'amber', 'package-x'); return false; }
        if (expired(b)) { toast('Expired batch', 'Expired stock cannot be transferred — write it off or return it.', 'rose', 'calendar-x'); return false; }
        if (q < 1 || q > b.qty) { toast('Not enough stock', `Batch ${b.no} has ${b.qty}.`, 'rose', 'package-x'); return false; }
        const ref = nextId('trf', 'TRF-'), fromP = P().phById(v.from), toP = P().phById(v.to), sh = S();
        let d = sh.batches.find(y => y.ph === v.to && y.sku === b.sku && y.no === b.no); if (!d) { d = { ...b, id: 'BT-' + ref + '-' + b.no, ph: v.to, qty: 0 }; sh.batches.push(d); }
        mv(b, 'Transfer out', -q, ref, `To ${toP.name}${v.why ? ' — ' + v.why : ''}`); mv(d, 'Transfer in', q, ref, `From ${fromP.name}${v.why ? ' — ' + v.why : ''}`); syncDrugs();
        audit('arrow-left-right', 'violet', `<b>${who()}</b> moved ${q} × ${esc(prod(b.sku).name)} (${b.no}) from ${esc(fromP.name)} to ${esc(toP.name)} · ${ref}`);
        toast('Transferred', `${q} × ${prod(b.sku).name} → ${toP.name}`, 'violet', 'arrow-left-right'); ui.flash = b.sku; rerender(); } });
    const f = $('#pgForm'), redo = () => { f.elements.bid.innerHTML = batchOpts(f.elements.from.value, f.elements.sku.value); };
    f.elements.sku.addEventListener('change', redo); f.elements.from.addEventListener('change', redo); });
  on('st-adjust', el => { const ph = cur(), sku = el.dataset.sku || products()[0].id;
    modal({ title: 'Stock adjustment', sub: `${esc(ph.name)} · for breakage, damage or a miscount. Always audited.`, icon: 'sliders-horizontal', tone: 'amber', ok: 'Post adjustment',
      body: `<div class="grid gap-4 sm:grid-cols-2">${field('sku', 'Item', { opts: products().map(x => [x.id, x.name]), value: sku, full: true })}<label class="block sm:col-span-2"><span class="mb-1.5 block text-sm font-medium">Batch</span><select name="bid" class="field">${batchOpts(ph.id, sku)}</select></label>
        ${field('dir', 'Change', { opts: [['-', 'Remove from stock'], ['+', 'Add to stock (found)']] })}${field('qty', 'Units', { type: 'number', min: 1, req: true, value: 1 })}
        ${field('why', 'Reason', { opts: ['Damaged / broken', 'Leaked / spoiled', 'Found during cleanup', 'Wrong count earlier', 'Sample given to doctor', 'Other'], full: true })}${field('note', 'Note', { ph: 'What happened', full: true, req: true })}</div>`,
      onSubmit: f => { const v = readForm(f, ['qty', 'note']); if (!v) return false; const b = bat(v.bid), q = Math.floor(+v.qty) * (v.dir === '-' ? -1 : 1);
        if (!b) { toast('No batch', 'This item has no stock here — use Receive stock to add a new batch.', 'amber', 'package-x'); return false; }
        if (b.qty + q < 0) { toast('Not enough stock', `Batch ${b.no} has ${b.qty}.`, 'rose', 'package-x'); return false; }
        const ref = nextId('adj', 'ADJ-'); mv(b, 'Adjustment', q, ref, `${v.why} — ${v.note}`); syncDrugs();
        audit('sliders-horizontal', 'amber', `<b>${who()}</b> adjusted ${esc(prod(b.sku).name)} ${b.no} by ${q > 0 ? '+' : ''}${q} at ${esc(ph.name)} — ${esc(v.why)} · ${ref}`);
        toast('Adjustment posted', `${prod(b.sku).name} ${q > 0 ? '+' : ''}${q} · ${ref}`, 'amber', 'sliders-horizontal'); ui.flash = b.sku; rerender(); } });
    linkBatch(() => ph.id); });
  on('st-out', el => { const b = bat(el.dataset.id), x = prod(b.sku), kind = el.dataset.kind, ret = kind === 'Return to supplier';
    modal({ title: ret ? 'Return to supplier' : 'Write off expired stock', sub: `${esc(x.name)} · batch ${b.no} · exp ${fmtDate(b.exp)}`, icon: ret ? 'truck' : 'trash-2', tone: 'rose', ok: ret ? 'Create debit note' : 'Write off',
      body: `<div class="grid gap-4 sm:grid-cols-2">${field('qty', 'Units', { type: 'number', min: 1, req: true, value: b.qty, help: `${b.qty} in this batch · ${inr(b.qty * b.cost)} at cost` })}
        ${ret ? field('sup', 'Supplier', { opts: S().suppliers, value: b.sup }) : field('how', 'Disposal', { opts: ['Handed to biomedical waste vendor', 'Destroyed on premises (witnessed)'] })}</div>
        <div class="mt-4">${note(ret ? 'sky' : 'amber', 'info', ret ? 'A debit note goes to the supplier for the cost value; their credit comes against the next invoice.' : 'The cost is booked as a loss. Keep the disposal record for the drug inspector.')}</div>`,
      onSubmit: f => { const v = readForm(f, ['qty']); if (!v) return false; const q = Math.floor(+v.qty); if (q < 1 || q > b.qty) { toast('Check the quantity', `Batch has ${b.qty}.`, 'rose', 'package-x'); return false; }
        const ref = ret ? nextId('dn', 'DN-') : nextId('adj', 'ADJ-'); mv(b, kind, -q, ref, ret ? `${v.sup} · ${inr(q * b.cost)}` : v.how); syncDrugs();
        audit(ret ? 'truck' : 'trash-2', 'rose', `<b>${who()}</b> ${ret ? 'returned' : 'wrote off'} ${q} × ${esc(x.name)} (${b.no}) · ${ref} · ${inr(q * b.cost)}`);
        toast(ret ? 'Debit note created' : 'Written off', `${ref} · ${q} × ${x.name} · ${inr(q * b.cost)}`, 'rose', ret ? 'truck' : 'trash-2'); rerender(); } }); });

  /* ---- pharmacy home card ---- */
  function homeCard(phId) {
    const all = products(), low = all.filter(x => stat(phId, x) !== 'ok'), bs = batchesOf(phId), soon = bs.filter(b => b.qty > 0 && !expired(b) && daysTo(b.exp) <= 30), dead = bs.filter(b => b.qty > 0 && expired(b));
    const row = (icon, t, label, n, list) => `<li class="flex items-start gap-3 px-5 py-3"><span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg ${K.tone(n ? t : 'slate')}">${ico(icon, 'h-4 w-4')}</span>
      <span class="min-w-0 flex-1"><span class="block text-sm font-medium">${label} <b class="tabular-nums">${n}</b></span><span class="block truncate text-xs text-slate-500">${list || 'All good'}</span></span></li>`;
    return `<div class="${card}">${cardHead('Stock alerts', 'From the batch ledger of this pharmacy', `${btn('ghost', 'Stock', 'boxes', 'data-nav="pharmacy:stock"', 'h-8 px-3')}${btn('primary', 'New sale', 'shopping-cart', 'data-nav="pharmacy:pos"', 'h-8 px-3')}`)}
      <ul class="divide-y divide-slate-100 dark:divide-slate-800">${row('package-x', 'rose', 'Low or out of stock', low.length, low.slice(0, 4).map(x => `${esc(x.name)} (${num(avail(phId, x.id))})`).join(' · '))}
        ${row('calendar-clock', 'amber', 'Expiring within 30 days', soon.length, soon.slice(0, 4).map(b => `${esc(prod(b.sku).name)} ${b.no}`).join(' · '))}
        ${row('calendar-x', 'rose', 'Expired on the shelf', dead.length, dead.map(b => `${esc(prod(b.sku).name)} ${b.no} · ${b.qty}`).join(' · '))}</ul></div>`;
  }

  // Keyboard shortcuts on the POS page (ignored while a dialog is open).
  document.addEventListener('keydown', e => {
    if (H().state.active !== 'pharmacy:pos' || document.querySelector('.modal.open')) return;
    const k = { F2: () => $('#posQ')?.focus(), F4: () => $('#posName')?.focus(), F8: hold, F9: charge }[e.key];
    if (k) { e.preventDefault(); k(); }
  });
  on('shop-open', el => { ui.shopPh = el.dataset.id; H().navigate(el.dataset.to || 'pharmacy:stock'); });

  K.register({
    'pharmacy:pos':   { title: 'Counter (POS)', sub: 'Walk-in billing: scan, pick the batch, GST bill, cash / UPI / card / credit, returns.', render: renderPOS },
    'pharmacy:stock': { title: 'Stock', sub: 'Batch-wise stock, expiry, reorder, transfers, counts and the Schedule H1 register — all from one ledger.', render: renderStock },
  });
  window.PGShop = { S, products, prodByName, avail, onHand, fefo, dispense, gstOf, unitMrp, homeCard, syncDrugs, stat, cur };
})();
