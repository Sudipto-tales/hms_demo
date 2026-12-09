/* HMS demo — Platform Console (admin.hms.com). Doc 08.
 * Plain JS, no backend. State lives in memory (reset with the sidebar button).
 * Routes: #/dashboard #/tenants #/new #/tenant/<slug>/<tab> #/subs #/payments #/accounts #/plans #/requests #/team #/audit
 */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const icons = () => window.lucide && lucide.createIcons();
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const today = () => new Date().toISOString().slice(0, 10);
  const fmtDate = d => new Date(d + (String(d).length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const daysTo = d => Math.round((new Date(d + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000);
  const initials = n => String(n).replace(/^Dr\.?\s+/, '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const nowStr = () => new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  /* ---------------- UI kit (same look as the hospital dashboard) ---------------- */
  const TONES = {
    teal: 'bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400', sky: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400', amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
    violet: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400', rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };
  const BADGE = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300', amber: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300', violet: 'bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-500/10 dark:text-violet-300',
    teal: 'bg-teal-50 text-teal-700 ring-teal-600/20 dark:bg-teal-500/10 dark:text-teal-300', sky: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300',
    slate: 'bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300',
  };
  const card = 'rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900';
  const ico = (n, c = 'h-4 w-4') => `<i data-lucide="${n}" class="${c}"></i>`;
  const badge = (t, text, icon) => `<span class="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${BADGE[t] || BADGE.slate}">${icon ? ico(icon, 'h-3 w-3') : ''}${esc(text)}</span>`;
  const BTN = {
    primary: 'bg-teal-600 text-white shadow-sm hover:bg-teal-700', ghost: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
    danger: 'bg-rose-600 text-white hover:bg-rose-700', soft: 'bg-teal-50 text-teal-700 hover:bg-teal-100 dark:bg-teal-500/10 dark:text-teal-300 dark:hover:bg-teal-500/20',
    dangerGhost: 'border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10',
  };
  const btn = (k, label, icon, attrs = '', size = 'h-9 px-3.5') => `<button type="button" class="inline-flex ${size} items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${BTN[k] || BTN.ghost}" ${attrs}>${icon ? ico(icon) : ''}${label ? esc(label) : ''}</button>`;
  const iconBtn = (icon, label, attrs = '') => `<button type="button" class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${ico(icon)}</button>`;
  const sw = (on, attrs = '') => `<button type="button" role="switch" class="switch" aria-checked="${!!on}" ${attrs}></button>`;
  const seg = (key, opts, cur) => `<div class="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="tablist">${opts.map(([v, l, n]) =>
    `<button type="button" role="tab" aria-selected="${v === cur}" class="vt ${v === cur ? 'active' : ''} inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition" data-p="seg" data-key="${key}" data-val="${esc(v)}">${l}${n != null ? ` <span class="text-slate-400">${n}</span>` : ''}</button>`).join('')}</div>`;
  const cardHead = (title, sub, right = '') => `<div class="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
    <div class="min-w-0 flex-1"><h3 class="font-semibold text-slate-900 dark:text-white">${esc(title)}</h3>${sub ? `<p class="text-xs text-slate-500 dark:text-slate-400">${sub}</p>` : ''}</div>${right}</div>`;
  const table = (cols, rows, o = {}) => `<div class="overflow-x-auto thin-scroll"><table class="w-full text-left text-sm" style="min-width:${o.min || '720px'}">
    <thead class="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400"><tr class="border-b border-slate-100 dark:border-slate-800">${cols.map((c, i) =>
      `<th class="${i === 0 ? 'pl-5' : ''} px-3 py-3 font-semibold ${/^(Amount|Invoice due|MRR|Price)/.test(c) ? 'text-right' : ''}">${c}</th>`).join('')}</tr></thead>
    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">${rows || ''}</tbody></table>
    ${rows ? '' : `<div class="px-5 py-12 text-center text-sm text-slate-500 dark:text-slate-400">${o.empty || 'Nothing to show.'}</div>`}</div>`;
  const td = (h, c = '') => `<td class="px-3 py-3 align-middle ${c}">${h}</td>`;
  const td0 = (h, c = '') => `<td class="py-3 pl-5 pr-3 align-middle ${c}">${h}</td>`;
  const note = (t, icon, html) => `<div class="flex gap-3 rounded-xl border p-3 text-[13px] ${t === 'amber' ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200' : t === 'rose' ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200' : t === 'emerald' ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200' : 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-200'}">${ico(icon, 'mt-0.5 h-4 w-4 shrink-0')}<div class="min-w-0">${html}</div></div>`;
  const tile = (icon, t, label, value, sub, go) => `<${go ? `button data-go="${go}"` : 'div'} class="${card} p-4 text-left ${go ? 'transition hover:-translate-y-0.5 hover:shadow-md' : ''}"><div class="flex items-center gap-3">
    <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[t]}">${ico(icon)}</span>
    <div class="min-w-0"><p class="text-xl font-bold tabular-nums text-slate-900 dark:text-white">${value}</p><p class="truncate text-xs text-slate-500 dark:text-slate-400">${esc(label)}</p></div>
    ${sub ? `<span class="ml-auto self-start text-[11px] font-semibold text-slate-400">${sub}</span>` : ''}</div></${go ? 'button' : 'div'}>`;
  const bar = (pct, t = 'teal') => `<div class="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div class="h-full rounded-full bg-${t}-500 transition-all duration-700" style="width:${Math.max(0, Math.min(100, pct))}%"></div></div>`;
  const dl = pairs => `<dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">${pairs.map(([k, v]) => `<div class="min-w-0"><dt class="text-xs text-slate-500 dark:text-slate-400">${esc(k)}</dt><dd class="mt-0.5 truncate font-medium text-slate-900 dark:text-white">${v}</dd></div>`).join('')}</dl>`;
  const field = (name, label, o = {}) => {
    const v = o.value ?? '';
    const ctl = o.opts ? `<select name="${name}" class="field">${o.opts.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`
      : o.area ? `<textarea name="${name}" rows="${o.rows || 3}" class="field" placeholder="${esc(o.ph || '')}">${esc(v)}</textarea>`
      : `<input name="${name}" type="${o.type || 'text'}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" class="field ${o.mono ? 'font-mono' : ''}" ${o.attrs || ''} />`;
    return `<label class="block ${o.full ? 'sm:col-span-2' : ''}"><span class="mb-1.5 block text-[13px] font-medium text-slate-700 dark:text-slate-300">${esc(label)}${o.req ? ' <span class="text-rose-500">*</span>' : ''}</span>${ctl}
      ${o.hint ? `<span class="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">${o.hint}</span>` : ''}<span class="err mt-1 hidden text-xs font-medium text-rose-600"></span></label>`;
  };
  const setErr = (f, name, msg) => { const el = f.elements[name]; if (!el) return; el.classList.add('invalid'); const e = el.closest('label')?.querySelector('.err'); if (e) { e.textContent = msg; e.classList.remove('hidden'); } el.focus(); };
  const clearErr = f => { $$('.invalid', f).forEach(x => x.classList.remove('invalid')); $$('.err', f).forEach(x => x.classList.add('hidden')); };

  function toast(title, text = '', t = 'teal', icon = 'circle-check') {
    const el = document.createElement('div');
    el.className = 'toast pointer-events-auto flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl dark:border-slate-700 dark:bg-slate-800';
    el.innerHTML = `<span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg ${TONES[t]}">${ico(icon)}</span>
      <div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white">${esc(title)}</p>${text ? `<p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">${esc(text)}</p>` : ''}</div>
      <button class="rounded p-0.5 text-slate-400 hover:text-slate-700" aria-label="Dismiss">${ico('x')}</button>`;
    $('#toasts').appendChild(el); icons();
    const kill = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 250); };
    el.querySelector('button').onclick = kill; setTimeout(kill, 4500);
  }

  let submitCb = null;
  function modal(o) {
    submitCb = o.onSubmit || null;
    const p = $('#pPanel');
    p.className = `modal-panel w-full ${o.size || 'max-w-lg'} rounded-2xl bg-white shadow-2xl dark:bg-slate-900`;
    const tag = o.onSubmit ? 'form' : 'div';
    p.innerHTML = `<${tag} id="pForm" novalidate>
      <div class="flex items-start gap-3 border-b border-slate-100 px-6 py-5 dark:border-slate-800">
        ${o.icon ? `<span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[o.tone || 'teal']}">${ico(o.icon, 'h-5 w-5')}</span>` : ''}
        <div class="min-w-0 flex-1"><h3 class="text-lg font-semibold text-slate-900 dark:text-white">${esc(o.title)}</h3>${o.sub ? `<p class="text-sm text-slate-500 dark:text-slate-400">${o.sub}</p>` : ''}</div>
        ${iconBtn('x', 'Close', 'data-p="close-modal"')}</div>
      <div class="max-h-[70vh] overflow-y-auto px-6 py-5 thin-scroll">${o.body}</div>
      ${o.foot !== false ? `<div class="flex flex-wrap justify-end gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-6 py-4 dark:border-slate-800 dark:bg-slate-800/30">
        ${o.foot || `<button type="button" class="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800" data-p="close-modal">Cancel</button>
        ${o.onSubmit ? `<button type="submit" class="h-10 rounded-xl ${o.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-teal-600 hover:bg-teal-700'} px-4 text-sm font-semibold text-white">${esc(o.ok || 'Save')}</button>` : ''}`}</div>` : ''}
    </${tag}>`;
    icons();
    if (o.onSubmit) $('#pForm').addEventListener('submit', e => { e.preventDefault(); clearErr(e.target); const r = submitCb && submitCb(e.target, new FormData(e.target)); if (r !== false) closeModal(); });
    $('#pModal').classList.add('open');
    setTimeout(() => { const f = $('#pPanel input:not([type=hidden]):not([type=checkbox]):not([type=radio]), #pPanel textarea'); f && f.focus(); }, 80);
    o.onOpen && o.onOpen($('#pPanel'));
  }
  const closeModal = () => $('#pModal').classList.remove('open');

  /* step-by-step "processing" dialog (provisioning, verifying…) */
  async function runSteps({ title, icon, steps, done, onDone }) {
    modal({ title, icon, foot: false, body: `<ul class="space-y-1.5">${steps.map((s, i) => `<li id="rs${i}" class="flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm text-slate-400">
      <span class="rs-ic grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-slate-800">${ico('circle', 'h-3 w-3')}</span><span class="flex-1">${esc(s)}</span></li>`).join('')}</ul>
      <div class="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div id="rsBar" class="h-full w-0 rounded-full bg-teal-500 transition-all"></div></div><div id="rsEnd"></div>` });
    for (let i = 0; i < steps.length; i++) {
      const li = $('#rs' + i); if (!li) return;
      li.className = 'flex items-center gap-3 rounded-xl bg-teal-50/70 px-2 py-1.5 text-sm font-medium text-teal-800 dark:bg-teal-500/10 dark:text-teal-200';
      li.querySelector('.rs-ic').innerHTML = ico('loader-circle', 'h-4 w-4 animate-spin'); icons();
      await new Promise(r => setTimeout(r, 420 + Math.random() * 380));
      li.className = 'flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm text-slate-700 dark:text-slate-200';
      li.querySelector('.rs-ic').className = 'rs-ic grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10';
      li.querySelector('.rs-ic').innerHTML = ico('check'); $('#rsBar').style.width = ((i + 1) / steps.length * 100) + '%'; icons();
    }
    onDone && onDone();
    $('#rsEnd').innerHTML = `<div class="mt-5 text-center step-in"><span class="check-draw mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10">
      <svg viewBox="0 0 24 24" class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
      <p class="mt-3 font-semibold text-slate-900 dark:text-white">${esc(done.title)}</p><p class="mt-1 text-sm text-slate-500 dark:text-slate-400">${done.text}</p>
      <div class="mt-5 flex justify-center gap-2">${done.actions || ''}${btn('primary', 'Done', '', 'data-p="close-modal"', 'h-10 px-6')}</div></div>`;
    icons(); render();
  }

  /* ---------------- state ---------------- */
  let S = pMakeState();
  const seedExtra = () => { const cc = S.tenants.find(t => t.slug === 'citycare'); if (cc) cc.customPrice = 240000; S.approvals = [];
    S.flows = pMakeFlows(); S.sys = pMakeSystem();
    S.tenants.forEach(t => { const [d, days] = P_SETUP_PROGRESS[t.slug] || [99, 0]; t.setupDone = d; t.setupDays = days; }); };
  seedExtra();
  const ui = { view: store.get('hms-p-view') || 'grid', q: '', cat: 'all', status: 'all', sub: 'all', payTab: 'pending', reqTab: 'reset', flowSel: 'hospital', sysTab: 'map', alertTab: 'open', planCat: 'clinic', subFilter: 'all', wiz: null, themeDraft: null };

  const me = () => S.team.find(m => m.id === S.me);
  const can = p => { const ps = P_PERMS[me().role]; return ps.includes('*') || ps.includes(p); };
  const deny = what => toast('Not allowed for your role', `${P_ROLES[me().role].label} can’t ${what}. Switch member in “Signed in as”.`, 'rose', 'lock');
  const tBy = slug => S.tenants.find(t => t.slug === slug);
  const plan = t => P_PLANS[t.plan];
  const priceOf = t => plan(t).custom ? (t.customPrice || 0) : plan(t)[t.cycle === 'yearly' ? 'y' : 'm'];
  const dueOf = t => Math.round(priceOf(t) * 1.18);
  const mrrOf = t => (t.cycle === 'yearly' ? priceOf(t) / 12 : priceOf(t));
  const usersOf = t => Object.values(t.users || {}).reduce((a, b) => a + b, 0);
  const modsOf = t => { const set = new Set(plan(t).modules); Object.entries(t.overrides).forEach(([k, v]) => v ? set.add(k) : set.delete(k)); return set; };
  const audit = (icon, tone, text) => S.audit.unshift({ icon, tone, text, at: nowStr() });
  const SUB = {
    active:   ['emerald', 'Active', 'circle-check'], trial: ['sky', 'Trial', 'sparkles'], grace: ['amber', 'Grace period', 'hourglass'],
    expired:  ['rose', 'Expired', 'calendar-x'], inactive: ['rose', 'Deactivated', 'ban'],
  };
  const subBadge = t => { const [tn, l, i] = SUB[t.subStatus] || SUB.active; return badge(tn, l, i); };
  const statusBadge = t => t.status === 'active' ? badge('emerald', 'Live', 'radio') : t.status === 'deleting' ? badge('rose', 'Deletion scheduled', 'trash-2') : badge('slate', 'Deactivated', 'ban');
  const catBadge = c => badge(P_CATEGORIES[c].tone, P_CATEGORIES[c].label, P_CATEGORIES[c].icon);
  const logo = (t, size = 'h-11 w-11 text-sm') => `<span class="grid ${size} shrink-0 place-items-center rounded-xl font-bold text-white shadow-sm" style="background:linear-gradient(135deg, ${t.theme.primary}, ${t.theme.accent})">${esc(initials(t.name))}</span>`;
  const daysLabel = t => { const d = daysTo(t.renews); return d > 0 ? `${d} days left` : d === 0 ? 'Ends today' : `${-d} days overdue`; };

  /* contrast (WCAG) for the theme guard */
  const lum = hex => { const c = hex.replace('#', '').match(/.{2}/g).map(x => parseInt(x, 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };

  /* ---------------- navigation ---------------- */
  const NAV = [
    { group: 'Overview', items: [['dashboard', 'Dashboard', 'layout-dashboard']] },
    { group: 'Tenants', items: [['tenants', 'All Tenants', 'building-2'], ['new', 'Add Tenant', 'circle-plus'], ['setup', 'Setup Flows', 'list-checks']] },
    { group: 'Billing', items: [['subs', 'Subscriptions', 'gem'], ['payments', 'Payments', 'badge-indian-rupee', 'pay'], ['accounts', 'Receiving Accounts', 'landmark'], ['plans', 'Plans & Modules', 'layers']] },
    { group: 'Support & Security', items: [['requests', 'Access Requests', 'key-round', 'req'], ['team', 'Platform Team', 'users-round'], ['audit', 'Audit Log', 'scroll-text']] },
    { group: 'Engineering', items: [['system', 'System Map', 'workflow', 'alert', 'system'], ['deploys', 'Deployments', 'rocket', null, 'system']] },
  ];
  const counts = () => ({
    pay: S.payments.filter(p => p.status === 'pending').length + S.approvals.length,
    req: S.requests.filter(r => r.status === 'pending').length,
    alert: can('system') ? S.sys.alerts.filter(a => a.status !== 'resolved').length : 0,
  });
  function renderNav(active) {
    const c = counts();
    $('#pNav').innerHTML = NAV.filter(g => g.items.some(it => !it[4] || can(it[4]))).map(g => `<div class="mb-5"><p class="sb-group-title mb-2 px-3 text-[11px] font-semibold uppercase tracking-[.12em] text-slate-400 dark:text-slate-500">${g.group}</p>
      <ul class="space-y-0.5">${g.items.filter(it => !it[4] || can(it[4])).map(([id, l, i, b]) => `<li><button class="nav-link relative ${active === id ? 'active' : ''}" data-go="${id}" title="${l}">
        ${ico(i, 'h-[18px] w-[18px] shrink-0')}<span class="sb-label flex-1 text-left">${l}</span>
        ${b && c[b] ? `<span class="sb-badge-text sb-label ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-rose-100 px-1.5 text-[11px] font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">${c[b]}</span><span class="sb-dot absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500"></span>` : ''}
      </button></li>`).join('')}</ul></div>`).join('');
    const live = S.tenants.filter(t => t.status === 'active').length;
    $('#sbTenantCount').textContent = `${live} live · ${S.tenants.length} tenants`;
    const bt = c.req + c.alert, bb = $('#bellBadge'); bb.textContent = bt; bb.classList.toggle('hidden', !bt); bb.classList.toggle('grid', !!bt);
    const m = me(), r = P_ROLES[m.role];
    $('#meLabel').textContent = m.name.split(' ')[0] + ' · ' + r.label;
    $('#meIcon').className = `grid h-6 w-6 place-items-center rounded-lg text-[10px] font-bold ${TONES[r.tone]}`; $('#meIcon').textContent = initials(m.name);
    $('#meMenu').innerHTML = `<p class="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Demo: act as a team member</p>` + S.team.filter(x => x.status === 'active').map(x => `<button class="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50" data-p="as" data-id="${x.id}">
      <span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold ${TONES[P_ROLES[x.role].tone]}">${initials(x.name)}</span>
      <span class="min-w-0 flex-1"><span class="block text-[13px] font-semibold text-slate-900 dark:text-white">${esc(x.name)} <span class="font-normal text-slate-400">· ${P_ROLES[x.role].label}</span></span><span class="block truncate text-[11px] text-slate-500">${P_ROLES[x.role].desc}</span></span>
      ${x.id === S.me ? ico('check', 'h-4 w-4 text-teal-600') : ''}</button>`).join('');
  }

  const route = () => (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/');
  const go = path => { if (location.hash === '#/' + path) render(); else location.hash = '#/' + path; };

  function render() {
    const [page, a, b] = route();
    const P = PAGES[page] ? page : 'dashboard';
    const nav = P === 'tenant' ? 'tenants' : P;
    renderNav(nav);
    const out = PAGES[P](a, b);
    $('#pTitle').textContent = out.title; $('#pSub').innerHTML = out.sub || '';
    $('#pActions').innerHTML = out.actions || '';
    $('#crumbs').innerHTML = `<button class="hover:text-teal-700 dark:hover:text-teal-400" data-go="dashboard">Platform</button>${(out.crumbs || [out.title]).map((c, i, arr) =>
      `${ico('chevron-right', 'h-3.5 w-3.5')}${Array.isArray(c) ? `<button class="hover:text-teal-700" data-go="${c[1]}">${esc(c[0])}</button>` : `<span class="${i === arr.length - 1 ? 'font-medium text-slate-700 dark:text-slate-200' : ''}">${esc(c)}</span>`}`).join('')}`;
    $('#pView').innerHTML = `<div class="fade-in">${out.html}</div>`;
    renderPersona(); icons(); out.after && out.after();
    document.body.classList.remove('sb-mobile-open'); $('#sidebarBackdrop').classList.add('hidden');
  }

  /* =====================================================================
   * Pages
   * ===================================================================== */
  const PAGES = {};

  /* ---------- Dashboard ---------- */
  PAGES.dashboard = () => {
    const live = S.tenants.filter(t => t.status === 'active');
    const mrr = live.filter(t => ['active', 'grace'].includes(t.subStatus)).reduce((a, t) => a + mrrOf(t), 0);
    const exp7 = S.tenants.filter(t => t.status === 'active' && ['active', 'trial'].includes(t.subStatus) && daysTo(t.renews) >= 0 && daysTo(t.renews) <= 7);
    const c = counts();
    const attention = [
      ...(can('system') ? S.sys.alerts.filter(a => a.status !== 'resolved').map(a => ({ icon: 'siren', tone: a.sev === 'critical' ? 'rose' : 'amber', text: `<b>${a.sev === 'critical' ? 'Critical' : 'Warning'} · ${esc(S.sys.nodes.find(x => x.key === a.node).label)}:</b> ${esc(a.msg)}`, go: 'system' })) : []),
      ...S.tenants.filter(t => t.setupDone < setupOf(t).st.length && t.setupDays >= flowFor(t).settings.remind).map(t => ({ icon: 'list-checks', tone: 'sky', text: `<b>${esc(t.name)}</b> stuck in setup at “${esc(P_STEP_LIB[setupOf(t).next.key].title)}” for ${t.setupDays} days`, go: 'tenant/' + t.slug + '/setup' })),
      ...S.approvals.map(a => ({ icon: 'user-check', tone: 'violet', text: `<b>Second approval</b> needed: ${esc(a.label)}`, go: 'payments' })),
      ...S.payments.filter(p => p.status === 'pending').map(p => ({ icon: 'badge-indian-rupee', tone: 'amber', text: `<b>${esc(tBy(p.tenant).name)}</b> submitted ${inr(p.amount)} (${p.method} ${esc(p.utr)}) — verify`, go: 'payments' })),
      ...S.requests.filter(r => r.status === 'pending').map(r => ({ icon: r.type === 'reset' ? 'key-round' : 'venetian-mask', tone: 'violet', text: `<b>${esc(r.user)}</b> (${esc(tBy(r.tenant).name)}) — ${r.type === 'reset' ? 'password reset request' : 'persona access request'}`, go: 'requests' })),
      ...S.tenants.filter(t => t.subStatus === 'grace').map(t => ({ icon: 'hourglass', tone: 'amber', text: `<b>${esc(t.name)}</b> is in grace period — ${daysLabel(t)}`, go: 'tenant/' + t.slug + '/billing' })),
      ...S.tenants.filter(t => t.subStatus === 'expired').map(t => ({ icon: 'calendar-x', tone: 'rose', text: `<b>${esc(t.name)}</b> subscription expired — staff see “contact your organisation”`, go: 'tenant/' + t.slug + '/billing' })),
      ...exp7.map(t => ({ icon: 'calendar-clock', tone: 'sky', text: `<b>${esc(t.name)}</b> renews ${fmtDate(t.renews)} (${daysLabel(t)})`, go: 'tenant/' + t.slug + '/billing' })),
    ];
    const byCat = Object.keys(P_CATEGORIES).map(k => [k, S.tenants.filter(t => t.cat === k)]);
    return {
      title: 'Dashboard', sub: `Good day, ${esc(me().name.split(' ')[0])}. Here is every tenant on the platform.`,
      actions: btn('ghost', 'Plans & modules', 'layers', 'data-go="plans"') + btn('primary', 'Add tenant', 'plus', 'data-go="new"', 'h-10 px-4'),
      html: `<div class="space-y-5">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-5">
          ${tile('building-2', 'teal', 'Live tenants', live.length, `${S.tenants.length} total`, 'tenants')}
          ${tile('indian-rupee', 'emerald', 'Monthly recurring revenue', inr(mrr), 'excl. GST', 'subs')}
          ${tile('badge-indian-rupee', 'amber', 'Payments to verify', c.pay, '', 'payments')}
          ${tile('key-round', 'violet', 'Access requests', c.req, '', 'requests')}
          ${tile('calendar-clock', 'sky', 'Renewing in 7 days', exp7.length, '', 'subs')}
        </div>
        <div class="grid gap-5 xl:grid-cols-3">
          <section class="${card} xl:col-span-2">${cardHead('Needs attention', 'Work waiting for the platform team, most urgent first')}
            <ul class="divide-y divide-slate-100 dark:divide-slate-800">${attention.length ? attention.slice(0, 9).map(a => `<li><button class="flex w-full items-center gap-3 px-5 py-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/40" data-go="${a.go}">
              <span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg ${TONES[a.tone]}">${ico(a.icon)}</span><span class="min-w-0 flex-1 text-slate-600 dark:text-slate-300">${a.text}</span>${ico('chevron-right', 'h-4 w-4 text-slate-300')}</button></li>`).join('')
              : `<li class="px-5 py-10 text-center text-sm text-slate-500">${ico('party-popper', 'mx-auto mb-2 h-6 w-6 text-emerald-500')}All clear.</li>`}</ul></section>
          <section class="${card} p-5"><h3 class="font-semibold text-slate-900 dark:text-white">Tenants by category</h3><p class="mb-5 text-xs text-slate-500">Live / total and monthly revenue</p>
            <div class="space-y-5">${byCat.map(([k, arr]) => { const c_ = P_CATEGORIES[k], lv = arr.filter(t => t.status === 'active').length, rev = arr.filter(t => t.status === 'active' && ['active', 'grace'].includes(t.subStatus)).reduce((a, t) => a + mrrOf(t), 0);
              return `<div><div class="mb-1.5 flex items-center gap-2 text-sm"><span class="grid h-7 w-7 place-items-center rounded-lg ${TONES[c_.tone]}">${ico(c_.icon, 'h-3.5 w-3.5')}</span><span class="flex-1 font-medium">${c_.label}</span>
                <span class="tabular-nums text-slate-500">${lv}/${arr.length}</span><span class="w-20 text-right font-semibold tabular-nums">${inr(rev)}</span></div>${bar(mrr ? rev / mrr * 100 : 0, c_.tone)}</div>`; }).join('')}</div>
            <div class="mt-6 grid grid-cols-3 gap-2 text-center">${[['active', 'Active'], ['grace', 'Grace'], ['expired', 'Expired']].map(([s, l]) => `<button class="rounded-xl bg-slate-50 p-2.5 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800" data-p="subs-filter" data-val="${s}"><p class="text-lg font-bold tabular-nums">${S.tenants.filter(t => t.subStatus === s).length}</p><p class="text-[11px] text-slate-500">${l}</p></button>`).join('')}</div>
          </section>
        </div>
        <section class="${card}">${cardHead('Recent platform activity', 'Everything here is also in the Audit Log', btn('ghost', 'Audit log', 'scroll-text', 'data-go="audit"'))}
          <ul class="divide-y divide-slate-100 dark:divide-slate-800">${S.audit.slice(0, 6).map(auditRow).join('')}</ul></section>
      </div>`,
    };
  };
  const auditRow = a => `<li class="flex items-start gap-3 px-5 py-3 text-sm"><span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg ${TONES[a.tone]}">${ico(a.icon)}</span><p class="min-w-0 flex-1 text-slate-600 dark:text-slate-300">${a.text}</p><span class="whitespace-nowrap text-xs text-slate-400">${esc(a.at)}</span></li>`;

  /* ---------- Tenants (grid / list) ---------- */
  PAGES.tenants = () => {
    const q = ui.q.trim().toLowerCase();
    const list = S.tenants.filter(t => (!q || (t.name + ' ' + t.slug + ' ' + t.owner + ' ' + t.city).toLowerCase().includes(q))
      && (ui.cat === 'all' || t.cat === ui.cat) && (ui.status === 'all' || (ui.status === 'active' ? t.status === 'active' : t.status !== 'active'))
      && (ui.sub === 'all' || t.subStatus === ui.sub));
    const sel = (key, opts, cur, label) => `<select class="adm-select" data-pc="${key}" aria-label="${label}">${opts.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const toolbar = `<div class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
      <div class="relative min-w-[200px] flex-1 sm:max-w-xs">${ico('search', 'pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
        <input type="search" value="${esc(ui.q)}" placeholder="Name, subdomain, owner, city" class="adm-select w-full !pl-9" data-pi="q" aria-label="Search tenants" /></div>
      ${sel('cat', [['all', 'All categories'], ...Object.entries(P_CATEGORIES).map(([k, c]) => [k, c.label])], ui.cat, 'Category')}
      ${sel('status', [['all', 'Any status'], ['active', 'Live'], ['inactive', 'Deactivated']], ui.status, 'Status')}
      ${sel('sub', [['all', 'Any subscription'], ...Object.entries(SUB).map(([k, v]) => [k, v[1]])], ui.sub, 'Subscription')}
      <span class="flex-1"></span><span class="text-xs text-slate-500">${list.length} of ${S.tenants.length}</span>
      ${seg('view', [['grid', ico('layout-grid', 'h-3.5 w-3.5') + 'Grid'], ['list', ico('list', 'h-3.5 w-3.5') + 'List']], ui.view)}</div>`;
    const grid = `<div class="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">${list.map(t => {
      const off = t.status !== 'active', last = t.statusLog[t.statusLog.length - 1];
      return `<article class="group relative flex flex-col rounded-2xl border p-4 transition ${off ? 'border-dashed border-slate-300 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-900/40' : 'border-slate-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700'}">
        <div class="flex items-start gap-3">
          <button data-go="tenant/${t.slug}/overview" class="${off ? 'opacity-50 grayscale' : ''}">${logo(t)}</button>
          <div class="min-w-0 flex-1"><button class="block max-w-full truncate text-left font-semibold text-slate-900 hover:text-teal-700 dark:text-white" data-go="tenant/${t.slug}/overview">${esc(t.name)}</button>
            <p class="truncate text-xs text-slate-500">${ico('globe', 'inline h-3 w-3')} ${t.slug}.hms.com · ${esc(t.city)}</p></div>
          <label class="flex flex-col items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400" title="${off ? 'Reactivate' : 'Deactivate'} tenant">${sw(!off, `data-p="tenant-toggle" data-slug="${t.slug}" aria-label="Tenant active"`)}${off ? 'Off' : 'Live'}</label>
        </div>
        <div class="mt-3 flex flex-wrap gap-1.5">${catBadge(t.cat)}${badge('slate', plan(t).label)}${subBadge(t)}</div>
        <div class="mt-4 grid grid-cols-3 gap-2 text-center">${[['Users', usersOf(t).toLocaleString('en-IN')], ['Branches', t.branches], [t.subStatus === 'expired' || t.subStatus === 'grace' ? 'Overdue' : 'Renews', t.subStatus === 'expired' || t.subStatus === 'grace' ? `${-daysTo(t.renews)}d` : fmtDate(t.renews).replace(/ \d{4}$/, '')]].map(([l, v]) =>
          `<div class="rounded-xl bg-slate-50 py-2 dark:bg-slate-800/60"><p class="text-sm font-bold tabular-nums text-slate-900 dark:text-white">${v}</p><p class="text-[10px] uppercase tracking-wide text-slate-500">${l}</p></div>`).join('')}</div>
        ${off && last ? `<p class="mt-3 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">${ico('ban', 'inline h-3 w-3')} Deactivated by ${esc(last.by)} · ${esc(last.at)} · <b>${esc(last.reason)}</b></p>` : ''}
        <div class="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span class="flex items-center gap-1.5 text-xs text-slate-500">${ico('user-round', 'h-3.5 w-3.5')}${esc(t.owner)}</span><span class="flex-1"></span>
          ${iconBtn('venetian-mask', 'Persona access', `data-p="persona-start" data-slug="${t.slug}"`)}${iconBtn('arrow-right', 'Open details', `data-go="tenant/${t.slug}/overview"`)}</div>
      </article>`; }).join('') || '<p class="col-span-full py-12 text-center text-sm text-slate-500">No tenants match these filters.</p>'}</div>`;
    const rows = list.map(t => `<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40 ${t.status !== 'active' ? 'opacity-70' : ''}">
      ${td0(`<button class="flex items-center gap-3 text-left" data-go="tenant/${t.slug}/overview">${logo(t, 'h-9 w-9 text-xs')}<span class="min-w-0"><span class="block truncate font-medium text-slate-900 dark:text-white">${esc(t.name)}</span><span class="block text-xs text-slate-500">${t.slug}.hms.com</span></span></button>`)}
      ${td(catBadge(t.cat))}${td(`<span class="text-[13px]">${esc(plan(t).label)}</span><span class="block text-[11px] text-slate-400">${t.cycle}</span>`)}
      ${td(`<span class="tabular-nums">${usersOf(t).toLocaleString('en-IN')}</span>`)}${td(subBadge(t))}
      ${td(`<span class="text-[13px]">${fmtDate(t.renews)}</span><span class="block text-[11px] ${daysTo(t.renews) < 0 ? 'text-rose-500' : 'text-slate-400'}">${daysLabel(t)}</span>`)}
      ${td(sw(t.status === 'active', `data-p="tenant-toggle" data-slug="${t.slug}" aria-label="Tenant active"`))}
      ${td(`<div class="flex justify-end">${iconBtn('venetian-mask', 'Persona access', `data-p="persona-start" data-slug="${t.slug}"`)}${iconBtn('arrow-right', 'Open', `data-go="tenant/${t.slug}/overview"`)}</div>`, 'pr-4')}</tr>`).join('');
    return {
      title: 'All Tenants', sub: 'Every clinic, medical shop and hospital on HMS. The switch deactivates a tenant — you’ll be asked for a reason.',
      actions: btn('ghost', 'Export CSV', 'download', 'data-p="export-tenants"') + btn('primary', 'Add tenant', 'plus', 'data-go="new"', 'h-10 px-4'),
      html: `<section class="${card}">${toolbar}${ui.view === 'grid' ? grid : table(['Tenant', 'Category', 'Plan', 'Users', 'Subscription', 'Renews', 'Active', ''], rows, { min: '980px', empty: 'No tenants match these filters.' })}</section>`,
    };
  };

  /* reason dialog: deactivate / reactivate (tenant or subscription) */
  function reasonModal({ title, icon, tone, subject, reasons, slug, confirmSlug, notify, dateField, ok, danger, onOk }) {
    modal({ title, icon, tone, size: 'max-w-md', ok, danger, sub: subject,
      body: `<div class="space-y-4">
        <div><p class="mb-1.5 text-[13px] font-medium text-slate-700 dark:text-slate-300">Reason <span class="text-rose-500">*</span></p>
          <div class="grid gap-2 sm:grid-cols-2">${reasons.map((r, i) => `<label class="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[13px] has-[:checked]:border-teal-500 has-[:checked]:bg-teal-50/60 dark:border-slate-700 dark:has-[:checked]:bg-teal-500/10">
            <input type="radio" name="reason" value="${esc(r)}" class="h-4 w-4 text-teal-600">${esc(r)}</label>`).join('')}</div><span id="reasonErr" class="mt-1 hidden text-xs font-medium text-rose-600">Choose a reason</span></div>
        ${field('note', 'Note', { area: true, rows: 2, ph: 'What happened? Visible to the platform team only.', hint: 'Required for “Other” and “Security incident”.' })}
        ${dateField ? field('until', 'New subscription end date', { type: 'date', value: dateField, req: true }) : ''}
        ${notify !== undefined ? `<label class="flex items-center gap-2 text-sm"><input type="checkbox" name="notify" ${notify ? 'checked' : ''} class="h-4 w-4 rounded border-slate-300 text-teal-600"> Notify the Tenant Admin by email &amp; WhatsApp</label>` : ''}
        ${confirmSlug ? field('confirm', `Type “${slug}” to confirm`, { mono: true, ph: slug, req: true }) : ''}</div>`,
      onSubmit: (f, fd) => {
        const reason = fd.get('reason'), noteTxt = (fd.get('note') || '').trim();
        if (!reason) { $('#reasonErr').classList.remove('hidden'); return false; }
        if ((reason === 'Other' || reason === 'Security incident') && !noteTxt) { setErr(f, 'note', 'Add a short note for this reason'); return false; }
        if (dateField && !fd.get('until')) { setErr(f, 'until', 'Pick a date'); return false; }
        if (confirmSlug && fd.get('confirm') !== slug) { setErr(f, 'confirm', `Type ${slug} exactly`); return false; }
        onOk({ reason, note: noteTxt, notify: !!fd.get('notify'), until: fd.get('until') });
      } });
  }

  function toggleTenant(slug) {
    if (!can('*')) return deny('deactivate tenants');
    const t = tBy(slug), off = t.status !== 'active';
    if (!off) reasonModal({ title: 'Deactivate tenant', icon: 'ban', tone: 'rose', subject: `<b>${esc(t.name)}</b> · ${t.slug}.hms.com — every user is signed out at once and can’t sign in. No data is deleted.`,
      reasons: P_REASONS, slug, confirmSlug: true, notify: true, ok: 'Deactivate now', danger: true,
      onOk: v => { t.status = 'inactive'; t.statusLog.push({ to: 'inactive', reason: v.reason, note: v.note, by: me().name, at: fmtDate(today()) });
        audit('ban', 'rose', `<b>${esc(me().name)}</b> deactivated <b>${esc(t.name)}</b> — ${esc(v.reason)}${v.note ? ': ' + esc(v.note) : ''}`);
        toast('Tenant deactivated', `${t.slug}.hms.com — all sessions ended${v.notify ? ', admin notified' : ''}`, 'rose', 'ban'); render(); } });
    else reasonModal({ title: 'Reactivate tenant', icon: 'power', tone: 'emerald', subject: `<b>${esc(t.name)}</b> will be able to sign in again.`,
      reasons: P_REACTIVATE_REASONS, notify: true, ok: 'Reactivate',
      onOk: v => { t.status = 'active'; t.statusLog.push({ to: 'active', reason: v.reason, note: v.note, by: me().name, at: fmtDate(today()) });
        audit('power', 'emerald', `<b>${esc(me().name)}</b> reactivated <b>${esc(t.name)}</b> — ${esc(v.reason)}`);
        toast('Tenant reactivated', `${t.slug}.hms.com is back online`, 'emerald', 'power'); render(); } });
  }

  /* ---------- Add tenant wizard ---------- */
  const WSTEPS = [['Category', 'layout-grid'], ['Basics', 'building-2'], ['Plan', 'gem'], ['Modules', 'blocks'], ['Theme', 'palette'], ['Tenant Admin', 'user-round-cog'], ['Review', 'clipboard-check']];
  const RESERVED = ['admin', 'app', 'www', 'api', 'mail', 'static', 'cdn', 'status', 'help', 'support'];
  const newWiz = () => ({ step: 0, d: { cat: '', name: '', slug: '', city: '', gstin: '', address: '', plan: '', cycle: 'yearly', trial: '14', overrides: {}, theme: { ...P_PALETTES[0], preset: 'teal' }, owner: '', email: '', phone: '', via: 'both' } });
  PAGES.new = () => {
    if (!can('*')) return { title: 'Add Tenant', html: note('rose', 'lock', 'Only an <b>Owner</b> can create tenants. Switch member in “Signed in as”.') };
    if (!ui.wiz) ui.wiz = newWiz();
    const w = ui.wiz, d = w.d;
    const stepper = `<ol class="flex gap-1 overflow-x-auto border-b border-slate-100 px-4 py-3 thin-scroll dark:border-slate-800">${WSTEPS.map(([l, i], k) => `<li class="flex shrink-0 items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold ${k === w.step ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300' : k < w.step ? 'text-emerald-600' : 'text-slate-400'}">
      <span class="grid h-6 w-6 place-items-center rounded-full ${k < w.step ? 'bg-emerald-100 dark:bg-emerald-500/15' : k === w.step ? 'bg-teal-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}">${k < w.step ? ico('check', 'h-3.5 w-3.5') : k + 1}</span>${l}</li>`).join('')}</ol>`;
    let body = '';
    if (w.step === 0) body = `<p class="mb-4 text-sm text-slate-500">The category decides which plans, modules, default roles and home screen the tenant gets.</p>
      <div class="grid gap-4 md:grid-cols-3">${Object.entries(P_CATEGORIES).map(([k, c]) => `<button type="button" class="rounded-2xl border p-5 text-left transition ${d.cat === k ? 'border-teal-500 ring-4 ring-teal-500/10' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'}" data-p="wiz-cat" data-val="${k}">
        <span class="grid h-11 w-11 place-items-center rounded-xl ${TONES[c.tone]}">${ico(c.icon, 'h-5 w-5')}</span><p class="mt-3 font-semibold text-slate-900 dark:text-white">${c.label}</p><p class="mt-1 text-xs text-slate-500">${c.desc}</p>
        <p class="mt-3 text-[11px] text-slate-400">${Object.values(P_PLANS).filter(p => p.cat === k).map(p => p.label).join(' · ')}</p></button>`).join('')}</div>`;
    if (w.step === 1) body = `<div class="grid gap-4 sm:grid-cols-2">
        ${field('name', P_CATEGORIES[d.cat].label + ' name', { value: d.name, req: true, ph: d.cat === 'shop' ? 'Lifeline Pharmacy' : d.cat === 'clinic' ? 'Moon Clinic' : 'Sun Hospital', attrs: 'data-pi="wiz-name"' })}
        <label class="block"><span class="mb-1.5 block text-[13px] font-medium text-slate-700 dark:text-slate-300">Subdomain <span class="text-rose-500">*</span></span>
          <div class="flex"><input name="slug" value="${esc(d.slug)}" class="field !rounded-r-none font-mono" placeholder="sun" data-pi="wiz-slug" /><span class="grid place-items-center rounded-r-xl border border-l-0 border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800">.hms.com</span></div>
          <span id="slugHint" class="mt-1 block text-[11px]"></span><span class="err mt-1 hidden text-xs font-medium text-rose-600"></span></label>
        ${field('city', 'City', { value: d.city, req: true, ph: 'Kolkata' })}${field('gstin', 'GSTIN', { value: d.gstin, mono: true, ph: '19ABCDE1234F1Z5', hint: 'Optional — needed for a B2B GST invoice' })}
        ${field('address', 'Address', { value: d.address, area: true, rows: 2, full: true })}</div>`;
    if (w.step === 2) body = `<div class="mb-4 flex flex-wrap items-center gap-3"><p class="flex-1 text-sm text-slate-500">Plans for <b>${P_CATEGORIES[d.cat].label}</b>. Prices + 18% GST.</p>${seg('wizCycle', [['monthly', 'Monthly'], ['yearly', 'Yearly · 2 months free']], d.cycle)}</div>
      <div class="grid gap-4 md:grid-cols-3">${Object.entries(P_PLANS).filter(([, p]) => p.cat === d.cat).map(([k, p]) => `<button type="button" class="relative flex flex-col rounded-2xl border p-5 text-left transition ${d.plan === k ? 'border-teal-500 ring-4 ring-teal-500/10' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'}" data-p="wiz-plan" data-val="${k}">
        ${p.popular ? '<span class="absolute -top-2.5 right-4 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-950">Popular</span>' : ''}
        <p class="font-semibold text-slate-900 dark:text-white">${p.label}</p><p class="mt-2"><span class="text-2xl font-bold tabular-nums">${p.custom ? 'Custom' : inr(d.cycle === 'yearly' ? p.y : p.m)}</span>${p.custom ? '' : `<span class="text-sm text-slate-500"> / ${d.cycle === 'yearly' ? 'yr' : 'mo'}</span>`}</p>
        <p class="mt-1 text-xs text-slate-500">${p.limits.branches >= 99 ? 'Unlimited' : p.limits.branches} branch · ${p.limits.users >= 9999 ? 'unlimited' : p.limits.users} logins · ${p.limits.storage} GB</p>
        <p class="mt-3 text-xs text-slate-500">${p.modules.length} modules</p></button>`).join('')}</div>
      <div class="mt-5 grid gap-4 sm:grid-cols-2">${field('trial', 'Free trial', { value: d.trial, opts: [['0', 'No trial — invoice now'], ['7', '7 days'], ['14', '14 days'], ['30', '30 days']] })}</div>`;
    if (w.step === 3) body = moduleEditor({ cat: d.cat, plan: d.plan, overrides: d.overrides, scope: 'wiz' });
    if (w.step === 4) { ui.themeDraft = d.theme; body = themeEditor(d.theme, d.name || 'New Tenant', 'wiz'); }
    if (w.step === 5) body = `<p class="mb-4 text-sm text-slate-500">The Tenant Admin is the top account of this ${P_CATEGORIES[d.cat].label.toLowerCase()}. They get an invite link and set their own password — the platform never types it.</p>
      <div class="grid gap-4 sm:grid-cols-2">${field('owner', 'Full name', { value: d.owner, req: true, ph: 'Dr. Anita Sen' })}${field('phone', 'Mobile (WhatsApp)', { value: d.phone, req: true, mono: true, ph: '98300 12345' })}
      ${field('email', 'Email', { value: d.email, req: true, type: 'email', full: true, ph: 'owner@hospital.com' })}
      ${field('via', 'Send invite by', { value: d.via, opts: [['both', 'Email + WhatsApp'], ['email', 'Email only'], ['wa', 'WhatsApp only']] })}</div>
      <div class="mt-4">${note('sky', 'shield-check', 'If the Tenant Admin forgets the password later, the reset must be approved here (Access Requests) and opens a 5-minute window.')}</div>`;
    if (w.step === 6) { const p = P_PLANS[d.plan], mods = (() => { const s = new Set(p.modules); Object.entries(d.overrides).forEach(([k, v]) => v ? s.add(k) : s.delete(k)); return s; })();
      body = `<div class="grid gap-5 lg:grid-cols-2">
        <div class="space-y-4"><div class="flex items-center gap-3">${logo({ name: d.name, theme: d.theme }, 'h-12 w-12')}<div><p class="text-lg font-semibold">${esc(d.name)}</p><p class="text-sm text-slate-500">${esc(d.slug)}.hms.com · ${esc(d.city)}</p></div></div>
          ${dl([['Category', P_CATEGORIES[d.cat].label], ['Plan', `${p.label} · ${d.cycle}`], ['Price', p.custom ? 'Custom contract' : inr((d.cycle === 'yearly' ? p.y : p.m) * 1.18) + ' incl. GST'], ['Trial', d.trial === '0' ? 'None — invoice now' : d.trial + ' days'],
            ['Tenant Admin', esc(d.owner)], ['Invite to', esc(d.email)], ['Modules', mods.size + ' enabled'], ['Extras', Object.entries(d.overrides).filter(([, v]) => v).length + ' add-on(s)']])}</div>
        <div><p class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Provisioning will</p><ul class="space-y-2 text-sm">${['Reserve ' + d.slug + '.hms.com (wildcard DNS + TLS — instant)', 'Create tenant, first branch and ' + P_CATEGORIES[d.cat].label.toLowerCase() + ' roles', 'Enable ' + mods.size + ' modules and apply the theme', d.trial === '0' ? 'Issue the first GST invoice' : 'Start a ' + d.trial + '-day trial', 'Send the Tenant Admin invite'].map(x => `<li class="flex gap-2">${ico('check', 'mt-0.5 h-4 w-4 shrink-0 text-emerald-600')}${esc(x)}</li>`).join('')}</ul></div></div>`; }
    return {
      title: 'Add Tenant', sub: 'Category → plan → modules → theme → admin. Nothing is created until the last step.', crumbs: [['Tenants', 'tenants'], 'Add tenant'],
      actions: btn('ghost', 'Start over', 'rotate-ccw', 'data-p="wiz-reset"'),
      html: `<section class="${card}">${stepper}<form id="wizForm" class="p-5" novalidate>${body}</form>
        <div class="flex items-center gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/30">
          ${w.step ? btn('ghost', 'Back', 'arrow-left', 'data-p="wiz-back"') : ''}<span class="flex-1 text-xs text-slate-500">Step ${w.step + 1} of ${WSTEPS.length}</span>
          ${w.step === WSTEPS.length - 1 ? btn('primary', 'Create tenant', 'rocket', 'data-p="wiz-create"', 'h-10 px-5') : btn('primary', 'Continue', 'arrow-right', 'data-p="wiz-next"', 'h-10 px-5')}</div></section>`,
      after: () => { if (w.step === 1) slugHint(); if (w.step === 4) drawPreview(); },
    };
  };
  const slugCheck = s => !s ? 'Required' : !/^[a-z][a-z0-9-]{1,30}$/.test(s) ? 'Lowercase letters, numbers and “-”, starting with a letter' : RESERVED.includes(s) ? `“${s}” is reserved for the platform` : tBy(s) ? `${s}.hms.com is already taken` : '';
  function slugHint() { const el = $('#slugHint'), s = $('#wizForm [name=slug]')?.value || ''; if (!el) return; const e = s && slugCheck(s);
    el.className = `mt-1 block text-[11px] ${e ? 'text-rose-600' : 'text-emerald-600'}`; el.textContent = !s ? '' : e || `✓ ${s}.hms.com is available`; }
  function wizCollect() { const f = $('#wizForm'); if (!f) return; const fd = new FormData(f); for (const [k, v] of fd.entries()) if (k in ui.wiz.d && typeof ui.wiz.d[k] !== 'object') ui.wiz.d[k] = String(v).trim(); }
  function wizValidate() {
    const w = ui.wiz, d = w.d, f = $('#wizForm'); clearErr(f);
    if (w.step === 0 && !d.cat) { toast('Pick a category', '', 'amber', 'layout-grid'); return false; }
    if (w.step === 1) { if (!d.name) return setErr(f, 'name', 'Required'), false; const e = slugCheck(d.slug); if (e) return setErr(f, 'slug', e), false; if (!d.city) return setErr(f, 'city', 'Required'), false;
      if (d.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(d.gstin.toUpperCase())) return setErr(f, 'gstin', 'Not a valid GSTIN'), false; }
    if (w.step === 2 && !d.plan) { toast('Pick a plan', '', 'amber', 'gem'); return false; }
    if (w.step === 4 && contrast('#ffffff', d.theme.primary) < 4.5) { toast('Primary colour too light', 'White text needs 4.5:1 contrast — pick a darker primary.', 'rose', 'contrast'); return false; }
    if (w.step === 5) { if (!d.owner) return setErr(f, 'owner', 'Required'), false; if (!/^[6-9]\d{9}$/.test(d.phone.replace(/\s/g, ''))) return setErr(f, 'phone', '10-digit Indian mobile'), false;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return setErr(f, 'email', 'Valid email'), false; }
    return true;
  }

  /* module editor (wizard + tenant details) */
  function moduleEditor({ cat, plan: pk, overrides, scope, slug }) {
    const p = P_PLANS[pk], c = cat[0];
    const groups = [...new Set(P_MODULES.map(m => m.group))];
    return `<div class="mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">${badge('teal', 'In plan', 'check')}${badge('violet', 'Extra (billed add-on)', 'plus')}${badge('slate', 'Not offered for ' + P_CATEGORIES[cat].label, 'minus')}${badge('amber', 'Planned — not built yet', 'hammer')}</div>
      <div class="grid gap-4 lg:grid-cols-2">${groups.map(g => {
        const mods = P_MODULES.filter(m => m.group === g && m[c] !== '-'); if (!mods.length) return '';
        return `<div class="rounded-2xl border border-slate-200 dark:border-slate-700"><p class="border-b border-slate-100 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800">${g}</p>
          <div class="divide-y divide-slate-100 dark:divide-slate-800">${mods.map(m => {
            const inPlan = p.modules.includes(m.key), ov = overrides[m.key], on = ov === undefined ? inPlan : ov;
            const tag = m.core ? badge('slate', 'Always on') : inPlan ? (ov === false ? badge('rose', 'Removed') : badge('teal', 'In plan')) : on ? badge('violet', 'Extra') : m[c] === 'a' ? badge('slate', 'Add-on') : badge('slate', 'Higher plan');
            return `<div class="flex items-center gap-3 px-4 py-2.5"><div class="min-w-0 flex-1"><p class="text-[13px] font-medium text-slate-900 dark:text-white">${esc(m.label)}</p>
              <div class="mt-0.5 flex flex-wrap gap-1">${tag}${m.built ? '' : badge('amber', 'Planned', 'hammer')}</div></div>
              ${sw(on, `data-p="mod-toggle" data-scope="${scope}" data-key="${m.key}" ${slug ? `data-slug="${slug}"` : ''} ${m.core ? 'disabled' : ''} aria-label="${esc(m.label)}"`)}</div>`; }).join('')}</div></div>`; }).join('')}</div>`;
  }

  /* theme editor (wizard + tenant details). Platform Admin only. */
  function themeEditor(th, name, scope, slug) {
    return `<div class="grid gap-5 lg:grid-cols-5">
      <div class="space-y-5 lg:col-span-2">
        <div><p class="mb-2 text-[13px] font-medium text-slate-700 dark:text-slate-300">Preset palettes</p>
          <div class="grid grid-cols-4 gap-2 sm:grid-cols-7 lg:grid-cols-4">${P_PALETTES.map(p => `<button type="button" class="rounded-xl border p-2 text-center text-[11px] font-medium transition ${th.preset === p.key ? 'border-teal-500 ring-2 ring-teal-500/20' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'}" data-p="theme-preset" data-scope="${scope}" data-key="${p.key}">
            <span class="mx-auto mb-1 flex h-7 w-10 overflow-hidden rounded-lg"><span class="flex-1" style="background:${p.primary}"></span><span class="w-3" style="background:${p.accent}"></span></span>${p.label}</button>`).join('')}</div></div>
        <div class="grid grid-cols-2 gap-3">${[['primary', 'Primary'], ['accent', 'Accent']].map(([k, l]) => `<label class="block"><span class="mb-1.5 block text-[13px] font-medium text-slate-700 dark:text-slate-300">${l}</span>
          <div class="flex items-center gap-2 rounded-xl border border-slate-200 p-1.5 dark:border-slate-700"><input type="color" value="${th[k]}" class="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent" data-theme-input="${k}" data-scope="${scope}" />
          <span class="font-mono text-xs" id="hex-${k}">${th[k]}</span></div></label>`).join('')}</div>
        <div id="contrastBox"></div>
        <div class="grid grid-cols-2 gap-3">${btn('ghost', 'Upload logo', 'image-up', 'data-p="demo-upload"', 'h-9 px-3 w-full')}${btn('ghost', 'Login background', 'image', 'data-p="demo-upload"', 'h-9 px-3 w-full')}</div>
        ${note('sky', 'lock', 'Only the platform team can change a tenant’s theme. The Tenant Admin sees it but can’t edit it.')}
        ${scope === 'detail' ? btn('primary', 'Save theme', 'save', `data-p="theme-save" data-slug="${slug}"`, 'h-10 px-4 w-full') : ''}
      </div>
      <div class="lg:col-span-3"><p class="mb-2 text-[13px] font-medium text-slate-700 dark:text-slate-300">Live preview</p><div id="themePreview" data-name="${esc(name)}"></div></div></div>`;
  }
  function drawPreview() {
    const el = $('#themePreview'); if (!el) return; const th = ui.themeDraft, name = el.dataset.name || 'Tenant', r = contrast('#ffffff', th.primary);
    el.innerHTML = `<div class="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
      <div class="flex h-56">
        <div class="w-36 shrink-0 border-r border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div class="mb-3 flex items-center gap-2"><span class="grid h-7 w-7 place-items-center rounded-lg text-[10px] font-bold text-white" style="background:linear-gradient(135deg, ${th.primary}, ${th.accent})">${esc(initials(name))}</span><span class="truncate text-[11px] font-bold">${esc(name)}</span></div>
          ${['Dashboard', 'Patients', 'Appointments', 'Billing'].map((x, i) => `<div class="mb-1 rounded-lg px-2 py-1.5 text-[11px] font-medium" style="${i === 0 ? `background:${th.primary}1a;color:${th.primary}` : 'color:#64748b'}">${x}</div>`).join('')}
        </div>
        <div class="flex-1 p-4"><p class="text-sm font-bold text-slate-900 dark:text-white">Dashboard</p>
          <div class="mt-3 grid grid-cols-2 gap-2">${['Patients', 'Revenue'].map((x, i) => `<div class="rounded-xl bg-white p-2.5 shadow-card dark:bg-slate-900"><span class="block h-1.5 w-8 rounded-full" style="background:${i ? th.accent : th.primary}"></span><p class="mt-2 text-sm font-bold">${i ? '₹8.4L' : '3,482'}</p><p class="text-[10px] text-slate-500">${x}</p></div>`).join('')}</div>
          <div class="mt-3 flex gap-2"><span class="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white" style="background:${th.primary}">New appointment</span><span class="rounded-lg border px-3 py-1.5 text-[11px] font-semibold" style="border-color:${th.primary};color:${th.primary}">Export</span></div>
          <div class="mt-3 h-12 rounded-xl" style="background:linear-gradient(180deg, ${th.primary}33, transparent)"></div></div>
      </div>
      <div class="flex items-center gap-3 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"><span class="text-[11px] text-slate-500">Login page</span>
        <div class="flex flex-1 items-center gap-2 rounded-xl p-2" style="background:linear-gradient(120deg, ${th.primary}, ${th.accent})"><span class="rounded-lg bg-white/90 px-2 py-1 text-[10px] font-bold" style="color:${th.primary}">${esc(name)}</span><span class="ml-auto rounded-md bg-white px-2 py-1 text-[10px] font-semibold" style="color:${th.primary}">Sign in</span></div></div></div>`;
    const ok = r >= 4.5;
    $('#contrastBox').innerHTML = note(ok ? 'emerald' : 'rose', ok ? 'circle-check' : 'triangle-alert', `White text on primary: <b>${r.toFixed(2)} : 1</b> — ${ok ? 'passes WCAG AA' : 'too light. Needs 4.5 : 1; saving is blocked.'}`);
    ['primary', 'accent'].forEach(k => { const h = $('#hex-' + k); if (h) h.textContent = th[k]; });
    icons();
  }

  /* ---------- Tenant details ---------- */
  const TTABS = [['overview', 'Overview', 'layout-dashboard'], ['setup', 'Setup', 'list-checks'], ['users', 'Users', 'users'], ['modules', 'Modules', 'blocks'], ['theme', 'Theme', 'palette'], ['billing', 'Subscription & payments', 'gem'], ['security', 'Security', 'shield-check'], ['activity', 'Activity', 'history'], ['notes', 'Notes', 'notebook-pen']];
  PAGES.tenant = (slug, tab = 'overview') => {
    const t = tBy(slug); if (!t) return { title: 'Tenant not found', html: note('rose', 'circle-x', 'No tenant with that subdomain.') };
    const p = plan(t), mods = modsOf(t), dl_ = daysTo(t.renews);
    const head = `<section class="${card} mb-5 overflow-hidden"><div class="h-16" style="background:linear-gradient(110deg, ${t.theme.primary}, ${t.theme.accent})"></div>
      <div class="-mt-8 flex flex-wrap items-end gap-4 px-5 pb-4"><span class="rounded-2xl ring-4 ring-white dark:ring-slate-900">${logo(t, 'h-16 w-16 text-lg')}</span>
        <div class="min-w-0 flex-1 pt-9"><div class="flex flex-wrap items-center gap-2"><h2 class="text-xl font-bold text-slate-900 dark:text-white">${esc(t.name)}</h2>${statusBadge(t)}${catBadge(t.cat)}${subBadge(t)}</div>
          <p class="text-sm text-slate-500">${ico('globe', 'inline h-3.5 w-3.5')} ${t.slug}.hms.com · ${esc(t.city)} · customer since ${fmtDate(t.since)}</p></div>
        <div class="flex flex-wrap items-center gap-2"><label class="mr-2 flex items-center gap-2 text-sm font-medium">Active ${sw(t.status === 'active', `data-p="tenant-toggle" data-slug="${t.slug}" aria-label="Tenant active"`)}</label>
          ${btn('ghost', 'Persona access', 'venetian-mask', `data-p="persona-start" data-slug="${t.slug}"`)}${btn('primary', 'Record payment', 'badge-indian-rupee', `data-p="record-pay" data-slug="${t.slug}"`)}</div></div>
      <nav class="flex gap-5 overflow-x-auto border-t border-slate-100 px-5 pt-3 thin-scroll dark:border-slate-800">${TTABS.map(([k, l, i]) => `<button class="ptab ${k === tab ? 'active' : ''} inline-flex items-center gap-1.5" data-go="tenant/${slug}/${k}">${ico(i, 'h-3.5 w-3.5')}${l}</button>`).join('')}</nav></section>`;
    let html = '';
    const meter = (icon, label, used, max, unit = '') => { const pct = max >= 9999 ? 8 : used / max * 100, tn = pct > 90 ? 'rose' : pct > 75 ? 'amber' : 'teal';
      return `<div><div class="mb-1.5 flex items-center gap-2 text-sm">${ico(icon, 'h-4 w-4 text-slate-400')}<span class="flex-1 text-slate-600 dark:text-slate-300">${label}</span><span class="font-semibold tabular-nums">${used.toLocaleString('en-IN')}${unit}</span><span class="text-xs text-slate-400">/ ${max >= 9999 || max >= 99 && label === 'Branches' ? 'Unlimited' : max.toLocaleString('en-IN') + unit}</span></div>${bar(pct, tn)}</div>`; };
    if (tab === 'overview') html = `<div class="grid gap-5 xl:grid-cols-3">
      <div class="space-y-5 xl:col-span-2">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">${tile('users', 'teal', 'Total users', usersOf(t).toLocaleString('en-IN'))}${tile('git-branch', 'sky', 'Branches', t.branches)}
          ${tile(t.cat === 'shop' ? 'shopping-bag' : 'heart-pulse', 'rose', t.cat === 'shop' ? 'Bills this month' : 'Patients', (t.cat === 'shop' ? 2140 : t.patients).toLocaleString('en-IN'))}${tile('blocks', 'violet', 'Modules on', mods.size)}</div>
        <section class="${card} p-5"><h3 class="mb-4 font-semibold">Tenant details</h3>${dl([['Legal / display name', esc(t.name)], ['Category', P_CATEGORIES[t.cat].label], ['Subdomain', t.slug + '.hms.com'], ['GSTIN', `<span class="font-mono">${esc(t.gstin)}</span>`],
          ['Tenant Admin', esc(t.owner)], ['Admin email', esc(t.email)], ['Admin phone', `<span class="font-mono">${esc(t.phone)}</span>`], ['City', esc(t.city)], ['Isolation tier', t.plan === 'enterprise' ? 'Dedicated database' : 'Shared (RLS)'], ['Last activity', esc(t.lastActive)]])}</section>
        <div class="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-rose-300 p-5 dark:border-rose-500/30">
          <div class="min-w-0 flex-1"><p class="font-semibold text-slate-900 dark:text-white">Danger zone</p><p class="text-sm text-slate-500">Export all data, or schedule deletion (Owner only — purged after 90 days).</p></div>
          ${btn('ghost', 'Export data', 'download', `data-p="export-data" data-slug="${t.slug}"`)}${btn('dangerGhost', 'Delete tenant', 'trash-2', `data-p="delete-tenant" data-slug="${t.slug}"`)}</div>
      </div>
      <div class="space-y-5">
        <section class="${card} p-5"><div class="flex items-center gap-3"><span class="grid h-10 w-10 place-items-center rounded-xl ${TONES.teal}">${ico('gem')}</span><div class="flex-1"><p class="font-semibold">${esc(p.label)}</p><p class="text-xs text-slate-500">${p.custom ? 'Custom contract' : inr(priceOf(t))} / ${t.cycle === 'yearly' ? 'year' : 'month'} + GST</p></div>${subBadge(t)}</div>
          <div class="mt-4 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60"><p class="flex justify-between"><span class="text-slate-500">${dl_ < 0 ? 'Ended on' : 'Renews on'}</span><b>${fmtDate(t.renews)}</b></p><p class="mt-1 flex justify-between"><span class="text-slate-500">Status</span><b class="${dl_ < 0 ? 'text-rose-600' : ''}">${daysLabel(t)}</b></p></div>
          <div class="mt-4 space-y-4">${meter('key-round', 'Staff logins', usersOf(t), p.limits.users)}${meter('git-branch', 'Branches', t.branches, p.limits.branches)}${meter('hard-drive', 'Storage', t.storage, p.limits.storage, ' GB')}</div>
          <div class="mt-4">${btn('soft', 'Manage subscription', 'arrow-right', `data-go="tenant/${t.slug}/billing"`, 'h-9 px-3 w-full')}</div></section>
        ${t.statusLog.length ? `<section class="${card} p-5"><h3 class="mb-3 font-semibold">Status history</h3><ul class="space-y-3">${t.statusLog.slice().reverse().map(s => `<li class="flex gap-3 text-sm"><span class="grid h-7 w-7 shrink-0 place-items-center rounded-lg ${TONES[s.to === 'active' ? 'emerald' : 'rose']}">${ico(s.to === 'active' ? 'power' : 'ban', 'h-3.5 w-3.5')}</span><div><p><b>${s.to === 'active' ? 'Reactivated' : 'Deactivated'}</b> · ${esc(s.reason)}</p>${s.note ? `<p class="text-xs text-slate-500">${esc(s.note)}</p>` : ''}<p class="text-[11px] text-slate-400">${esc(s.by)} · ${esc(s.at)}</p></div></li>`).join('')}</ul></section>` : ''}
      </div></div>`;
    if (tab === 'users') { const total = usersOf(t), rows = Object.entries(t.users).sort((a, b) => b[1] - a[1]);
      const people = [[t.owner, 'Tenant Admin', 'Today, 09:20', 'active'], ...rows.filter(([r]) => r !== 'Admin').slice(0, 5).map(([r], i) => [['Rohit Sen', 'Mitali Das', 'Arjun Paul', 'Nasreen Khan', 'Deepak Roy'][i], r, ['Today, 08:55', 'Today, 10:02', 'Yesterday', '3 d ago', '—'][i], i === 4 ? 'invited' : 'active'])];
      html = `<div class="grid gap-5 xl:grid-cols-3">
        <section class="${card} p-5"><h3 class="font-semibold">Users by role</h3><p class="mb-4 text-xs text-slate-500">${total.toLocaleString('en-IN')} total · plan allows ${p.limits.users >= 9999 ? 'unlimited' : p.limits.users}</p>
          <div class="space-y-3">${rows.map(([r, n]) => `<div><div class="mb-1 flex justify-between text-sm"><span>${esc(r)}</span><b class="tabular-nums">${n.toLocaleString('en-IN')}</b></div>${bar(n / total * 100)}</div>`).join('')}</div></section>
        <section class="${card} xl:col-span-2">${cardHead('Accounts', 'Names and roles only. Patient records are never visible to the platform (DPDP).')}
          ${table(['User', 'Role', 'Last sign-in', 'Status'], people.map(([n, r, l, s]) => `<tr>${td0(`<div class="flex items-center gap-3"><span class="grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${TONES[r === 'Tenant Admin' ? 'teal' : 'slate']}">${initials(n)}</span><span class="font-medium">${esc(n)}</span></div>`)}${td(r === 'Tenant Admin' ? badge('teal', r, 'crown') : esc(r))}${td(esc(l))}${td(s === 'active' ? badge('emerald', 'Can sign in') : badge('amber', 'Invited'))}</tr>`).join(''), { min: '560px' })}
          <p class="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800">Showing a sample. ${(total - people.length).toLocaleString('en-IN')} more accounts.</p></section></div>`; }
    if (tab === 'modules') html = `<section class="${card}">${cardHead('Modules', `Plan <b>${esc(p.label)}</b> gives ${p.modules.length}. Switching on something outside the plan makes it an <b>Extra</b> (billed add-on).`, btn('ghost', 'Change plan', 'repeat', `data-p="change-plan" data-slug="${t.slug}"`))}<div class="p-5">${moduleEditor({ cat: t.cat, plan: t.plan, overrides: t.overrides, scope: 'detail', slug: t.slug })}</div></section>`;
    if (tab === 'theme') { if (!ui.themeDraft || ui.themeDraftFor !== slug) { ui.themeDraft = { ...t.theme }; ui.themeDraftFor = slug; }
      html = `<section class="${card}">${cardHead('Theme & branding', 'Applied to every user of this tenant at their next page load.')}<div class="p-5">${can('*') ? themeEditor(ui.themeDraft, t.name, 'detail', slug) : note('amber', 'lock', 'Only an Owner can change themes.')}</div></section>`; }
    if (tab === 'billing') { const pays = S.payments.filter(x => x.tenant === slug);
      html = `<div class="grid gap-5 xl:grid-cols-3">
        <section class="${card} p-5"><div class="flex items-center justify-between"><h3 class="font-semibold">Subscription</h3>${subBadge(t)}</div>
          <div class="mt-4">${dl([['Plan', esc(p.label)], ['Cycle', t.cycle], ['Invoice due', inr(dueOf(t)) + ' <span class="text-xs font-normal text-slate-400">incl. GST</span>'], [dl_ < 0 ? 'Ended' : 'Renews', fmtDate(t.renews)]])}</div>
          ${t.subStatus === 'expired' ? `<div class="mt-4">${note('rose', 'calendar-x', '<b>Expired.</b> Tenant Admin sees only the Renew screen; other staff see “contact your organisation”.')}</div>` : t.subStatus === 'grace' ? `<div class="mt-4">${note('amber', 'hourglass', `<b>Grace period</b> — ${7 + dl_} day(s) left before access stops.`)}</div>` : ''}
          <div class="mt-4 flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-700"><span class="text-sm font-medium">Subscription active</span>${sw(['active', 'trial', 'grace'].includes(t.subStatus), `data-p="sub-toggle" data-slug="${t.slug}" aria-label="Subscription active"`)}</div>
          <div class="mt-3 grid gap-2">${btn('primary', 'Record payment', 'badge-indian-rupee', `data-p="record-pay" data-slug="${t.slug}"`, 'h-9 px-3 w-full')}${btn('ghost', 'Change plan', 'repeat', `data-p="change-plan" data-slug="${t.slug}"`, 'h-9 px-3 w-full')}${btn('ghost', 'Send renewal reminder', 'send', `data-p="remind" data-slug="${t.slug}"`, 'h-9 px-3 w-full')}</div></section>
        <section class="${card} xl:col-span-2">${cardHead('Payments from this tenant', 'Proofs submitted by the Tenant Admin, verified by Finance')}${payTable(pays)}</section></div>`; }
    if (tab === 'security') { const reqs = S.requests.filter(r => r.tenant === slug);
      html = `<div class="grid gap-5 xl:grid-cols-3"><section class="${card} p-5"><h3 class="mb-4 font-semibold">Access settings</h3>
          <div class="space-y-3 text-sm"><div class="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-700"><span>Support access consent<span class="block text-xs text-slate-500">Set by the Tenant Admin, not by us</span></span>${t.consent ? badge('emerald', 'Allowed', 'check') : badge('rose', 'Not allowed', 'x')}</div>
          <div class="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-700"><span>Tenant Admin 2-step</span>${badge('emerald', 'On', 'shield-check')}</div>
          <div class="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-700"><span>Single session per account</span>${badge('emerald', 'On')}</div></div>
          <div class="mt-4 grid gap-2">${btn('ghost', 'Persona access', 'venetian-mask', `data-p="persona-start" data-slug="${t.slug}"`, 'h-9 px-3 w-full')}${btn('ghost', 'Sign out all users', 'log-out', `data-p="purge" data-slug="${t.slug}"`, 'h-9 px-3 w-full')}</div></section>
        <section class="${card} xl:col-span-2">${cardHead('Password reset & persona requests', '')}${reqTable(reqs)}</section></div>`; }
    if (tab === 'setup') { const x = setupOf(t), f = flowFor(t);
      html = `<div class="grid gap-5 xl:grid-cols-3"><section class="${card} xl:col-span-2">${cardHead(`${f.label} setup flow · v${f.version}`, `${x.done} of ${x.st.length} steps done · steps for modules this tenant doesn’t have are skipped`, can('*') ? `<select class="adm-select" data-pc="tenant-flow" data-slug="${t.slug}" aria-label="Flow">${Object.entries(S.flows).map(([k, ff]) => `<option value="${k}" ${k === (t.flow || t.cat) ? 'selected' : ''}>${esc(ff.label)} flow</option>`).join('')}</select>` : '')}
        <ol class="divide-y divide-slate-100 dark:divide-slate-800">${x.st.map((s, i) => { const L = P_STEP_LIB[s.key], st = i < x.done ? 'done' : i === x.done ? 'next' : 'todo';
          return `<li class="flex items-center gap-3 px-5 py-3"><span class="grid h-8 w-8 shrink-0 place-items-center rounded-lg ${st === 'done' ? TONES.emerald : st === 'next' ? TONES.amber : TONES.slate}">${ico(st === 'done' ? 'check' : L.icon)}</span>
            <div class="min-w-0 flex-1"><p class="text-sm font-semibold">${esc(L.title)}${s.required ? '' : ' <span class="text-xs font-normal text-slate-400">· optional</span>'}</p><p class="text-xs text-slate-500">${esc(L.rule)}</p></div>
            ${st === 'done' ? badge('emerald', 'Done') : st === 'next' ? badge('amber', 'Next up' + (t.setupDays ? ` · ${t.setupDays} d` : '')) : ''}</li>`; }).join('')}</ol></section>
        <section class="${card} p-5"><h3 class="font-semibold">Progress</h3><p class="mt-3 text-3xl font-bold tabular-nums">${x.pct}%</p><div class="mt-2">${bar(x.pct, x.pct === 100 ? 'emerald' : 'teal')}</div>
          <p class="mt-3 text-sm text-slate-500">${x.done === x.st.length ? 'Setup complete — tenant is live.' : `Waiting on “${esc(P_STEP_LIB[x.next.key].title)}”.`}</p>
          ${x.done < x.st.length ? `<div class="mt-4 grid gap-2">${btn('ghost', 'Nudge Tenant Admin', 'send', `data-p="setup-nudge" data-slug="${t.slug}"`, 'h-9 px-3 w-full')}${btn('ghost', 'Simulate: step done', 'check', `data-p="setup-step" data-slug="${t.slug}"`, 'h-9 px-3 w-full')}</div>` : ''}
          ${f.settings.specialist ? `<p class="mt-4 text-xs text-slate-500">${ico('user-round-check', 'inline h-3.5 w-3.5')} Onboarding specialist: <b>Arif Hassan</b></p>` : ''}</section></div>`; }
    if (tab === 'activity') { const items = [...S.audit.filter(a => a.text.includes(esc(t.name)))];
      html = `<section class="${card}">${cardHead('Activity', 'Platform actions on this tenant')}<ul class="divide-y divide-slate-100 dark:divide-slate-800">${items.map(auditRow).join('') || '<li class="px-5 py-10 text-center text-sm text-slate-500">No platform activity yet.</li>'}</ul></section>`; }
    if (tab === 'notes') html = `<section class="${card}">${cardHead('Internal notes', 'Only the platform team sees these — never the tenant.')}
      <div class="p-5"><form id="noteForm" class="flex gap-2"><input name="text" class="field" placeholder="Add a note (call log, deal, warning…)" /><button class="h-10 shrink-0 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700" data-p="note-add" data-slug="${t.slug}" type="button">Add</button></form>
      <ul class="mt-4 space-y-3">${t.notes.slice().reverse().map(n => `<li class="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60"><p>${esc(n.text)}</p><p class="mt-1 text-[11px] text-slate-400">${esc(n.by)} · ${esc(n.at)}</p></li>`).join('') || '<li class="text-sm text-slate-500">No notes yet.</li>'}</ul></div></section>`;
    return { title: t.name, sub: '', crumbs: [['Tenants', 'tenants'], t.name], html: head + html, after: () => tab === 'theme' && drawPreview() };
  };

  /* ---------- Subscriptions ---------- */
  PAGES.subs = () => {
    const f = ui.subFilter, list = S.tenants.filter(t => f === 'all' || t.subStatus === f || (f === 'soon' && ['active', 'trial'].includes(t.subStatus) && daysTo(t.renews) >= 0 && daysTo(t.renews) <= 15));
    const n = s => S.tenants.filter(t => t.subStatus === s).length;
    const mrr = S.tenants.filter(t => t.status === 'active' && ['active', 'grace'].includes(t.subStatus)).reduce((a, t) => a + mrrOf(t), 0);
    return { title: 'Subscriptions', sub: 'Turning a subscription off asks for a reason and expires it at once. Turning it on without a payment needs a second approval.',
      html: `<div class="space-y-5"><div class="grid grid-cols-2 gap-3 lg:grid-cols-5">${tile('circle-check', 'emerald', 'Active', n('active'))}${tile('sparkles', 'sky', 'On trial', n('trial'))}${tile('hourglass', 'amber', 'Grace period', n('grace'))}${tile('calendar-x', 'rose', 'Expired / off', n('expired') + n('inactive'))}${tile('indian-rupee', 'teal', 'MRR (excl. GST)', inr(mrr))}</div>
      <section class="${card}"><div class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">${seg('subFilter', [['all', 'All'], ['soon', 'Renewing ≤ 15 days'], ['active', 'Active'], ['trial', 'Trial'], ['grace', 'Grace'], ['expired', 'Expired'], ['inactive', 'Off']], f)}</div>
      ${table(['Tenant', 'Plan', 'Cycle', 'Invoice due', 'Renews / ended', 'Status', 'Active', ''], list.map(t => `<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
        ${td0(`<button class="flex items-center gap-3 text-left" data-go="tenant/${t.slug}/billing">${logo(t, 'h-9 w-9 text-xs')}<span><span class="block font-medium text-slate-900 dark:text-white">${esc(t.name)}</span><span class="block text-xs text-slate-500">${P_CATEGORIES[t.cat].label}</span></span></button>`)}
        ${td(esc(plan(t).label))}${td(`<span class="capitalize">${t.cycle}</span>`)}${td(`<span class="font-semibold tabular-nums">${plan(t).custom && !t.customPrice ? 'Custom' : inr(dueOf(t))}</span>`, 'text-right')}
        ${td(`${fmtDate(t.renews)}<span class="block text-[11px] ${daysTo(t.renews) < 0 ? 'text-rose-500' : 'text-slate-400'}">${daysLabel(t)}</span>`)}${td(subBadge(t))}
        ${td(sw(['active', 'trial', 'grace'].includes(t.subStatus), `data-p="sub-toggle" data-slug="${t.slug}" aria-label="Subscription active"`))}
        ${td(`<div class="flex justify-end gap-1">${iconBtn('badge-indian-rupee', 'Record payment', `data-p="record-pay" data-slug="${t.slug}"`)}${iconBtn('send', 'Send reminder', `data-p="remind" data-slug="${t.slug}"`)}${iconBtn('repeat', 'Change plan', `data-p="change-plan" data-slug="${t.slug}"`)}</div>`, 'pr-4')}</tr>`).join(''), { min: '1000px', empty: 'No subscriptions in this view.' })}</section>
      ${note('sky', 'bell', 'Automatic reminders go to the Tenant Admin 15, 7, 3 and 1 days before the end date. After the end date: 7-day grace (works, red banner), then <b>expired</b> — Tenant Admin gets the Renew screen, other staff see “contact your organisation”.')}</div>` };
  };
  const extend = t => { const base = new Date(Math.max(new Date(today()), new Date(t.renews))); t.cycle === 'yearly' ? base.setFullYear(base.getFullYear() + 1) : base.setMonth(base.getMonth() + 1); t.renews = base.toISOString().slice(0, 10); t.subStatus = 'active'; };
  function toggleSub(slug) {
    if (!can('sub:toggle')) return deny('change subscriptions');
    const t = tBy(slug), on = ['active', 'trial', 'grace'].includes(t.subStatus);
    if (on) reasonModal({ title: 'Deactivate subscription', icon: 'calendar-x', tone: 'rose', subject: `<b>${esc(t.name)}</b> — subscription ends now. Tenant Admin will see the Renew screen; staff will see “contact your organisation”.`,
      reasons: ['Non-payment', 'Tenant asked to cancel', 'Plan migration', 'Fraud / chargeback', 'Other'], notify: true, ok: 'Deactivate subscription', danger: true,
      onOk: v => { t.subStatus = 'inactive'; audit('calendar-x', 'rose', `<b>${esc(me().name)}</b> deactivated the subscription of <b>${esc(t.name)}</b> — ${esc(v.reason)}`); toast('Subscription deactivated', t.name, 'rose', 'calendar-x'); render(); } });
    else { const d = new Date(); t.cycle === 'yearly' ? d.setFullYear(d.getFullYear() + 1) : d.setMonth(d.getMonth() + 1);
      reasonModal({ title: 'Activate subscription manually', icon: 'calendar-check', tone: 'emerald', subject: `No payment attached — this needs a <b>second approval</b> by another Owner/Finance member before it applies.`,
        reasons: ['Payment received offline', 'Goodwill extension', 'Contract signed', 'Other'], dateField: d.toISOString().slice(0, 10), ok: 'Send for approval',
        onOk: v => { S.approvals.push({ id: 'AP-' + Date.now(), kind: 'extension', tenant: slug, until: v.until, reason: v.reason, by: S.me, label: `Manual activation of ${t.name} until ${fmtDate(v.until)} (${v.reason})` });
          audit('user-check', 'violet', `<b>${esc(me().name)}</b> requested manual activation of <b>${esc(t.name)}</b> until ${fmtDate(v.until)} — waiting for second approval`);
          toast('Sent for second approval', 'Another Owner/Finance member must approve it on the Payments page.', 'violet', 'user-check'); render(); } }); }
  }

  /* ---------- Payments (manual verification) ---------- */
  const payStatus = p => ({ pending: badge('amber', 'Pending verification', 'clock'), verified: badge('emerald', 'Verified', 'badge-check'), rejected: badge('rose', 'Rejected', 'x'), partial: badge('violet', 'Partly paid', 'split'), approval: badge('violet', 'Awaiting 2nd approval', 'user-check') })[p.status];
  function payTable(list) {
    return table(['Payment', 'Tenant', 'UTR / reference', 'Paid on', 'Into', 'Amount', 'Status', ''], list.map(p => { const t = tBy(p.tenant), acc = S.accounts.find(a => a.id === p.account), dup = S.payments.some(x => x !== p && x.utr === p.utr);
      return `<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">${td0(`<span class="font-mono text-[13px] font-semibold">${p.id}</span><span class="block text-[11px] text-slate-400">${esc(p.invoice)}</span>`)}
        ${td(`<button class="text-left font-medium hover:text-teal-700" data-go="tenant/${t.slug}/billing">${esc(t.name)}</button><span class="block text-[11px] text-slate-400">${esc(p.period)}</span>`)}
        ${td(`<span class="font-mono text-[13px]">${esc(p.utr)}</span><span class="block text-[11px] text-slate-400">${p.method}${dup ? ' · <b class="text-rose-500">duplicate UTR</b>' : ''}</span>`)}${td(fmtDate(p.paidOn))}${td(`<span class="text-xs">${esc(acc ? acc.label : '—')}</span>`)}
        ${td(`<span class="font-semibold tabular-nums">${inr(p.amount)}</span><span class="block text-[11px] text-slate-400">due ${inr(dueOf(t))}</span>`, 'text-right')}${td(payStatus(p) + (p.rejectReason ? `<span class="mt-0.5 block text-[11px] text-rose-500">${esc(p.rejectReason)}</span>` : ''))}
        ${td(`<div class="flex justify-end gap-1">${iconBtn('file-search', 'View proof', `data-p="pay-proof" data-id="${p.id}"`)}${p.status === 'pending' ? btn('soft', 'Verify', 'badge-check', `data-p="pay-verify" data-id="${p.id}"`, 'h-8 px-2.5') + iconBtn('x', 'Reject', `data-p="pay-reject" data-id="${p.id}"`) : ''}</div>`, 'pr-4')}</tr>`; }).join(''), { min: '1060px', empty: 'No payments here.' });
  }
  PAGES.payments = () => {
    const tab = ui.payTab, list = S.payments.filter(p => tab === 'all' || p.status === tab || (tab === 'verified' && p.status === 'partial'));
    const n = s => S.payments.filter(p => p.status === s).length;
    const appr = S.approvals.length ? `<section class="${card} border-violet-200 dark:border-violet-500/30">${cardHead('Waiting for second approval', 'Maker–checker: verifications above ₹50,000 and manual activations. The person who recorded it can’t approve it.')}
      <ul class="divide-y divide-slate-100 dark:divide-slate-800">${S.approvals.map(a => { const by = S.team.find(m => m.id === a.by), self = a.by === S.me;
        return `<li class="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"><span class="grid h-8 w-8 place-items-center rounded-lg ${TONES.violet}">${ico('user-check')}</span><div class="min-w-0 flex-1"><p class="font-medium">${esc(a.label)}</p><p class="text-xs text-slate-500">Recorded by ${esc(by.name)} (${P_ROLES[by.role].label})</p></div>
          ${self ? `<span class="text-xs text-slate-500">${ico('info', 'inline h-3.5 w-3.5')} Switch member to approve</span>` : ''}${btn('ghost', 'Decline', 'x', `data-p="appr-no" data-id="${a.id}"`, 'h-8 px-2.5')}${btn('primary', 'Approve', 'check', `data-p="appr-ok" data-id="${a.id}" ${self || !can('payment:verify') ? 'disabled' : ''}`, 'h-8 px-3')}</li>`; }).join('')}</ul></section>` : '';
    return { title: 'Payments', sub: 'Tenants pay by bank transfer or UPI and upload proof. Match each one against the bank statement, then verify — the subscription extends automatically.',
      actions: btn('ghost', 'Receiving accounts', 'landmark', 'data-go="accounts"'),
      html: `<div class="space-y-5">${appr}
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">${tile('clock', 'amber', 'Pending verification', n('pending'))}${tile('user-check', 'violet', 'Second approval', S.approvals.length)}${tile('badge-check', 'emerald', 'Verified (30 days)', inr(S.payments.filter(p => p.status === 'verified').reduce((a, p) => a + (p.verifiedAmount || p.amount), 0)))}${tile('x', 'rose', 'Rejected', n('rejected'))}</div>
        <section class="${card}"><div class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">${seg('payTab', [['pending', 'Pending', n('pending')], ['verified', 'Verified', n('verified') + n('partial')], ['rejected', 'Rejected', n('rejected')], ['all', 'All']], tab)}</div>${payTable(list)}</section>
        <section class="${card} p-5"><h3 class="font-semibold">How the flow works</h3><ol class="mt-4 grid gap-3 text-sm md:grid-cols-5">${[['receipt', 'Invoice issued', 'GST invoice to Tenant Admin'], ['landmark', 'Tenant pays', 'Bank / UPI into a receiving account'], ['upload', 'Proof uploaded', 'UTR, amount, date, screenshot'], ['search-check', 'Finance verifies', 'Matched with bank statement'], ['calendar-check', 'Auto-extend', 'Subscription + receipt + unlock']].map(([i, a, b], k) => `<li class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><span class="flex items-center gap-2 font-semibold"><span class="grid h-6 w-6 place-items-center rounded-full bg-teal-600 text-[11px] text-white">${k + 1}</span>${a}</span><p class="mt-1 text-xs text-slate-500">${b}</p></li>`).join('')}</ol></section></div>` };
  };
  function verifyPayment(id) {
    if (!can('payment:verify')) return deny('verify payments');
    const p = S.payments.find(x => x.id === id), t = tBy(p.tenant), due = dueOf(t), dup = S.payments.some(x => x !== p && x.utr === p.utr && x.status === 'verified');
    modal({ title: 'Verify payment', icon: 'badge-check', tone: 'emerald', size: 'max-w-md', sub: `${esc(t.name)} · ${esc(p.invoice)} · due <b>${inr(due)}</b>`, ok: 'Verify payment',
      body: `${dup ? note('rose', 'triangle-alert', 'This UTR was already verified on another payment. Check before continuing.') + '<div class="h-3"></div>' : ''}
        <div class="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">${dl([['UTR', `<span class="font-mono">${esc(p.utr)}</span>`], ['Method', p.method], ['Claimed amount', inr(p.amount)], ['Paid on', fmtDate(p.paidOn)]])}</div>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">${field('amt', 'Amount received in bank', { value: p.amount, type: 'number', req: true })}${field('date', 'Credited on', { type: 'date', value: p.paidOn, req: true })}
        ${field('acc', 'Received into', { value: p.account, opts: S.accounts.map(a => [a.id, a.label]), full: true })}</div>
        <label class="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" name="match" class="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"> I found this credit in the bank statement</label><span id="matchErr" class="hidden text-xs font-medium text-rose-600">Confirm you matched it</span>
        <p class="mt-3 text-xs text-slate-500">Less than due → marked <b>partly paid</b>, no extension. Above ₹50,000 → needs a <b>second approval</b>.</p>`,
      onSubmit: (f, fd) => {
        const amt = +fd.get('amt'); if (!amt || amt <= 0) return setErr(f, 'amt', 'Enter the amount'), false;
        if (!fd.get('match')) { $('#matchErr').classList.remove('hidden'); return false; }
        p.verifiedAmount = amt; p.account = fd.get('acc'); p.verifiedBy = me().name;
        if (amt < due) { p.status = 'partial'; audit('split', 'violet', `<b>${esc(me().name)}</b> recorded partial payment ${inr(amt)} of ${inr(due)} from <b>${esc(t.name)}</b>`); toast('Marked as partly paid', `${inr(due - amt)} still due — subscription not extended. Tenant notified.`, 'violet', 'split'); render(); return; }
        if (amt > 50000) { p.status = 'approval'; S.approvals.push({ id: 'AP-' + Date.now(), kind: 'payment', pay: p.id, tenant: t.slug, by: S.me, label: `${inr(amt)} from ${t.name} (${p.method} ${p.utr})` });
          audit('user-check', 'violet', `<b>${esc(me().name)}</b> verified ${inr(amt)} from <b>${esc(t.name)}</b> — waiting for second approval`); toast('Sent for second approval', 'Above ₹50,000 — another Owner/Finance member must approve.', 'violet', 'user-check'); render(); return; }
        applyPayment(p, t); return false;   // runSteps opened its own dialog — keep it
      } });
  }
  function applyPayment(p, t) {
    runSteps({ title: 'Applying payment', icon: 'badge-check', steps: ['Marking invoice ' + p.invoice + ' as paid', 'Extending subscription by one ' + (t.cycle === 'yearly' ? 'year' : 'month'), 'Generating receipt PDF', 'Emailing receipt to the Tenant Admin', 'Unlocking modules for signed-in staff'],
      done: { title: 'Payment verified', text: `${esc(t.name)} is active until <b>${'<span id="newEnd"></span>'}</b>.` },
      onDone: () => { p.status = 'verified'; const was = t.subStatus; extend(t); audit('badge-check', 'emerald', `<b>${esc(me().name)}</b> verified ${inr(p.verifiedAmount || p.amount)} from <b>${esc(t.name)}</b> (${p.method} ${esc(p.utr)}) — ${was} → active until ${fmtDate(t.renews)}`);
        setTimeout(() => { const e = $('#newEnd'); if (e) e.textContent = fmtDate(t.renews); }, 30); } });
  }
  function recordPayment(slug) {
    if (!can('payment:verify')) return deny('record payments');
    const t = tBy(slug);
    modal({ title: 'Record a payment', icon: 'badge-indian-rupee', size: 'max-w-md', sub: `${esc(t.name)} paid outside the portal (e.g. cheque or a transfer they didn’t upload).`, ok: 'Add to verification queue',
      body: `<div class="grid gap-4 sm:grid-cols-2">${field('utr', 'UTR / cheque no.', { req: true, mono: true })}${field('method', 'Method', { opts: ['NEFT', 'IMPS', 'RTGS', 'UPI', 'Cheque'] })}${field('amt', 'Amount', { type: 'number', value: dueOf(t), req: true })}${field('date', 'Paid on', { type: 'date', value: today(), req: true })}
        ${field('acc', 'Into account', { opts: S.accounts.filter(a => a.active).map(a => [a.id, a.label]), full: true })}</div>`,
      onSubmit: (f, fd) => { if (!fd.get('utr')) return setErr(f, 'utr', 'Required'), false;
        S.payments.unshift({ id: 'PAY-' + (3110 + S.payments.length), tenant: slug, invoice: 'HMS/26-27/00' + (150 + S.payments.length), amount: +fd.get('amt'), utr: fd.get('utr'), method: fd.get('method'), paidOn: fd.get('date'), account: fd.get('acc'), submitted: 'just now', by: me().name, status: 'pending', proof: '—', period: t.cycle === 'yearly' ? 'Next year' : 'Next month' });
        ui.payTab = 'pending'; toast('Payment recorded', 'It’s in the Pending tab — verify it after checking the bank statement.', 'teal', 'badge-indian-rupee'); go('payments'); } });
  }

  /* ---------- Receiving accounts ---------- */
  const qrSvg = text => { try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag(3, 0); } catch (e) { return ''; } };
  PAGES.accounts = () => ({
    title: 'Receiving Accounts', sub: 'Where tenants send subscription money. The default account is printed on every invoice and the tenant’s Renew screen.',
    actions: btn('primary', 'Add account', 'plus', 'data-p="acc-add"', 'h-10 px-4'),
    html: `<div class="space-y-5">${note('amber', 'shield-alert', 'Changing where money goes is the most common fraud. Adding or editing an account needs your authenticator code, alerts every Owner, and is written to the audit log.')}
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">${S.accounts.map(a => `<article class="${card} flex flex-col p-5 ${a.active ? '' : 'opacity-60'}">
        <div class="flex items-start gap-3"><span class="grid h-11 w-11 place-items-center rounded-xl ${TONES[a.type === 'upi' ? 'violet' : 'sky']}">${ico(a.type === 'upi' ? 'qr-code' : 'landmark', 'h-5 w-5')}</span>
          <div class="min-w-0 flex-1"><p class="font-semibold text-slate-900 dark:text-white">${esc(a.label)}</p><p class="truncate text-xs text-slate-500">${esc(a.holder)}</p></div>
          <div class="flex flex-col items-end gap-1">${a.isDefault ? badge('teal', 'Default', 'star') : ''}${a.active ? badge('emerald', 'Active') : badge('slate', 'Inactive')}</div></div>
        <div class="mt-4 flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">${a.type === 'upi' ? `<div class="flex items-center gap-3"><div class="rounded-lg bg-white p-1.5 [&_svg]:h-20 [&_svg]:w-20">${qrSvg(`upi://pay?pa=${a.vpa}&pn=HMS Cloud`)}</div><div>${dl([['UPI ID', `<span class="font-mono">${esc(a.vpa)}</span>`]])}</div></div>`
          : dl([['Bank', esc(a.bank)], ['Account no.', `<span class="font-mono">••••${esc(a.number.slice(-4))}</span>`], ['IFSC', `<span class="font-mono">${esc(a.ifsc)}</span>`], ['Branch', esc(a.branch)]])}</div>
        <div class="mt-4 flex items-center gap-2">${a.isDefault ? '' : btn('ghost', 'Make default', 'star', `data-p="acc-default" data-id="${a.id}" ${a.active ? '' : 'disabled'}`, 'h-8 px-2.5')}<span class="flex-1"></span>
          <label class="flex items-center gap-2 text-xs font-medium text-slate-500">Active ${sw(a.active, `data-p="acc-toggle" data-id="${a.id}" ${a.isDefault ? 'disabled title="Make another account default first"' : ''}`)}</label></div></article>`).join('')}</div></div>`,
  });

  /* ---------- Plans & modules ---------- */
  PAGES.plans = () => {
    const c = ui.planCat, plans = Object.entries(P_PLANS).filter(([, p]) => p.cat === c), k = c[0];
    const mark = v => v === 'i' ? `<span class="text-emerald-600">${ico('circle-check', 'mx-auto h-4 w-4')}</span>` : v === 'a' ? `<span class="text-violet-500" title="Add-on">${ico('circle-plus', 'mx-auto h-4 w-4')}</span>` : `<span class="text-slate-300">—</span>`;
    return { title: 'Plans & Modules', sub: 'Each category has its own plans. Editing a plan creates a new version — current subscribers keep theirs until renewal.',
      html: `<div class="space-y-5"><div class="flex flex-wrap items-center gap-3">${seg('planCat', Object.entries(P_CATEGORIES).map(([key, x]) => [key, ico(x.icon, 'h-3.5 w-3.5') + x.label]), c)}<p class="text-sm text-slate-500">${P_CATEGORIES[c].desc}</p></div>
        <div class="grid gap-4 md:grid-cols-3">${plans.map(([pk, p]) => `<article class="${card} relative flex flex-col p-5 ${p.popular ? 'ring-2 ring-teal-500/30' : ''}">
          ${p.popular ? '<span class="absolute -top-2.5 right-4 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-950">Most popular</span>' : ''}
          <div class="flex items-center gap-3"><span class="grid h-10 w-10 place-items-center rounded-xl ${TONES[P_CATEGORIES[c].tone]}">${ico(P_CATEGORIES[c].icon)}</span><div><p class="font-semibold">${p.label}</p><p class="text-xs text-slate-500">v1 · ${S.tenants.filter(t => t.plan === pk).length} tenant(s)</p></div></div>
          <p class="mt-4"><span class="text-3xl font-bold tabular-nums">${p.custom ? 'Custom' : inr(p.m)}</span>${p.custom ? '' : '<span class="text-sm text-slate-500"> / month</span>'}</p>
          <p class="text-[11px] text-slate-400">${p.custom ? 'Per contract' : `${inr(p.y)} / year (2 months free) · + GST`}</p>
          <ul class="mt-4 space-y-1.5 text-[13px] text-slate-600 dark:text-slate-300"><li class="flex gap-2">${ico('git-branch', 'h-4 w-4 text-slate-400')}${p.limits.branches >= 99 ? 'Unlimited' : p.limits.branches} branch(es)</li><li class="flex gap-2">${ico('key-round', 'h-4 w-4 text-slate-400')}${p.limits.users >= 9999 ? 'Unlimited' : p.limits.users} staff logins</li><li class="flex gap-2">${ico('hard-drive', 'h-4 w-4 text-slate-400')}${p.limits.storage} GB storage</li></ul>
          <p class="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">${p.modules.length} modules</p>
          <ul class="mt-2 flex-1 space-y-1">${p.modules.map(m => `<li class="flex items-center gap-2 text-[13px]">${ico('check', 'h-3.5 w-3.5 shrink-0 text-emerald-600')}<span class="flex-1">${esc(P_MOD[m].label)}</span>${P_MOD[m].built ? '' : badge('amber', 'Planned')}</li>`).join('')}</ul>
          <div class="mt-5">${btn('ghost', 'Edit (new version)', 'pencil', 'data-p="plan-edit"', 'h-9 px-3 w-full')}</div></article>`).join('')}</div>
        <section class="${card}">${cardHead('Module catalogue — all categories', `${ico('circle-check', 'inline h-3.5 w-3.5 text-emerald-600')} included in category · ${ico('circle-plus', 'inline h-3.5 w-3.5 text-violet-500')} add-on · — not offered. “Planned” modules are designed but not built yet.`)}
          ${table(['Module', 'Group', 'Clinic', 'Medical Shop', 'Hospital', 'Status'], P_MODULES.map(m => `<tr class="${m[k] === '-' ? 'opacity-50' : ''}">${td0(`<span class="font-medium">${esc(m.label)}</span>`)}${td(`<span class="text-xs text-slate-500">${m.group}</span>`)}${td(mark(m.c), 'text-center')}${td(mark(m.s), 'text-center')}${td(mark(m.h), 'text-center')}${td(m.built ? badge('emerald', 'Built in demo', 'check') : badge('amber', 'Planned', 'hammer'))}</tr>`).join(''), { min: '760px' })}</section></div>` };
  };

  /* ---------- Access requests ---------- */
  function reqTable(list) {
    return `<ul class="divide-y divide-slate-100 dark:divide-slate-800">${list.map(r => { const t = tBy(r.tenant);
      const st = r.status === 'pending' ? badge('amber', 'Waiting', 'clock') : r.status === 'window' ? badge('violet', 'Window open', 'timer') : r.status === 'completed' ? badge('emerald', 'Completed', 'check') : r.status === 'expired' ? badge('slate', 'Expired') : r.status === 'rejected' ? badge('rose', 'Rejected') : r.status === 'active' ? badge('violet', 'Session active', 'venetian-mask') : badge('rose', 'No consent', 'lock');
      let act = '';
      if (r.type === 'reset' && r.status === 'pending') act = btn('ghost', 'Reject', 'x', `data-p="req-reject" data-id="${r.id}"`, 'h-8 px-2.5') + btn('primary', 'Approve · open 5 min', 'key-round', `data-p="req-approve" data-id="${r.id}"`, 'h-8 px-3');
      if (r.type === 'reset' && r.status === 'window') act = `<span class="rounded-lg bg-violet-50 px-2.5 py-1 font-mono text-sm font-bold text-violet-700 dark:bg-violet-500/10 dark:text-violet-300" data-countdown="${r.windowEnds}">5:00</span>` + btn('ghost', 'Simulate: admin finishes reset', 'check', `data-p="req-done" data-id="${r.id}"`, 'h-8 px-2.5');
      if (r.type === 'persona' && r.status === 'pending') act = btn('primary', 'Start session', 'venetian-mask', `data-p="persona-req" data-id="${r.id}"`, 'h-8 px-3');
      if (r.type === 'persona' && r.status === 'blocked') act = btn('ghost', 'Ask for consent', 'send', `data-p="ask-consent" data-slug="${r.tenant}"`, 'h-8 px-2.5');
      return `<li class="flex flex-wrap items-center gap-3 px-5 py-3.5"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[r.type === 'reset' ? 'violet' : 'sky']}">${ico(r.type === 'reset' ? 'key-round' : 'venetian-mask')}</span>
        <div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white">${esc(r.user)} <span class="font-normal text-slate-500">· ${esc(r.role)} · ${esc(t.name)}</span></p>
          <p class="text-xs text-slate-500">${r.type === 'reset' ? `Forgot password · OTP to ${esc(r.channel)} · request #${r.attempt || 1} today` : `Reason: ${esc(r.reason)}`} · ${esc(r.at)}${r.decidedBy ? ' · by ' + esc(r.decidedBy) : ''}</p></div>
        ${st}<div class="flex items-center gap-2">${act}</div></li>`; }).join('') || '<li class="px-5 py-10 text-center text-sm text-slate-500">No requests.</li>'}</ul>`;
  }
  PAGES.requests = () => {
    const tab = ui.reqTab, list = S.requests.filter(r => r.type === tab);
    return { title: 'Access Requests', sub: 'Tenant Admin password resets need your approval and open a 5-minute window. Persona access needs the tenant’s consent and is logged on both sides.',
      html: `<div class="space-y-5"><section class="${card}"><div class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">${seg('reqTab', [['reset', 'Password resets', S.requests.filter(r => r.type === 'reset' && r.status === 'pending').length], ['persona', 'Persona access', S.requests.filter(r => r.type === 'persona' && r.status === 'pending').length]], tab)}</div>${reqTable(list)}</section>
        <div class="grid gap-4 md:grid-cols-2">${note('sky', 'key-round', '<b>Reset window:</b> approve → 5:00 countdown → admin gets OTP on the registered email/WhatsApp → new password + captcha → all sessions signed out. Unused windows expire. Requests back off 5 → 10 → 20 min per day.')}
        ${note('amber', 'venetian-mask', '<b>Persona access:</b> needs tenant consent, a reason and your authenticator code. Read-only by default, 30 minutes, with a banner on every screen. The tenant sees it in their audit log.')}</div></div>` };
  };

  /* ---------- Team ---------- */
  PAGES.team = () => ({
    title: 'Platform Team', sub: 'People who can sign in to admin.hms.com. Every member uses an authenticator app.',
    actions: btn('primary', 'Invite member', 'user-plus', 'data-p="team-invite"', 'h-10 px-4'),
    html: `<div class="space-y-5"><section class="${card}">${table(['Member', 'Role', '2-step', 'Last sign-in', 'Status', ''], S.team.map(m => `<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
      ${td0(`<div class="flex items-center gap-3"><span class="grid h-9 w-9 place-items-center rounded-full text-xs font-bold ${TONES[P_ROLES[m.role].tone]}">${initials(m.name)}</span><div><p class="font-medium">${esc(m.name)}${m.id === S.me ? ' <span class="text-xs text-slate-400">(you)</span>' : ''}</p><p class="text-xs text-slate-500">${esc(m.email)}</p></div></div>`)}
      ${td(can('*') && m.id !== S.me ? `<select class="adm-select" data-pc="team-role" data-id="${m.id}">${Object.entries(P_ROLES).map(([k, r]) => `<option value="${k}" ${k === m.role ? 'selected' : ''}>${r.label}</option>`).join('')}</select>` : badge(P_ROLES[m.role].tone, P_ROLES[m.role].label))}
      ${td(m.mfa ? badge('emerald', 'On', 'shield-check') : badge('amber', 'Not set up', 'shield-alert'))}${td(esc(m.last))}${td(m.status === 'active' ? badge('emerald', 'Active') : m.status === 'invited' ? badge('amber', 'Invited') : badge('slate', 'Disabled'))}
      ${td(m.id === S.me || !can('*') ? '' : `<div class="flex justify-end">${btn('ghost', m.status === 'disabled' ? 'Enable' : 'Disable', m.status === 'disabled' ? 'user-check' : 'user-x', `data-p="team-toggle" data-id="${m.id}"`, 'h-8 px-2.5')}</div>`, 'pr-4')}</tr>`).join(''), { min: '820px' })}</section>
      <section class="${card}">${cardHead('What each role can do', '')}${table(['Permission', 'Owner', 'Finance', 'Support', 'Developer', 'Viewer'], [['Create / edit tenants, theme, modules, setup flows', 1, 0, 0, 0, 0], ['Deactivate / reactivate tenants', 1, 0, 0, 0, 0], ['Plans & prices', 1, 0, 0, 0, 0], ['Verify / reject payments', 1, 1, 0, 0, 0], ['Activate / deactivate subscriptions', 1, 1, 0, 0, 0], ['Receiving accounts', 1, 0, 0, 0, 0], ['Approve password resets', 1, 0, 1, 0, 0], ['Persona access', 1, 0, 1, 0, 0], ['System map, alerts', 1, 0, 0, 1, 0], ['Deploy / roll back', 1, 0, 0, 1, 0], ['Platform team', 1, 0, 0, 0, 0], ['View tenants (never patient data)', 1, 1, 1, 1, 1]].map(([l, ...v]) => `<tr>${td0(l)}${v.map(x => td(x ? ico('check', 'h-4 w-4 text-emerald-600') : '<span class="text-slate-300">—</span>')).join('')}</tr>`).join(''), { min: '640px' })}</section></div>`,
  });

  /* ---------- Audit ---------- */
  PAGES.audit = () => ({ title: 'Audit Log', sub: 'Append-only record of every platform action. Persona and reset events are also copied to the tenant’s own log.',
    actions: btn('ghost', 'Export CSV', 'download', 'data-p="export-audit"'),
    html: `<section class="${card}"><ul class="divide-y divide-slate-100 dark:divide-slate-800">${S.audit.map(auditRow).join('')}</ul></section>` });

  /* =====================================================================
   * Setup Flows designer (Doc 09 §1)
   * ===================================================================== */
  const flowFor = t => S.flows[t.flow || t.cat] || S.flows.other;
  const tenantSteps = t => { const f = flowFor(t), mods = modsOf(t); return f.steps.filter(s => { const L = P_STEP_LIB[s.key]; return !L.mod || mods.has(L.mod); }); };
  const setupOf = t => { const st = tenantSteps(t), done = Math.min(t.setupDone ?? 0, st.length); return { st, done, pct: Math.round(done / st.length * 100), next: st[done], days: t.setupDays || 0 }; };
  function publishFlows() {
    const out = {}; Object.entries(S.flows).forEach(([k, f]) => { if (f.status !== 'published' && !f.pubSteps) return;
      const steps = f.pubSteps || f.steps; out[k] = { label: f.label, version: f.version, gate: f.settings.gate, steps: steps.map(s => ({ key: s.key, required: s.required, ...P_STEP_LIB[s.key] })) }; });
    store.set('hms-setup-flows', JSON.stringify(out));
  }
  const flowDirty = f => { if (f.status === 'published') { f.pubSteps = f.steps.map(s => ({ ...s })); f.status = 'draft'; } };
  PAGES.setup = () => {
    const key = ui.flowSel, f = S.flows[key], edit = can('*');
    const users = S.tenants.filter(t => (t.flow || t.cat) === key);
    const list = `<div class="space-y-2">${Object.entries(S.flows).map(([k, x]) => `<button class="flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${k === key ? 'border-teal-500 bg-teal-50/60 ring-4 ring-teal-500/10 dark:bg-teal-500/10' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'}" data-p="flow-sel" data-key="${k}">
      <span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg ${TONES[x.tone]}">${ico(x.icon)}</span><span class="min-w-0 flex-1"><span class="block text-sm font-semibold text-slate-900 dark:text-white">${esc(x.label)}</span>
      <span class="block text-[11px] text-slate-500">v${x.version} · ${x.steps.length} steps · ${S.tenants.filter(t => (t.flow || t.cat) === k).length} tenants</span></span>${x.status === 'draft' ? badge('amber', 'Draft') : ''}</button>`).join('')}
      ${edit ? btn('ghost', 'Duplicate as new flow', 'copy-plus', 'data-p="flow-dup"', 'h-9 px-3 w-full mt-2') : ''}</div>`;
    const steps = `<ol class="divide-y divide-slate-100 dark:divide-slate-800">${f.steps.map((s, i) => { const L = P_STEP_LIB[s.key];
      return `<li class="flex items-center gap-3 px-4 py-3"><span class="w-5 text-right text-xs font-semibold tabular-nums text-slate-400">${i + 1}</span>
        <span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg ${s.required ? TONES.teal : TONES.slate}">${ico(L.icon)}</span>
        <div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white">${esc(L.title)} ${s.required ? '' : '<span class="text-xs font-normal text-slate-400">· optional</span>'}</p>
          <p class="truncate text-xs text-slate-500">${ico('circle-check-big', 'inline h-3 w-3 text-emerald-500')} Done when: ${esc(L.rule)}${L.mod ? ` · needs <b>${esc(P_MOD[L.mod].label)}</b>` : ''}</p></div>
        ${edit ? `<label class="hidden items-center gap-1.5 text-[11px] font-medium text-slate-500 sm:flex">Required ${sw(s.required, `data-p="step-req" data-i="${i}" ${s.key === 'golive' ? 'disabled' : ''}`)}</label>
          <div class="flex">${iconBtn('arrow-up', 'Move up', `data-p="step-move" data-i="${i}" data-d="-1"`)}${iconBtn('arrow-down', 'Move down', `data-p="step-move" data-i="${i}" data-d="1"`)}${s.key === 'golive' || s.key === 'profile' ? '<span class="w-7"></span>' : iconBtn('trash-2', 'Remove step', `data-p="step-del" data-i="${i}"`)}</div>` : ''}</li>`; }).join('')}</ol>`;
    const req = f.steps.filter(s => s.required).length;
    const preview = `<div class="overflow-hidden rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 via-white to-white dark:border-teal-500/20 dark:from-teal-500/10 dark:via-slate-900 dark:to-slate-900">
      <div class="flex items-center gap-3 px-4 py-3"><span class="grid h-9 w-9 place-items-center rounded-xl bg-teal-600 text-white">${ico('list-checks')}</span><div class="min-w-0 flex-1"><p class="text-sm font-semibold">Set up your ${esc(f.label.toLowerCase().replace(' / custom', ''))}</p><p class="text-[11px] text-slate-500">0 of ${f.steps.length} done · ${req} required</p></div></div>
      <ol class="space-y-1.5 border-t border-teal-100 p-3 dark:border-slate-800">${f.steps.slice(0, 7).map((s, i) => { const L = P_STEP_LIB[s.key];
        return `<li class="flex items-center gap-2.5 rounded-xl border bg-white p-2 dark:bg-slate-900 ${i === 0 ? 'border-amber-300 ring-2 ring-amber-400/15' : 'border-slate-200 dark:border-slate-700'}"><span class="grid h-7 w-7 place-items-center rounded-lg ${i === 0 ? TONES.amber : TONES.slate}">${ico(L.icon, 'h-3.5 w-3.5')}</span>
          <span class="min-w-0 flex-1"><span class="block text-[10px] font-semibold uppercase tracking-wider ${i === 0 ? 'text-amber-600' : 'text-slate-400'}">${i === 0 ? 'Next up' : 'Step ' + (i + 1)}${s.required ? '' : ' · optional'}</span><span class="block truncate text-xs font-semibold">${esc(L.title)}</span></span></li>`; }).join('')}
        ${f.steps.length > 7 ? `<li class="px-2 text-[11px] text-slate-500">+ ${f.steps.length - 7} more steps</li>` : ''}</ol>
      ${f.settings.gate ? `<p class="border-t border-teal-100 px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800">${ico('lock', 'inline h-3 w-3')} “Request go-live” unlocks after the ${req} required steps.</p>` : ''}</div>`;
    const rows = users.map(t => { const x = setupOf(t), stuck = x.done < x.st.length && x.days >= f.settings.remind;
      return `<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">${td0(`<button class="flex items-center gap-3 text-left" data-go="tenant/${t.slug}/setup">${logo(t, 'h-8 w-8 text-[11px]')}<span class="font-medium">${esc(t.name)}</span></button>`)}
        ${td(`<div class="w-40">${bar(x.pct, x.pct === 100 ? 'emerald' : 'teal')}</div><span class="text-[11px] text-slate-500">${x.done} / ${x.st.length}</span>`)}
        ${td(x.next ? esc(P_STEP_LIB[x.next.key].title) : badge('emerald', 'Live', 'rocket'))}${td(x.done < x.st.length ? `${x.days} d` : '—')}${td(stuck ? badge('rose', 'Stuck', 'triangle-alert') : x.done < x.st.length ? badge('amber', 'In setup') : badge('emerald', 'Complete'))}
        ${td(x.done < x.st.length ? `<div class="flex justify-end gap-1">${btn('ghost', 'Nudge', 'send', `data-p="setup-nudge" data-slug="${t.slug}"`, 'h-8 px-2.5')}${btn('ghost', 'Simulate step done', 'check', `data-p="setup-step" data-slug="${t.slug}"`, 'h-8 px-2.5')}</div>` : '', 'pr-4')}</tr>`; }).join('');
    return {
      title: 'Setup Flows', sub: 'Design the first-run setup each tenant follows after signing in. One flow per category — Hospital, Clinic, Medical Shop — plus Other / custom.',
      actions: f.status === 'draft' && edit ? btn('ghost', 'Discard draft', 'undo-2', 'data-p="flow-discard"') + btn('primary', `Publish v${f.version + 1}`, 'upload', 'data-p="flow-publish"', 'h-10 px-4') : badge('emerald', `v${f.version} published · ${f.updated}`, 'circle-check'),
      html: `<div class="space-y-5">
        <div class="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)_300px]">
          <section>${list}</section>
          <section class="${card}">${cardHead(`${f.label} flow`, `${f.steps.length} steps · ${req} required. Steps whose module the tenant doesn’t have are skipped automatically.`, edit ? btn('soft', 'Add step', 'plus', 'data-p="step-add"') : '')}
            ${steps}
            <div class="grid gap-3 border-t border-slate-100 p-4 sm:grid-cols-3 dark:border-slate-800">
              <label class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><span>Gate go-live<span class="block text-[11px] text-slate-500">on required steps</span></span>${sw(f.settings.gate, `data-p="flow-set" data-k="gate" ${edit ? '' : 'disabled'}`)}</label>
              <label class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><span>Remind if stuck<span class="block text-[11px] text-slate-500">days on one step</span></span>
                <select class="adm-select" data-pc="flow-remind" ${edit ? '' : 'disabled'}>${[1, 2, 3, 5, 7].map(d => `<option ${d === f.settings.remind ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
              <label class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><span>Onboarding specialist<span class="block text-[11px] text-slate-500">assign a team member</span></span>${sw(f.settings.specialist, `data-p="flow-set" data-k="specialist" ${edit ? '' : 'disabled'}`)}</label></div>
          </section>
          <section><p class="mb-2 text-[13px] font-medium text-slate-700 dark:text-slate-300">Preview — what the Tenant Admin sees</p>${preview}
            <p class="mt-3 text-[11px] text-slate-500">${ico('info', 'inline h-3 w-3')} Steps are ticked automatically by the “done when” rule — the tenant can’t tick them by hand. Only the Tenant Admin sees this checklist.</p></section>
        </div>
        <section class="${card}">${cardHead('Tenants on this flow', 'Progress through the published version they started with')}${table(['Tenant', 'Progress', 'Current step', 'In setup', 'Status', ''], rows, { min: '820px', empty: 'No tenant uses this flow yet. Assign it from a tenant’s Setup tab.' })}</section>
      </div>`,
    };
  };

  /* =====================================================================
   * System map, checkpoints, alerts (Doc 09 §2)
   * ===================================================================== */
  const NW = 186, NH = 66, posOf = nd => ({ x: SYS_COLS[nd.col], y: 36 + nd.row * 100 });
  const nodeBy = k => S.sys.nodes.find(x => x.key === k);
  const openAlerts = () => S.sys.alerts.filter(a => a.status !== 'resolved');
  const RANK = { ok: 0, warn: 1, fail: 2 };
  function nodeStatus(nd) {
    let st = nd.checks.reduce((w, c) => RANK[c.status] > RANK[w] ? c.status : w, 'ok');
    if (openAlerts().some(a => a.node === nd.key && a.sev === 'critical')) st = 'fail';
    return st;
  }
  const impacted = nd => nodeStatus(nd) === 'ok' && S.sys.edges.some(([a, b]) => a === nd.key && nodeStatus(nodeBy(b)) === 'fail');
  const ST = { ok: ['emerald', 'Healthy', 'circle-check'], warn: ['amber', 'Warning', 'triangle-alert'], fail: ['rose', 'Failing', 'octagon-alert'], impacted: ['amber', 'Impacted', 'git-branch'] };
  const stOf = nd => impacted(nd) ? 'impacted' : nodeStatus(nd);
  const liveRel = () => S.sys.releases.find(r => r.status === 'live');

  function mapSVG() {
    const W = 1306, H = 36 + 5 * 100, flow = SYS_FLOWS[S.sys.flow], inPath = new Set(flow.path ? (flow.path || '').split(' ').filter(Boolean) : []), onPath = new Set([...inPath].flatMap(e => e.split('>')));
    const edges = S.sys.edges.map(([a, b]) => { const A = posOf(nodeBy(a)), B = posOf(nodeBy(b)); let d;
      if (A.x < B.x) { const x1 = A.x + NW, y1 = A.y + NH / 2, x2 = B.x, y2 = B.y + NH / 2, cx = (x1 + x2) / 2; d = `M${x1} ${y1} C${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`; }
      else { const x = A.x + NW, y1 = A.y + NH / 2, y2 = B.y + NH / 2; d = `M${x} ${y1} C${x + 30} ${y1}, ${x + 30} ${y2}, ${x} ${y2}`; }
      const hot = inPath.has(a + '>' + b), bad = nodeStatus(nodeBy(b)) === 'fail';
      const cls = hot ? 'stroke-teal-500 flow-edge' : bad ? 'stroke-rose-400' : 'stroke-slate-300 dark:stroke-slate-700';
      return `<path d="${d}" fill="none" stroke-width="${hot ? 2.6 : bad ? 2 : 1.3}" class="${cls}" style="${inPath.size && !hot ? 'opacity:.25' : ''}" />`; }).join('');
    const heads = SYS_LAYERS.map((l, i) => i === 3 ? '' : `<div class="absolute text-[10px] font-semibold uppercase tracking-[.14em] text-slate-400" style="left:${SYS_COLS[i]}px;top:8px;width:${i === 2 ? 2 * NW + 34 : NW}px">${l}</div>`).join('');
    const nodes = S.sys.nodes.map(nd => { const p = posOf(nd), st = stOf(nd), [tn] = ST[st], sel = S.sys.sel === nd.key, dim = inPath.size && !onPath.has(nd.key);
      const ring = st === 'fail' ? 'border-rose-400 ring-4 ring-rose-500/15' : st === 'warn' ? 'border-amber-300 ring-4 ring-amber-400/15' : st === 'impacted' ? 'border-dashed border-amber-400' : 'border-slate-200 dark:border-slate-700';
      return `<button class="absolute flex items-center gap-2.5 rounded-xl border bg-white px-2.5 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 ${ring} ${sel ? '!border-teal-500 !ring-4 !ring-teal-500/20' : ''}" style="left:${p.x}px;top:${p.y}px;width:${NW}px;height:${NH}px;${dim ? 'opacity:.4' : ''}" data-p="sys-node" data-key="${nd.key}">
        <span class="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg ${TONES[st === 'ok' ? 'slate' : tn]}">${ico(nd.icon)}${st === 'fail' ? '<span class="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-rose-500"><span class="fab-ping absolute inset-0 rounded-full bg-rose-500"></span></span>' : ''}</span>
        <span class="min-w-0 flex-1"><span class="block truncate text-[12.5px] font-semibold leading-tight text-slate-900 dark:text-white">${esc(nd.label)}</span>
          <span class="block truncate text-[10.5px] text-slate-500">${nd.fns.length ? nd.fns.length + ' functions · ' : ''}${nd.checks.length} checks</span></span>
        <span class="h-2 w-2 shrink-0 rounded-full bg-${tn}-500"></span></button>`; }).join('');
    return `<div class="overflow-x-auto thin-scroll" id="mapWrap" data-w="${W}" data-h="${H}"><div class="relative origin-top-left" id="mapCanvas" style="width:${W}px;height:${H}px">${heads}
      <svg class="absolute inset-0" width="${W}" height="${H}" aria-hidden="true">${edges}</svg>${nodes}</div></div>`;
  }
  function nodePanel() {
    const nd = nodeBy(S.sys.sel); if (!nd) return '';
    const st = stOf(nd), [tn, tl, ti] = ST[st], al = openAlerts().filter(a => a.node === nd.key);
    const deps = S.sys.edges.filter(([a]) => a === nd.key).map(([, b]) => b), users = S.sys.edges.filter(([, b]) => b === nd.key).map(([a]) => a);
    const chip = k => `<button class="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700" data-p="sys-node" data-key="${k}">${esc(nodeBy(k).label)}</button>`;
    const sIco = s => s === 'ok' ? ico('circle-check', 'h-4 w-4 text-emerald-500') : s === 'warn' ? ico('triangle-alert', 'h-4 w-4 text-amber-500') : ico('octagon-alert', 'h-4 w-4 text-rose-500');
    return `<section class="${card} min-[1880px]:sticky min-[1880px]:top-20" id="nodePanel">
      <div class="flex items-start gap-3 border-b border-slate-100 p-4 dark:border-slate-800"><span class="grid h-10 w-10 place-items-center rounded-xl ${TONES[st === 'ok' ? 'teal' : tn]}">${ico(nd.icon, 'h-5 w-5')}</span>
        <div class="min-w-0 flex-1"><p class="font-semibold text-slate-900 dark:text-white">${esc(nd.label)}</p><p class="text-[11px] text-slate-500">${SYS_LAYERS[nd.col]} · team ${esc(nd.team)}${nd.pkg ? ` · <span class="font-mono">${esc(nd.pkg)}</span>` : ''}</p></div>${badge(tn, tl, ti)}</div>
      <div class="grid gap-4 p-4 md:grid-cols-3 min-[1880px]:block min-[1880px]:max-h-[calc(100vh-12rem)] min-[1880px]:space-y-4 min-[1880px]:overflow-y-auto thin-scroll">
        ${al.map(a => note(a.sev === 'critical' ? 'rose' : 'amber', 'siren', `<b>${esc(a.msg)}</b><br><span class="text-[11px]">${esc(a.since)}${a.release ? ` · suspect release <b>${a.release}</b>` : ''}</span><div class="mt-2 flex gap-2">${btn('ghost', 'Open alert', 'arrow-right', `data-p="alert-open" data-id="${a.id}"`, 'h-7 px-2 text-xs')}</div>`)).join('')}
        ${st === 'impacted' ? note('amber', 'git-branch', `Healthy itself, but it calls <b>${deps.filter(k => nodeStatus(nodeBy(k)) === 'fail').map(k => esc(nodeBy(k).label)).join(', ')}</b>, which is failing.`) : ''}
        <div><p class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Checkpoints</p><ul class="space-y-1.5">${nd.checks.map(c => `<li class="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[13px] dark:bg-slate-800/60">${sIco(c.status)}<span class="min-w-0 flex-1">${esc(c.name)}<span class="block text-[11px] text-slate-500">threshold ${esc(c.threshold)}</span></span><b class="tabular-nums ${c.status === 'fail' ? 'text-rose-600' : c.status === 'warn' ? 'text-amber-600' : ''}">${esc(c.value)}</b></li>`).join('')}</ul></div>
        ${nd.fns.length ? `<div><p class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Functions <span class="font-normal normal-case">(last 5 min)</span></p><table class="w-full text-[12.5px]"><tbody class="divide-y divide-slate-100 dark:divide-slate-800">${nd.fns.map(([f, e, p95]) => `<tr><td class="py-1.5 font-mono">${esc(f)}</td><td class="py-1.5 text-right ${e > 5 ? 'font-bold text-rose-600' : 'text-slate-500'}">${e} err</td><td class="py-1.5 pl-2 text-right text-slate-500">${p95} ms</td></tr>`).join('')}</tbody></table></div>` : ''}
        <div><p class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Depends on</p><div class="flex flex-wrap gap-1.5">${deps.map(chip).join('') || '<span class="text-xs text-slate-400">nothing</span>'}</div></div>
        <div><p class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Used by</p><div class="flex flex-wrap gap-1.5">${users.map(chip).join('') || '<span class="text-xs text-slate-400">entry point</span>'}</div></div>
        ${nd.runbook ? `<div><p class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Runbook</p><p class="text-[13px] text-slate-600 dark:text-slate-300">${esc(nd.runbook)}</p></div>` : ''}
        <p class="text-[11px] text-slate-400">Running ${liveRel().ver} (${liveRel().commit})</p></div></section>`;
  }
  const alertCard = a => { const nd = nodeBy(a.node), tns = a.tenants.map(s => tBy(s)?.name).filter(Boolean);
    return `<article class="${card} p-4 ${a.status === 'resolved' ? 'opacity-70' : ''}"><div class="flex flex-wrap items-start gap-3">
      <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[a.status === 'resolved' ? 'emerald' : a.sev === 'critical' ? 'rose' : 'amber']}">${ico(a.status === 'resolved' ? 'circle-check' : 'siren')}</span>
      <div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2"><span class="font-mono text-xs text-slate-400">${a.id}</span>${badge(a.sev === 'critical' ? 'rose' : 'amber', a.sev === 'critical' ? 'Critical' : 'Warning')}
        ${a.status === 'ack' ? badge('violet', 'Acknowledged · ' + a.ackBy, 'eye') : a.status === 'resolved' ? badge('emerald', 'Resolved · ' + a.resolvedBy) : badge('rose', 'Open', 'bell-ring')}${a.release ? badge('violet', 'Suspect release ' + a.release, 'git-commit-horizontal') : ''}</div>
        <p class="mt-1 font-semibold text-slate-900 dark:text-white">${esc(a.msg)}</p>
        <p class="text-xs text-slate-500"><button class="font-medium text-teal-700 hover:underline dark:text-teal-400" data-p="sys-node" data-key="${a.node}" data-tab="map">${esc(nd.label)}</button> · checkpoint “${esc(a.check)}” · since ${esc(a.since)}</p>
        ${tns.length ? `<p class="mt-1.5 text-xs text-slate-500">Affected tenants: ${tns.map(x => `<span class="mr-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">${esc(x)}</span>`).join('')}</p>` : ''}
        ${a.signature ? `<pre class="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-[11px] leading-relaxed text-rose-200 thin-scroll">${esc(a.signature)}</pre>` : ''}
        ${a.note ? `<p class="mt-1.5 text-xs text-slate-500">${ico('message-square', 'inline h-3 w-3')} ${esc(a.note)}</p>` : ''}</div>
      ${a.status !== 'resolved' ? `<div class="flex flex-wrap gap-2">${a.release ? btn('danger', 'Roll back', 'undo-2', `data-p="rollback"`, 'h-8 px-3') : ''}${a.status === 'open' ? btn('ghost', 'Acknowledge', 'eye', `data-p="alert-ack" data-id="${a.id}"`, 'h-8 px-3') : ''}${btn('primary', 'Resolve', 'check', `data-p="alert-resolve" data-id="${a.id}"`, 'h-8 px-3')}</div>` : ''}</div></article>`; };
  PAGES.system = () => {
    if (!can('system')) return { title: 'System Map', html: note('rose', 'lock', 'Only the <b>Owner</b> and <b>Developer</b> roles can see the system map. Switch member in “Signed in as”.') };
    const tab = ui.sysTab, oa = openAlerts().sort((a, b) => (a.sev === 'critical' ? 0 : 1) - (b.sev === 'critical' ? 0 : 1));
    const cnt = s => S.sys.nodes.filter(n_ => stOf(n_) === s).length, allChecks = S.sys.nodes.flatMap(n_ => n_.checks.map(c => ({ ...c, node: n_ })));
    let body = '';
    if (tab === 'map') body = `<div class="grid gap-5 min-[1880px]:grid-cols-[minmax(0,1fr)_360px]">
      <section class="${card}"><div class="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <label class="flex items-center gap-2 text-sm font-medium">${ico('route', 'h-4 w-4 text-slate-400')}Process <select class="adm-select" data-pc="sys-flow">${Object.entries(SYS_FLOWS).map(([k, f_]) => `<option value="${k}" ${k === S.sys.flow ? 'selected' : ''}>${f_.label}</option>`).join('')}</select></label>
        <span class="flex-1"></span><div class="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">${['ok', 'warn', 'fail', 'impacted'].map(s => `<span class="flex items-center gap-1.5"><span class="h-2 w-2 rounded-full bg-${ST[s][0]}-500"></span>${ST[s][1]}</span>`).join('')}<span class="flex items-center gap-1.5"><span class="h-0.5 w-5 rounded bg-teal-500"></span>process path</span></div></div>
        <div class="p-4">${mapSVG()}</div>
        <p class="border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800">Generated from the module registry — each Go module declares its functions and dependencies, so the map can’t drift from the code. Click a box for its checkpoints and functions.</p></section>
      <div>${nodePanel()}</div></div>`;
    if (tab === 'alerts') { const list = S.sys.alerts.filter(a => ui.alertTab === 'all' || (ui.alertTab === 'open' ? a.status !== 'resolved' : a.status === 'resolved'));
      body = `<div class="space-y-3"><div>${seg('alertTab', [['open', 'Open', oa.length], ['resolved', 'Resolved'], ['all', 'All']], ui.alertTab)}</div>${list.map(alertCard).join('') || `<div class="${card} p-10 text-center text-sm text-slate-500">${ico('party-popper', 'mx-auto mb-2 h-6 w-6 text-emerald-500')}No alerts here.</div>`}</div>`; }
    if (tab === 'checks') body = `<section class="${card}">${table(['Module / service', 'Checkpoint', 'Value', 'Threshold', 'Status'], allChecks.sort((a, b) => RANK[b.status] - RANK[a.status]).map(c => `<tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
      ${td0(`<button class="flex items-center gap-2 font-medium hover:text-teal-700" data-p="sys-node" data-key="${c.node.key}" data-tab="map">${ico(c.node.icon, 'h-4 w-4 text-slate-400')}${esc(c.node.label)}</button>`)}${td(esc(c.name))}${td(`<b class="tabular-nums">${esc(c.value)}</b>`)}${td(`<span class="text-xs text-slate-500">${esc(c.threshold)}</span>`)}
      ${td(badge(ST[c.status][0], ST[c.status][1], ST[c.status][2]))}</tr>`).join(''), { min: '820px' })}</section>`;
    const fit = () => { const w = $('#mapWrap'), c = $('#mapCanvas'); if (!w || !c) return; const sc = Math.min(1, w.clientWidth / +w.dataset.w); const k = sc >= .75 ? sc : 1;
      c.style.transform = k < 1 ? `scale(${k})` : ''; w.style.height = (+w.dataset.h * k + 4) + 'px'; };
    return { after: () => { fit(); window.onresize = fit; }, title: 'System Map', sub: 'Every module and function on one map. Checkpoints watch each part — when one fails, the box turns red and an alert opens.',
      actions: btn('ghost', 'Deployments', 'rocket', 'data-go="deploys"') + btn('primary', 'Simulate incident', 'zap', 'data-p="incident"', 'h-10 px-4'),
      html: `<div class="space-y-5">
        ${oa.length ? `<div class="space-y-2">${oa.slice(0, 3).map(a => `<div class="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5 text-sm ${a.sev === 'critical' ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200' : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'}">
          ${ico('siren', 'h-4 w-4')}<span class="min-w-0 flex-1"><b>${esc(nodeBy(a.node).label)}:</b> ${esc(a.msg)} <span class="opacity-70">· ${esc(a.since)}${a.status === 'ack' ? ' · acknowledged by ' + esc(a.ackBy) : ''}</span></span>
          <button class="text-xs font-semibold underline" data-p="alert-open" data-id="${a.id}">Details</button></div>`).join('')}</div>` : note('emerald', 'circle-check', 'All checkpoints are green.')}
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-5">${tile('boxes', 'teal', 'Modules & services', S.sys.nodes.length)}${tile('circle-check', 'emerald', 'Healthy', cnt('ok'))}${tile('triangle-alert', 'amber', 'Warning / impacted', cnt('warn') + cnt('impacted'))}${tile('octagon-alert', 'rose', 'Failing', cnt('fail'))}${tile('git-commit-horizontal', 'violet', 'Running release', liveRel().ver, '', 'deploys')}</div>
        <div>${seg('sysTab', [['map', ico('workflow', 'h-3.5 w-3.5') + 'Map'], ['alerts', ico('siren', 'h-3.5 w-3.5') + 'Alerts', oa.length], ['checks', ico('list-checks', 'h-3.5 w-3.5') + 'All checkpoints', allChecks.length]], tab)}</div>
        ${body}</div>` };
  };
  function applyIncident(inc) {
    const nd = nodeBy(inc.node), c = nd.checks.find(x => x.name === inc.check), fi = inc.fn ? nd.fns.findIndex(f => f[0] === inc.fn) : -1;
    if (openAlerts().some(a => a.inc === inc.key)) return toast('Already open', 'That incident is already running.', 'amber', 'info');
    const restore = { value: c.value, status: c.status, fnErr: fi >= 0 ? nd.fns[fi][1] : null };
    c.value = inc.value; c.status = inc.sev === 'critical' ? 'fail' : 'warn'; if (fi >= 0) nd.fns[fi][1] = 212;
    const id = 'AL-' + (120 + S.sys.alerts.length);
    S.sys.alerts.unshift({ id, inc: inc.key, sev: inc.sev, node: inc.node, check: inc.check, msg: inc.msg, since: 'just now', tenants: inc.tenants, status: 'open', release: inc.release, signature: inc.signature, restore, fi });
    audit('siren', inc.sev === 'critical' ? 'rose' : 'amber', `Checkpoint “${esc(inc.check)}” on <b>${esc(nd.label)}</b> ${inc.sev === 'critical' ? 'failed' : 'warned'} — alert ${id} opened`);
    S.sys.sel = inc.node; ui.sysTab = 'map';
    toast(inc.sev === 'critical' ? 'Critical alert' : 'Warning', inc.msg, inc.sev === 'critical' ? 'rose' : 'amber', 'siren'); go('system');
  }
  function resolveAlert(a, note_) {
    a.status = 'resolved'; a.resolvedBy = me().name; a.note = note_;
    const nd = nodeBy(a.node), c = nd.checks.find(x => x.name === a.check);
    if (a.restore) { c.value = a.restore.value; c.status = a.restore.status; if (a.fi >= 0) nd.fns[a.fi][1] = a.restore.fnErr; }
    else if (c) { c.status = 'ok'; c.value = a.node === 'jobs' ? '180' : c.value; }
  }

  /* ---------- Deployments (Doc 09 §3) ---------- */
  PAGES.deploys = () => {
    if (!can('system')) return { title: 'Deployments', html: note('rose', 'lock', 'Only the <b>Owner</b> and <b>Developer</b> roles can see deployments.') };
    const live = liveRel(), stg = S.sys.releases.find(r => r.status === 'staging'), prev = S.sys.releases.find(r => r.status === 'previous');
    const suspect = openAlerts().filter(a => a.release === live.ver);
    const gates = [['hammer', 'Build images', 'api, worker, spa · 2m 14s'], ['flask-conical', 'Unit + integration tests', '1,284 passed · 0 failed'], ['database', 'Migration dry-run', `0087_pharmacy_fefo on a prod copy · additive, rollback-safe`], ['percent', 'Canary 10%', '14 tenants for 15 min'], ['activity', 'Health checkpoints', 'all green for 10 min'], ['rocket', 'Full rollout', '3 api + 2 worker replicas']];
    const svc = [['API', 'server', live.ver, '3 / 3 healthy'], ['Worker', 'cpu', live.ver, '2 / 2 healthy'], ['Web app', 'monitor', live.ver, 'CDN cache warm'], ['DB schema', 'database', '0087_pharmacy_fefo', 'applied'], ['Region', 'map-pin', 'ap-south-1 · Mumbai', 'DPDP — data in India']];
    return { title: 'Deployments', sub: 'What is running, how it got there, and how to undo it. Alerts that start within 60 minutes of a deploy are tagged with that release.',
      actions: btn('ghost', 'System map', 'workflow', 'data-go="system"'),
      html: `<div class="space-y-5">
        ${suspect.length ? note('rose', 'git-commit-horizontal', `<b>${suspect.length} open alert${suspect.length > 1 ? 's' : ''} started after ${live.ver}</b> — ${esc(suspect[0].msg)}. Rolling back to ${prev ? prev.ver : 'the previous release'} is the safest fix. <button class="ml-1 font-semibold underline" data-p="rollback">Roll back now</button>`) : ''}
        <div class="grid gap-5 lg:grid-cols-2">
          <section class="${card} p-5"><div class="flex items-center gap-3"><span class="grid h-10 w-10 place-items-center rounded-xl ${TONES.emerald}">${ico('globe')}</span><div class="flex-1"><p class="font-semibold">Production</p><p class="text-xs text-slate-500">${esc(live.at)} · ${esc(live.by)}</p></div>${badge(suspect.length ? 'rose' : 'emerald', live.ver, suspect.length ? 'siren' : 'circle-check')}</div>
            <ul class="mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">${svc.map(([l, i, v, s]) => `<li class="flex items-center gap-3 py-2">${ico(i, 'h-4 w-4 text-slate-400')}<span class="w-24 text-slate-500">${l}</span><span class="flex-1 font-mono text-[12.5px]">${esc(v)}</span><span class="text-xs text-emerald-600">${esc(s)}</span></li>`).join('')}</ul>
            <div class="mt-4 flex gap-2">${prev ? btn('dangerGhost', `Roll back to ${prev.ver}`, 'undo-2', 'data-p="rollback"') : ''}</div></section>
          <section class="${card} p-5"><div class="flex items-center gap-3"><span class="grid h-10 w-10 place-items-center rounded-xl ${TONES.sky}">${ico('flask-conical')}</span><div class="flex-1"><p class="font-semibold">Staging</p><p class="text-xs text-slate-500">${stg ? esc(stg.at) + ' · ' + esc(stg.by) : 'Nothing waiting'}</p></div>${stg ? badge('sky', stg.ver) : ''}</div>
            ${stg ? `<p class="mt-4 text-sm text-slate-600 dark:text-slate-300">${esc(stg.notes)}</p><div class="mt-3 grid grid-cols-3 gap-2 text-center text-xs">${[['Tests', '1,312 ✓'], ['E2E', '64 ✓'], ['Migrations', '0088 · additive']].map(([a, b]) => `<div class="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60"><p class="text-slate-500">${a}</p><p class="font-semibold">${b}</p></div>`).join('')}</div>
              <div class="mt-4">${btn('primary', `Promote ${stg.ver} to production`, 'rocket', 'data-p="promote"')}</div>` : '<p class="mt-4 text-sm text-slate-500">Merge to a release branch to build a candidate.</p>'}</section></div>
        <section class="${card}">${cardHead(`How ${live.ver} reached production`, 'Each gate is a checkpoint. A red gate stops the rollout automatically.')}
          <ol class="grid gap-3 p-5 md:grid-cols-3 xl:grid-cols-6">${gates.map(([i, t_, s], k) => `<li class="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><span class="flex items-center gap-2 text-sm font-semibold"><span class="grid h-6 w-6 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15">${ico('check', 'h-3.5 w-3.5')}</span>${k + 1}. ${t_}</span><p class="mt-1 flex items-center gap-1.5 text-xs text-slate-500">${ico(i, 'h-3 w-3')}${s}</p></li>`).join('')}</ol></section>
        <section class="${card}">${cardHead('Releases', '')}${table(['Version', 'Env', 'Deployed', 'By', 'Notes', 'Status'], S.sys.releases.map(r => `<tr>${td0(`<span class="font-mono font-semibold">${r.ver}</span><span class="block font-mono text-[11px] text-slate-400">${r.commit}</span>`)}${td(r.env)}${td(esc(r.at))}${td(`<span class="text-xs">${esc(r.by)}</span>`)}${td(`<span class="text-xs text-slate-500">${esc(r.notes)}</span>`)}
          ${td(r.status === 'live' ? badge(suspect.length ? 'rose' : 'emerald', suspect.length ? 'Live · suspect' : 'Live', suspect.length ? 'siren' : 'radio') : r.status === 'staging' ? badge('sky', 'Staging') : r.status === 'previous' ? badge('slate', 'Previous (rollback target)') : r.status === 'rolledback' ? badge('rose', 'Rolled back') : badge('slate', 'Old'), 'pr-4')}</tr>`).join(''), { min: '960px' })}</section></div>` };
  };

  /* =====================================================================
   * Persona session (banner + countdown)
   * ===================================================================== */
  function startPersona(t, user, role, reason, write) {
    S.persona = { tenant: t.slug, user, role, reason, write, ends: Date.now() + 30 * 60000 };
    store.set('hms-persona', JSON.stringify({ tenant: t.name, slug: t.slug, user, role, by: me().name, write, ends: S.persona.ends }));
    audit('venetian-mask', 'violet', `<b>${esc(me().name)}</b> started persona access as <b>${esc(user)}</b> (${esc(role)}) in <b>${esc(t.name)}</b> — ${write ? 'read & write' : 'read-only'} · ${esc(reason)}`);
    toast('Persona session started', `30 minutes · ${write ? 'changes allowed' : 'read-only'}`, 'violet', 'venetian-mask'); render();
  }
  function renderPersona() {
    const el = $('#personaBar'), s = S.persona;
    if (!s) { el.className = 'hidden'; el.innerHTML = ''; return; }
    const t = tBy(s.tenant), canOpen = s.tenant === 'sun';
    el.className = 'sticky top-0 z-30 border-b border-violet-300 bg-violet-600 px-4 py-2 text-sm text-white sm:px-6';
    el.innerHTML = `<div class="flex flex-wrap items-center gap-3">${ico('venetian-mask')}<span>Persona session: viewing <b>${esc(t.name)}</b> as <b>${esc(s.user)}</b> (${esc(s.role)}) · ${s.write ? 'read &amp; write' : 'read-only'}</span>
      <span class="rounded-md bg-white/15 px-2 py-0.5 font-mono font-bold" data-countdown="${s.ends}">30:00</span><span class="flex-1"></span>
      ${canOpen ? `<button class="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-50" data-p="persona-open">Open tenant app</button>` : ''}
      <button class="rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25" data-p="persona-end">End session</button></div>`;
    icons();
  }
  function endPersona(auto) {
    const s = S.persona; if (!s) return; S.persona = null; store.del('hms-persona');
    audit('log-out', 'slate', `Persona session as <b>${esc(s.user)}</b> in <b>${esc(tBy(s.tenant).name)}</b> ${auto ? 'expired' : 'ended by ' + esc(me().name)}`);
    toast(auto ? 'Persona session expired' : 'Persona session ended', 'Logged in both audit logs', 'slate', 'log-out'); render();
  }
  function personaDialog(t, preset) {
    if (!can('persona')) return deny('use persona access');
    if (!t.consent) return modal({ title: 'Support access not allowed', icon: 'lock', tone: 'rose', size: 'max-w-md', body: note('rose', 'lock', `<b>${esc(t.name)}</b> has not turned on “Allow platform support to access my account”. You can’t override this — ask the Tenant Admin to allow it.`),
      foot: btn('ghost', 'Close', '', 'data-p="close-modal"') + btn('primary', 'Ask for consent', 'send', `data-p="ask-consent" data-slug="${t.slug}"`) });
    const users = [[t.owner, 'Tenant Admin'], ...Object.keys(t.users).filter(r => r !== 'Admin').slice(0, 4).map((r, i) => [['Priya Das', 'Rohit Sen', 'Mitali Das', 'Arjun Paul'][i], r])];
    modal({ title: 'Start persona access', icon: 'venetian-mask', tone: 'violet', size: 'max-w-md', sub: `${esc(t.name)} · ${t.slug}.hms.com`, ok: 'Start 30-min session',
      body: `<div class="space-y-4">${field('user', 'Act as', { opts: users.map(([n, r]) => [n + '|' + r, `${n} — ${r}`]), value: preset ? preset.user + '|' + preset.role : '' })}
        ${field('reason', 'Reason (shown to the tenant)', { area: true, rows: 2, req: true, value: preset?.reason || '' })}
        <label class="flex items-start gap-2 text-sm"><input type="checkbox" name="write" class="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"> Allow changes <span class="text-xs text-slate-500">(default is read-only)</span></label>
        ${field('code', 'Your authenticator code', { mono: true, req: true, ph: '6 digits', attrs: 'inputmode="numeric" maxlength="6"' })}</div>`,
      onSubmit: (f, fd) => { if (!fd.get('reason').trim()) return setErr(f, 'reason', 'A reason is required'), false; if (!/^\d{6}$/.test(fd.get('code'))) return setErr(f, 'code', '6 digits'), false;
        const [user, role] = fd.get('user').split('|'); if (preset) preset.status = 'active'; startPersona(t, user, role, fd.get('reason').trim(), !!fd.get('write')); } });
  }

  /* =====================================================================
   * Events
   * ===================================================================== */
  const A = {};
  A['close-modal'] = closeModal;
  A.seg = el => { ui[el.dataset.key] = el.dataset.val; if (el.dataset.key === 'view') store.set('hms-p-view', el.dataset.val);
    if (el.dataset.key === 'wizCycle') { ui.wiz.d.cycle = el.dataset.val; } render(); };
  A['subs-filter'] = el => { ui.subFilter = el.dataset.val; go('subs'); };
  A['tenant-toggle'] = el => toggleTenant(el.dataset.slug);
  A['sub-toggle'] = el => toggleSub(el.dataset.slug);
  A['record-pay'] = el => recordPayment(el.dataset.slug);
  A.remind = el => { const t = tBy(el.dataset.slug); audit('send', 'sky', `<b>${esc(me().name)}</b> sent a renewal reminder to <b>${esc(t.name)}</b>`); toast('Reminder sent', `Email + WhatsApp to ${t.owner} with invoice and pay-to details`, 'sky', 'send'); };
  A['change-plan'] = el => { if (!can('*')) return deny('change plans'); const t = tBy(el.dataset.slug);
    modal({ title: 'Change plan', icon: 'repeat', size: 'max-w-md', sub: `${esc(t.name)} · currently ${esc(plan(t).label)}`, ok: 'Apply',
      body: `<div class="space-y-2">${Object.entries(P_PLANS).filter(([, p]) => p.cat === t.cat).map(([k, p]) => `<label class="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 has-[:checked]:border-teal-500 has-[:checked]:bg-teal-50/60 dark:border-slate-700 dark:has-[:checked]:bg-teal-500/10">
        <input type="radio" name="plan" value="${k}" ${k === t.plan ? 'checked' : ''} class="h-4 w-4 text-teal-600"><span class="flex-1 text-sm font-medium">${p.label}</span><span class="text-sm tabular-nums text-slate-500">${p.custom ? 'Custom' : inr(p.m) + '/mo'}</span></label>`).join('')}</div>
        <div class="mt-4">${field('cycle', 'Billing cycle', { value: t.cycle, opts: [['monthly', 'Monthly'], ['yearly', 'Yearly']] })}</div>
        <p class="mt-3 text-xs text-slate-500">Upgrade applies once the difference is paid (an invoice is sent). Downgrade applies at the next renewal after a usage check.</p>`,
      onSubmit: (f, fd) => { const to = fd.get('plan'), from = t.plan; t.plan = to; t.cycle = fd.get('cycle'); audit('repeat', 'teal', `<b>${esc(me().name)}</b> changed <b>${esc(t.name)}</b> plan: ${esc(P_PLANS[from].label)} → ${esc(P_PLANS[to].label)} (${t.cycle})`); toast('Plan updated', `${P_PLANS[to].label} · difference invoice emailed`, 'teal', 'repeat'); render(); } }); };
  A['pay-verify'] = el => verifyPayment(el.dataset.id);
  A['pay-reject'] = el => { if (!can('payment:verify')) return deny('reject payments'); const p = S.payments.find(x => x.id === el.dataset.id), t = tBy(p.tenant);
    modal({ title: 'Reject payment proof', icon: 'x', tone: 'rose', size: 'max-w-md', sub: `${esc(t.name)} · ${inr(p.amount)} · ${esc(p.utr)}`, ok: 'Reject & notify tenant', danger: true,
      body: `${field('why', 'Reason (sent to the Tenant Admin)', { opts: ['UTR not found in bank statement', 'Amount does not match', 'Paid into a wrong / old account', 'Screenshot unclear — send bank statement', 'Other'] })}<div class="mt-4">${field('note', 'Extra note', { area: true, rows: 2 })}</div>`,
      onSubmit: (f, fd) => { p.status = 'rejected'; p.rejectReason = fd.get('why'); audit('x', 'rose', `<b>${esc(me().name)}</b> rejected ${inr(p.amount)} from <b>${esc(t.name)}</b> — ${esc(p.rejectReason)}`); toast('Proof rejected', 'Tenant Admin notified and can resubmit', 'rose', 'x'); render(); } }); };
  A['pay-proof'] = el => { const p = S.payments.find(x => x.id === el.dataset.id), t = tBy(p.tenant), acc = S.accounts.find(a => a.id === p.account);
    modal({ title: 'Payment proof', icon: 'file-search', size: 'max-w-md', sub: `${esc(p.proof)} · uploaded by ${esc(p.by)} ${esc(p.submitted)}`, foot: btn('ghost', 'Close', '', 'data-p="close-modal"'),
      body: `<div class="rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-5 font-mono text-[13px] dark:border-slate-700 dark:from-slate-800 dark:to-slate-900">
        <p class="text-center text-xs uppercase tracking-widest text-slate-400">${p.method === 'UPI' ? 'UPI payment successful' : 'Fund transfer acknowledgement'}</p><p class="mt-2 text-center text-2xl font-bold text-emerald-600">${inr(p.amount)}</p>
        <div class="mt-4 space-y-1.5">${[['Ref / UTR', p.utr], ['Date', fmtDate(p.paidOn)], ['From', t.name], ['To', acc ? (acc.vpa || acc.bank + ' ••••' + acc.number.slice(-4)) : '—'], ['Remarks', p.invoice]].map(([k, v]) => `<p class="flex justify-between gap-3"><span class="text-slate-400">${k}</span><span class="text-right">${esc(v)}</span></p>`).join('')}</div></div>
        <p class="mt-3 text-xs text-slate-500">Demo image. In the real build the uploaded file opens here, and the UTR is matched against the imported bank statement.</p>` }); };
  A['appr-ok'] = el => { const a = S.approvals.find(x => x.id === el.dataset.id); if (!a || a.by === S.me) return; S.approvals = S.approvals.filter(x => x !== a); const t = tBy(a.tenant);
    if (a.kind === 'payment') { const p = S.payments.find(x => x.id === a.pay); audit('user-check', 'emerald', `<b>${esc(me().name)}</b> gave second approval for ${inr(p.verifiedAmount)} from <b>${esc(t.name)}</b>`); applyPayment(p, t); }
    else { t.renews = a.until; t.subStatus = 'active'; audit('user-check', 'emerald', `<b>${esc(me().name)}</b> approved manual activation of <b>${esc(t.name)}</b> until ${fmtDate(a.until)}`); toast('Approved', `${t.name} active until ${fmtDate(a.until)}`, 'emerald', 'user-check'); render(); } };
  A['appr-no'] = el => { const a = S.approvals.find(x => x.id === el.dataset.id); S.approvals = S.approvals.filter(x => x !== a); if (a.kind === 'payment') S.payments.find(x => x.id === a.pay).status = 'pending';
    audit('x', 'rose', `<b>${esc(me().name)}</b> declined: ${esc(a.label)}`); toast('Declined', a.label, 'rose', 'x'); render(); };
  A['acc-default'] = el => { if (!can('*')) return deny('change receiving accounts'); reauth('Make default account', () => { S.accounts.forEach(a => a.isDefault = a.id === el.dataset.id); const a = S.accounts.find(x => x.id === el.dataset.id);
    audit('star', 'amber', `<b>${esc(me().name)}</b> made <b>${esc(a.label)}</b> the default receiving account — all Owners alerted`); toast('Default account changed', 'All Owners were alerted', 'amber', 'shield-alert'); render(); }); };
  A['acc-toggle'] = el => { if (!can('*')) return deny('change receiving accounts'); const a = S.accounts.find(x => x.id === el.dataset.id); if (a.isDefault) return;
    reauth((a.active ? 'Deactivate ' : 'Activate ') + a.label, () => { a.active = !a.active; audit('landmark', 'amber', `<b>${esc(me().name)}</b> ${a.active ? 'activated' : 'deactivated'} receiving account <b>${esc(a.label)}</b>`); render(); }); };
  A['acc-add'] = () => { if (!can('*')) return deny('add receiving accounts');
    modal({ title: 'Add receiving account', icon: 'landmark', size: 'max-w-md', ok: 'Add account',
      body: `<div class="grid gap-4 sm:grid-cols-2">${field('type', 'Type', { opts: [['bank', 'Bank account'], ['upi', 'UPI ID']] })}${field('label', 'Label', { req: true, ph: 'SBI Collections' })}
        ${field('holder', 'Account holder', { req: true, full: true, value: 'HMS Cloud Technologies Pvt Ltd' })}${field('number', 'Account no. / UPI ID', { req: true, mono: true, full: true })}${field('ifsc', 'IFSC (bank only)', { mono: true })}${field('bank', 'Bank name (bank only)')}
        ${field('code', 'Your authenticator code', { req: true, mono: true, ph: '6 digits', attrs: 'maxlength="6" inputmode="numeric"', full: true })}</div>`,
      onSubmit: (f, fd) => { for (const k of ['label', 'holder', 'number']) if (!fd.get(k).trim()) return setErr(f, k, 'Required'), false;
        const upi = fd.get('type') === 'upi';
        if (upi && !/^[\w.-]+@[\w]+$/.test(fd.get('number'))) return setErr(f, 'number', 'Like name@bank'), false;
        if (!upi && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(fd.get('ifsc').toUpperCase())) return setErr(f, 'ifsc', 'Valid IFSC like HDFC0001234'), false;
        if (!/^\d{6}$/.test(fd.get('code'))) return setErr(f, 'code', '6 digits'), false;
        S.accounts.push({ id: 'ACC-' + (S.accounts.length + 1), type: upi ? 'upi' : 'bank', label: fd.get('label'), holder: fd.get('holder'), vpa: upi ? fd.get('number') : undefined, number: upi ? '' : fd.get('number'), ifsc: fd.get('ifsc').toUpperCase(), bank: fd.get('bank'), branch: '—', isDefault: false, active: true });
        audit('landmark', 'amber', `<b>${esc(me().name)}</b> added receiving account <b>${esc(fd.get('label'))}</b> — all Owners alerted`); toast('Account added', 'All Owners were alerted by email', 'amber', 'shield-alert'); render(); } }); };
  function reauth(title, ok) { modal({ title, icon: 'shield-check', size: 'max-w-sm', ok: 'Confirm', sub: 'Enter your authenticator code to continue.', body: field('code', 'Authenticator code', { mono: true, ph: '6 digits', attrs: 'maxlength="6" inputmode="numeric"' }),
    onSubmit: (f, fd) => { if (!/^\d{6}$/.test(fd.get('code'))) return setErr(f, 'code', '6 digits'), false; ok(); } }); }
  A['req-approve'] = el => { if (!can('reset:approve')) return deny('approve resets'); const r = S.requests.find(x => x.id === el.dataset.id), t = tBy(r.tenant);
    modal({ title: 'Approve password reset', icon: 'key-round', tone: 'violet', size: 'max-w-md', sub: `${esc(r.user)} · ${esc(t.name)}`, ok: 'Approve & open 5-minute window',
      body: `${note('amber', 'phone-call', `Call the Tenant Admin on the number we have on file (<span class="font-mono">${esc(t.phone)}</span>) and confirm they asked for this.`)}
        <label class="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" name="called" class="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"> I confirmed the request with the account owner</label><span id="calledErr" class="hidden text-xs font-medium text-rose-600">Confirm first</span>
        <p class="mt-3 text-xs text-slate-500">The OTP goes only to the registered ${esc(r.channel)}. The window works only on the device that made the request.</p>`,
      onSubmit: (f, fd) => { if (!fd.get('called')) { $('#calledErr').classList.remove('hidden'); return false; }
        r.status = 'window'; r.windowEnds = Date.now() + 5 * 60000; r.decidedBy = me().name;
        audit('key-round', 'violet', `<b>${esc(me().name)}</b> approved password reset for <b>${esc(r.user)}</b> (${esc(t.name)}) — window 5 min`); toast('Reset window open', '5 minutes. The admin has been notified.', 'violet', 'timer'); render(); } }); };
  A['req-reject'] = el => { const r = S.requests.find(x => x.id === el.dataset.id), t = tBy(r.tenant);
    reasonModal({ title: 'Reject reset request', icon: 'x', tone: 'rose', subject: `${esc(r.user)} · ${esc(t.name)}`, reasons: ['Could not verify the owner', 'Owner says they didn’t ask', 'Duplicate request', 'Other'], ok: 'Reject', danger: true,
      onOk: v => { r.status = 'rejected'; r.decidedBy = me().name; audit('x', 'rose', `<b>${esc(me().name)}</b> rejected password reset for <b>${esc(r.user)}</b> (${esc(t.name)}) — ${esc(v.reason)}`); render(); } }); };
  A['req-done'] = el => { const r = S.requests.find(x => x.id === el.dataset.id); r.status = 'completed'; audit('check', 'emerald', `<b>${esc(r.user)}</b> (${esc(tBy(r.tenant).name)}) set a new password — all old sessions signed out`); toast('Password changed', 'OTP ✓ · captcha ✓ · sessions invalidated', 'emerald', 'check'); render(); };
  A['persona-start'] = el => personaDialog(tBy(el.dataset.slug));
  A['persona-req'] = el => { const r = S.requests.find(x => x.id === el.dataset.id); personaDialog(tBy(r.tenant), r); };
  A['persona-end'] = () => endPersona(false);
  A['persona-open'] = () => { const s = S.persona; store.set('hms-session', JSON.stringify({ uid: 'persona', role: s.role === 'Tenant Admin' ? 'admin' : s.role === 'Receptionist' ? 'reception' : s.role === 'Doctor' ? 'doctor' : 'admin', name: s.user, exp: Date.now() + 30 * 60000 })); window.open(window.ROUTE ? ROUTE('dashboard') : 'dashboard.html', '_blank'); };
  A['ask-consent'] = el => { closeModal(); const t = tBy(el.dataset.slug); audit('send', 'sky', `<b>${esc(me().name)}</b> asked <b>${esc(t.name)}</b> to allow support access`); toast('Consent request sent', `${t.owner} gets an email + in-app prompt`, 'sky', 'send'); };
  A['mod-toggle'] = el => { const k = el.dataset.key;
    if (el.dataset.scope === 'wiz') { const d = ui.wiz.d, inPlan = P_PLANS[d.plan].modules.includes(k), cur = d.overrides[k] === undefined ? inPlan : d.overrides[k]; const nv = !cur; if (nv === inPlan) delete d.overrides[k]; else d.overrides[k] = nv; render(); return; }
    if (!can('*')) return deny('change modules'); const t = tBy(el.dataset.slug), inPlan = plan(t).modules.includes(k), cur = modsOf(t).has(k), nv = !cur;
    if (nv === inPlan) delete t.overrides[k]; else t.overrides[k] = nv;
    audit('blocks', 'teal', `<b>${esc(me().name)}</b> ${nv ? 'enabled' : 'disabled'} <b>${esc(P_MOD[k].label)}</b> for <b>${esc(t.name)}</b>${nv && !inPlan ? ' (extra, billed)' : ''}`);
    toast(`${P_MOD[k].label} ${nv ? 'on' : 'off'}`, nv && !inPlan ? 'Added as a billed extra on the next invoice' : 'Menus update for signed-in staff', 'teal', 'blocks'); render(); };
  A['theme-preset'] = el => { const p = P_PALETTES.find(x => x.key === el.dataset.key); Object.assign(ui.themeDraft, { primary: p.primary, accent: p.accent, preset: p.key }); render(); };
  A['theme-save'] = el => { const t = tBy(el.dataset.slug); if (contrast('#ffffff', ui.themeDraft.primary) < 4.5) return toast('Can’t save', 'Primary colour fails the contrast check.', 'rose', 'contrast');
    t.theme = { ...ui.themeDraft }; audit('palette', 'teal', `<b>${esc(me().name)}</b> changed <b>${esc(t.name)}</b> theme to ${esc(t.theme.preset === 'custom' ? 'custom ' + t.theme.primary : t.theme.preset)}`); toast('Theme saved', 'Applied at each user’s next page load', 'teal', 'palette'); render(); };
  A['demo-upload'] = () => toast('Upload (demo)', 'PNG/SVG up to 1 MB. Stored in object storage, served from the tenant’s subdomain.', 'sky', 'image-up');
  A['note-add'] = el => { const i = $('#noteForm [name=text]'), v = i.value.trim(); if (!v) return i.focus(); tBy(el.dataset.slug).notes.push({ by: me().name, at: nowStr(), text: v }); render(); };
  A.purge = el => { const t = tBy(el.dataset.slug); audit('log-out', 'amber', `<b>${esc(me().name)}</b> signed out all users of <b>${esc(t.name)}</b>`); toast('All sessions ended', `${usersOf(t)} users must sign in again`, 'amber', 'log-out'); };
  A['export-data'] = el => toast('Export started', 'A full encrypted export link will be emailed to the Tenant Admin (DPDP).', 'sky', 'download');
  A['delete-tenant'] = el => { if (!can('*')) return deny('delete tenants'); const t = tBy(el.dataset.slug);
    reasonModal({ title: 'Delete tenant', icon: 'trash-2', tone: 'rose', subject: `<b>${esc(t.name)}</b> is deactivated now and permanently purged after 90 days. An export is sent to the Tenant Admin first.`, reasons: ['Contract ended', 'Tenant’s own request', 'Duplicate / test tenant', 'Other'], slug: t.slug, confirmSlug: true, ok: 'Schedule deletion', danger: true,
      onOk: v => { t.status = 'deleting'; t.statusLog.push({ to: 'inactive', reason: 'Deletion: ' + v.reason, note: v.note, by: me().name, at: fmtDate(today()) }); audit('trash-2', 'rose', `<b>${esc(me().name)}</b> scheduled deletion of <b>${esc(t.name)}</b> — ${esc(v.reason)}`); toast('Deletion scheduled', 'Purge in 90 days. Reactivate any time before that.', 'rose', 'trash-2'); render(); } }); };
  A['export-tenants'] = () => { const rows = [['name', 'subdomain', 'category', 'plan', 'cycle', 'status', 'subscription', 'renews', 'users'], ...S.tenants.map(t => [t.name, t.slug + '.hms.com', P_CATEGORIES[t.cat].label, plan(t).label, t.cycle, t.status, t.subStatus, t.renews, usersOf(t)])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'hms-tenants.csv'; a.click(); };
  A['export-audit'] = () => toast('Audit export', 'CSV with actor, action, tenant, IP and time', 'sky', 'download');
  A['plan-edit'] = () => toast('Plan editor (next)', 'Saves as v2. Existing subscribers stay on v1 until renewal or a manual move.', 'sky', 'layers');
  A['team-invite'] = () => { if (!can('*')) return deny('invite members');
    modal({ title: 'Invite platform member', icon: 'user-plus', size: 'max-w-md', ok: 'Send invite',
      body: `<div class="grid gap-4">${field('name', 'Full name', { req: true })}${field('email', 'Work email', { req: true, type: 'email' })}${field('role', 'Role', { opts: Object.entries(P_ROLES).map(([k, r]) => [k, `${r.label} — ${r.desc}`]), value: 'support' })}</div>
        <div class="mt-4">${note('sky', 'shield-check', 'They must set up an authenticator app on first sign-in. No 2-step, no access.')}</div>`,
      onSubmit: (f, fd) => { if (!fd.get('name').trim()) return setErr(f, 'name', 'Required'), false; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fd.get('email'))) return setErr(f, 'email', 'Valid email'), false;
        S.team.push({ id: 'PU-' + (S.team.length + 1), name: fd.get('name').trim(), email: fd.get('email'), role: fd.get('role'), mfa: false, last: '—', status: 'invited' }); audit('user-plus', 'teal', `<b>${esc(me().name)}</b> invited <b>${esc(fd.get('name'))}</b> as ${P_ROLES[fd.get('role')].label}`); toast('Invite sent', fd.get('email'), 'teal', 'mail'); render(); } }); };
  A['team-toggle'] = el => { const m = S.team.find(x => x.id === el.dataset.id); m.status = m.status === 'disabled' ? 'active' : 'disabled'; audit('user-x', 'slate', `<b>${esc(me().name)}</b> ${m.status === 'disabled' ? 'disabled' : 'enabled'} platform member <b>${esc(m.name)}</b>`); render(); };
  A.as = el => { S.me = el.dataset.id; closeDropdowns(); const m = me(); toast(`Signed in as ${m.name}`, `${P_ROLES[m.role].label}: ${P_ROLES[m.role].desc}`, P_ROLES[m.role].tone, 'user-round'); render(); };
  A.reset = () => { S = pMakeState(); seedExtra(); publishFlows(); ui.wiz = null; store.del('hms-persona'); toast('Demo reset', 'All platform sample data restored', 'teal', 'rotate-ccw'); render(); };
  A.theme = () => { const d = document.documentElement.classList.toggle('dark'); store.set('hms-theme', d ? 'dark' : 'light'); $('#themeBtn').innerHTML = ico(d ? 'sun' : 'moon', 'h-5 w-5'); icons(); };
  A['toggle-sidebar'] = () => { if (innerWidth < 1024) { document.body.classList.add('sb-mobile-open'); $('#sidebarBackdrop').classList.remove('hidden'); return; } const c = document.body.classList.toggle('sb-collapsed'); store.set('hms-sb', c ? '1' : '0'); };
  A['close-mobile'] = () => { document.body.classList.remove('sb-mobile-open'); $('#sidebarBackdrop').classList.add('hidden'); };
  A.signout = () => { store.del('hms-platform-session'); location.reload(); };
  /* wizard */
  A['wiz-cat'] = el => { const d = ui.wiz.d; if (d.cat !== el.dataset.val) { d.cat = el.dataset.val; d.plan = ''; d.overrides = {}; } render(); };
  A['wiz-plan'] = el => { wizCollect(); ui.wiz.d.plan = el.dataset.val; ui.wiz.d.overrides = {}; render(); };
  A['wiz-next'] = () => { wizCollect(); if (!wizValidate()) return; ui.wiz.step++; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  A['wiz-back'] = () => { wizCollect(); ui.wiz.step--; render(); };
  A['wiz-reset'] = () => { ui.wiz = newWiz(); render(); };
  A['wiz-create'] = () => { const d = ui.wiz.d, p = P_PLANS[d.plan];
    runSteps({ title: 'Provisioning ' + d.name, icon: 'rocket', steps: ['Reserving ' + d.slug + '.hms.com', 'Creating tenant, first branch and roles', `Enabling modules for ${P_CATEGORIES[d.cat].label}`, 'Applying theme', d.trial === '0' ? 'Issuing first GST invoice' : `Starting ${d.trial}-day trial`, `Sending invite to ${d.owner}`],
      done: { title: d.name + ' is live', text: `${d.slug}.hms.com is reachable now. ${esc(d.owner)} has been invited.`, actions: btn('ghost', 'Open details', 'arrow-right', `data-go="tenant/${d.slug}/overview"`, 'h-10 px-4') },
      onDone: () => { const users = { Admin: 1 };
        const end = new Date(); if (d.trial !== '0') end.setDate(end.getDate() + +d.trial); else d.cycle === 'yearly' ? end.setFullYear(end.getFullYear() + 1) : end.setMonth(end.getMonth() + 1);
        S.tenants.unshift({ slug: d.slug, name: d.name, cat: d.cat, plan: d.plan, cycle: d.cycle, status: 'active', subStatus: d.trial === '0' ? 'active' : 'trial', renews: end.toISOString().slice(0, 10), since: today(), city: d.city,
          owner: d.owner, phone: d.phone.replace(/\s/g, ''), email: d.email, gstin: d.gstin.toUpperCase() || '—', theme: { ...d.theme }, users, branches: 1, patients: 0, storage: 0, lastActive: '—', overrides: { ...d.overrides }, consent: false, statusLog: [], notes: [], customPrice: p.custom ? 0 : undefined });
        audit('building-2', 'teal', `<b>${esc(me().name)}</b> created <b>${esc(d.name)}</b> (${P_CATEGORIES[d.cat].label} · ${esc(p.label)}) at ${esc(d.slug)}.hms.com`);
        ui.wiz = null; } }); };

  function closeDropdowns() { $$('.dropdown.open').forEach(d => d.classList.remove('open')); }

  function bind() {
    document.addEventListener('click', ev => {
      const dd = ev.target.closest('[data-dd]');
      if (dd) { const m = $('#' + dd.dataset.dd), was = m.classList.contains('open'); closeDropdowns(); if (!was) m.classList.add('open'); return; }
      if (!ev.target.closest('.dropdown')) closeDropdowns();
      const r = ev.target.closest('[data-route]'); if (r) { location.href = window.ROUTE ? ROUTE(r.dataset.route) : r.dataset.route + '.html'; return; }
      const a = ev.target.closest('[data-p]');
      if (a && !a.disabled) { const fn = A[a.dataset.p]; if (fn) { ev.preventDefault(); fn(a, ev); } return; }
      const g = ev.target.closest('[data-go]'); if (g) { closeModal(); go(g.dataset.go); }
    });
    document.addEventListener('change', ev => {
      const el = ev.target.closest('[data-pc]'); if (!el) return;
      if (el.dataset.pc === 'sys-flow') { S.sys.flow = el.value; render(); return; }
      if (el.dataset.pc === 'flow-remind') { const f = S.flows[ui.flowSel]; flowDirty(f); f.settings.remind = +el.value; render(); return; }
      if (el.dataset.pc === 'tenant-flow') { const t = tBy(el.dataset.slug); t.flow = el.value; t.setupDone = Math.min(t.setupDone, 99); audit('list-checks', 'teal', `<b>${esc(me().name)}</b> assigned the ${esc(S.flows[el.value].label)} flow to <b>${esc(t.name)}</b>`); render(); return; }
      if (el.dataset.pc === 'team-role') { const m = S.team.find(x => x.id === el.dataset.id); m.role = el.value; audit('users-round', 'teal', `<b>${esc(me().name)}</b> changed <b>${esc(m.name)}</b> to ${P_ROLES[m.role].label}`); toast('Role updated', `${m.name} is now ${P_ROLES[m.role].label}`, 'teal', 'users-round'); render(); return; }
      ui[el.dataset.pc] = el.value; render();
    });
    let tmr;
    document.addEventListener('input', ev => {
      const ti = ev.target.closest('[data-theme-input]');
      if (ti) { ui.themeDraft[ti.dataset.themeInput] = ti.value; ui.themeDraft.preset = 'custom'; drawPreview(); $$('[data-p="theme-preset"]').forEach(b => b.classList.remove('border-teal-500', 'ring-2', 'ring-teal-500/20')); return; }
      const el = ev.target.closest('[data-pi]'); if (!el) return;
      if (el.dataset.pi === 'wiz-name') { const s = $('#wizForm [name=slug]'); if (s && !s.dataset.touched) { s.value = el.value.toLowerCase().replace(/hospital|clinic|pharmacy|medicals?|chemists?/g, '').trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20); slugHint(); } return; }
      if (el.dataset.pi === 'wiz-slug') { el.dataset.touched = '1'; el.value = el.value.toLowerCase(); slugHint(); return; }
      clearTimeout(tmr); tmr = setTimeout(() => { ui[el.dataset.pi] = el.value; const pos = el.selectionStart; render(); const n = $(`[data-pi="${el.dataset.pi}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 180);
    });
    $('#pSearch').addEventListener('input', e => { ui.q = e.target.value; if (route()[0] !== 'tenants') go('tenants'); else { clearTimeout(tmr); tmr = setTimeout(render, 150); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeDropdowns(); } });
    $('#pModal').addEventListener('click', e => { if (e.target.id === 'pModal') closeModal(); });
    window.addEventListener('hashchange', render);
    // one clock for every countdown on the page (reset windows, persona session)
    setInterval(() => {
      const now = Date.now(); let changed = false;
      S.requests.forEach(r => { if (r.status === 'window' && r.windowEnds <= now) { r.status = 'expired'; changed = true; audit('timer-off', 'slate', `Reset window for <b>${esc(r.user)}</b> expired unused`); } });
      if (S.persona && S.persona.ends <= now) { endPersona(true); return; }
      if (changed) return render();
      $$('[data-countdown]').forEach(el => { const s = Math.max(0, Math.round((+el.dataset.countdown - now) / 1000)); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; });
    }, 1000);
  }

  /* ---------------- sign in (password → authenticator code) ---------------- */
  function loginView(step = 'pw', err = '') {
    const box = $('#pLoginBody');
    if (step === 'pw') box.innerHTML = `<h2 class="text-2xl font-bold text-slate-900 dark:text-white">Platform sign in</h2><p class="mt-1 text-sm text-slate-500">For the HMS team only.</p>
      <form id="lpw" class="mt-6 space-y-4" novalidate>${field('u', 'Username or email', { ph: 'platform', attrs: 'autocomplete="username"' })}${field('p', 'Password', { type: 'password', ph: '••••••••', attrs: 'autocomplete="current-password"' })}
        ${err ? note('rose', 'circle-x', esc(err)) : ''}<button class="h-11 w-full rounded-xl bg-teal-600 text-sm font-semibold text-white hover:bg-teal-700">Continue</button></form>`;
    else box.innerHTML = `<button class="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800" data-p="noop" id="lback">${ico('arrow-left')}Back</button>
      <span class="grid h-12 w-12 place-items-center rounded-2xl ${TONES.teal}">${ico('smartphone', 'h-6 w-6')}</span><h2 class="mt-4 text-2xl font-bold text-slate-900 dark:text-white">2-step verification</h2>
      <p class="mt-1 text-sm text-slate-500">Enter the 6-digit code from your authenticator app.</p>
      <form id="lotp" class="mt-6" novalidate><div class="grid grid-cols-6 gap-2">${Array.from({ length: 6 }, (_, i) => `<input class="otp-box" maxlength="1" inputmode="numeric" data-i="${i}" aria-label="Digit ${i + 1}" />`).join('')}</div>
        ${err ? `<div class="mt-3">${note('rose', 'circle-x', esc(err))}</div>` : ''}<button class="mt-5 h-11 w-full rounded-xl bg-teal-600 text-sm font-semibold text-white hover:bg-teal-700">Verify &amp; sign in</button></form>`;
    icons();
    if (step === 'pw') { $('#lpw [name=u]').focus(); $('#lpw').onsubmit = e => { e.preventDefault(); const f = e.target; if (f.u.value.trim() === 'platform' && f.p.value === 'Platform@123') loginView('otp'); else { loginView('pw', 'Wrong username or password.'); $('#pLoginBody').classList.add('shake'); setTimeout(() => $('#pLoginBody').classList.remove('shake'), 400); } }; }
    else {
      const boxes = $$('.otp-box'); boxes[0].focus();
      boxes.forEach((b, i) => { b.oninput = () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && boxes[i + 1]) boxes[i + 1].focus(); if (boxes.every(x => x.value)) $('#lotp').requestSubmit(); };
        b.onkeydown = e => { if (e.key === 'Backspace' && !b.value && boxes[i - 1]) boxes[i - 1].focus(); };
        b.onpaste = e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length === 6) { e.preventDefault(); boxes.forEach((x, k) => x.value = t[k]); $('#lotp').requestSubmit(); } }; });
      $('#lback').onclick = () => loginView('pw');
      $('#lotp').onsubmit = e => { e.preventDefault(); if (!boxes.every(x => /\d/.test(x.value))) return loginView('otp', 'Enter all 6 digits.');
        store.set('hms-platform-session', JSON.stringify({ uid: 'PU-1', exp: Date.now() + 8 * 36e5 })); $('#pLogin').remove(); render(); toast('Signed in', 'Ravi Kumar · Owner', 'teal', 'shield-check'); };
    }
  }
  A.noop = () => {};
  /* setup flows */
  const curFlow = () => S.flows[ui.flowSel];
  A['flow-sel'] = el => { ui.flowSel = el.dataset.key; render(); };
  A['step-req'] = el => { if (!can('*')) return deny('edit flows'); const f = curFlow(); flowDirty(f); f.steps[+el.dataset.i].required = !f.steps[+el.dataset.i].required; render(); };
  A['step-move'] = el => { if (!can('*')) return deny('edit flows'); const f = curFlow(), i = +el.dataset.i, j = i + +el.dataset.d; if (j < 0 || j >= f.steps.length) return; flowDirty(f); [f.steps[i], f.steps[j]] = [f.steps[j], f.steps[i]]; render(); };
  A['step-del'] = el => { if (!can('*')) return deny('edit flows'); const f = curFlow(); flowDirty(f); f.steps.splice(+el.dataset.i, 1); render(); };
  A['flow-set'] = el => { if (!can('*')) return deny('edit flows'); const f = curFlow(); flowDirty(f); f.settings[el.dataset.k] = !f.settings[el.dataset.k]; render(); };
  A['step-add'] = () => { const f = curFlow(), have = new Set(f.steps.map(s => s.key));
    const lib = Object.entries(P_STEP_LIB).filter(([k, L]) => !have.has(k) && (f.cat === 'other' || !L.cats || L.cats.includes(f.cat)) && (!L.mod || f.cat === 'other' || P_MOD[L.mod][f.cat[0]] !== '-'));
    modal({ title: 'Add a step', icon: 'list-plus', size: 'max-w-lg', sub: `From the step library — only steps that fit ${esc(f.label)}`, ok: 'Add selected',
      body: lib.length ? `<div class="space-y-2">${lib.map(([k, L]) => `<label class="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 has-[:checked]:border-teal-500 has-[:checked]:bg-teal-50/60 dark:border-slate-700 dark:has-[:checked]:bg-teal-500/10">
        <input type="checkbox" name="k" value="${k}" class="h-4 w-4 rounded text-teal-600"><span class="grid h-8 w-8 place-items-center rounded-lg ${TONES.slate}">${ico(L.icon)}</span><span class="min-w-0 flex-1"><span class="block text-sm font-semibold">${esc(L.title)}</span><span class="block text-xs text-slate-500">${esc(L.desc)}</span></span></label>`).join('')}</div>
        <label class="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" name="req" class="h-4 w-4 rounded text-teal-600"> Make them required</label>` : '<p class="text-sm text-slate-500">Every fitting step is already in this flow.</p>',
      onSubmit: (frm, fd) => { const ks = fd.getAll('k'); if (!ks.length) return false; flowDirty(f); const gi = f.steps.findIndex(s => s.key === 'golive');
        f.steps.splice(gi < 0 ? f.steps.length : gi, 0, ...ks.map(k => ({ key: k, required: !!fd.get('req') }))); toast(`${ks.length} step${ks.length > 1 ? 's' : ''} added`, 'Placed before Go-live. Publish to make it live.', 'teal', 'list-plus'); render(); } }); };
  A['flow-discard'] = () => { const f = curFlow(); if (f.pubSteps) f.steps = f.pubSteps.map(s => ({ ...s })); f.pubSteps = null; f.status = 'published'; render(); };
  A['flow-publish'] = () => { const f = curFlow();
    H_confirm(`Publish ${f.label} flow v${f.version + 1}?`, 'New tenants get this version. Tenants already in setup keep the version they started with.', () => {
      f.version++; f.status = 'published'; f.pubSteps = null; f.updated = fmtDate(today()); f.by = me().name; publishFlows();
      audit('list-checks', 'teal', `<b>${esc(me().name)}</b> published the <b>${esc(f.label)}</b> setup flow v${f.version} (${f.steps.length} steps)`);
      toast(`${f.label} flow v${f.version} published`, 'Open the hospital demo as Admin — its checklist now follows this flow.', 'teal', 'upload'); render(); }); };
  A['flow-dup'] = () => { if (!can('*')) return deny('create flows'); const f = curFlow();
    modal({ title: 'Duplicate flow', icon: 'copy-plus', size: 'max-w-sm', ok: 'Create draft', body: field('name', 'New flow name', { value: 'Diagnostic Centre', req: true }),
      onSubmit: (frm, fd) => { const name = fd.get('name').trim(); if (!name) return setErr(frm, 'name', 'Required'), false; const k = 'custom' + Date.now();
        S.flows[k] = { ...JSON.parse(JSON.stringify(f)), label: name, cat: 'other', icon: 'shapes', tone: 'slate', version: 0, status: 'draft', pubSteps: null };
        ui.flowSel = k; toast('Draft created', `${name} — edit steps, then publish v1`, 'teal', 'copy-plus'); render(); } }); };
  A['setup-nudge'] = el => { const t = tBy(el.dataset.slug), x = setupOf(t); audit('send', 'sky', `<b>${esc(me().name)}</b> nudged <b>${esc(t.name)}</b> about “${esc(P_STEP_LIB[x.next.key].title)}”`); toast('Nudge sent', `${t.owner}: “Next up — ${P_STEP_LIB[x.next.key].title}”`, 'sky', 'send'); };
  A['setup-step'] = el => { const t = tBy(el.dataset.slug), x = setupOf(t); t.setupDone = x.done + 1; t.setupDays = 0;
    if (t.setupDone >= x.st.length) { audit('rocket', 'emerald', `<b>${esc(t.name)}</b> finished setup and requested go-live`); toast('Go-live requested', `${t.name} completed every step`, 'emerald', 'rocket'); } render(); };
  function H_confirm(title, text, ok) { modal({ title, icon: 'circle-help', size: 'max-w-sm', ok: 'Confirm', body: `<p class="text-sm text-slate-600 dark:text-slate-300">${text}</p>`, onSubmit: () => { ok(); } }); }
  /* system map */
  A['sys-node'] = el => { S.sys.sel = el.dataset.key; if (el.dataset.tab) ui.sysTab = el.dataset.tab; closeModal(); if (route()[0] !== 'system') go('system'); else render(); };
  A.incident = () => { if (!can('system')) return deny('simulate incidents');
    modal({ title: 'Simulate an incident', icon: 'zap', tone: 'amber', size: 'max-w-md', sub: 'Makes a checkpoint fail so you can see the alert path end to end.', foot: btn('ghost', 'Close', '', 'data-p="close-modal"'),
      body: `<div class="space-y-2">${SYS_INCIDENTS.map((x, i) => `<button class="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-amber-300 hover:bg-amber-50/40 dark:border-slate-700 dark:hover:bg-amber-500/5" data-p="incident-go" data-i="${i}">
        <span class="grid h-9 w-9 place-items-center rounded-lg ${TONES[x.sev === 'critical' ? 'rose' : 'amber']}">${ico(x.icon)}</span><span class="min-w-0 flex-1"><span class="block text-sm font-semibold">${esc(x.label)}</span><span class="block text-xs text-slate-500">${esc(nodeBy(x.node).label)} · ${x.sev}${x.release ? ' · linked to release ' + x.release : ''}</span></span></button>`).join('')}</div>` }); };
  A['incident-go'] = el => { closeModal(); applyIncident(SYS_INCIDENTS[+el.dataset.i]); };
  A['alert-open'] = el => { const a = S.sys.alerts.find(x => x.id === el.dataset.id); modal({ title: `Alert ${a.id}`, icon: 'siren', tone: a.sev === 'critical' ? 'rose' : 'amber', size: 'max-w-2xl', foot: btn('ghost', 'Close', '', 'data-p="close-modal"'), body: alertCard(a) }); };
  A['alert-ack'] = el => { const a = S.sys.alerts.find(x => x.id === el.dataset.id); a.status = 'ack'; a.ackBy = me().name; closeModal(); audit('eye', 'violet', `<b>${esc(me().name)}</b> acknowledged alert ${a.id}`); toast('Acknowledged', 'Others now see you are on it.', 'violet', 'eye'); render(); };
  A['alert-resolve'] = el => { const a = S.sys.alerts.find(x => x.id === el.dataset.id);
    modal({ title: `Resolve ${a.id}`, icon: 'check', tone: 'emerald', size: 'max-w-md', ok: 'Resolve', body: field('note', 'What fixed it?', { area: true, rows: 3, req: true, ph: 'e.g. scaled workers to 4; backlog cleared' }),
      onSubmit: (frm, fd) => { if (!fd.get('note').trim()) return setErr(frm, 'note', 'Add a short note'), false; resolveAlert(a, fd.get('note').trim()); audit('circle-check', 'emerald', `<b>${esc(me().name)}</b> resolved alert ${a.id} — ${esc(fd.get('note'))}`); toast('Alert resolved', a.msg, 'emerald', 'circle-check'); render(); } }); };
  A.rollback = () => { if (!can('deploy')) return deny('roll back'); closeModal(); const live = liveRel(), prev = S.sys.releases.find(r => r.status === 'previous'); if (!prev) return;
    runSteps({ title: `Rolling back to ${prev.ver}`, icon: 'undo-2', steps: [`Freezing rollout of ${live.ver}`, `Deploying ${prev.ver} images (api, worker, spa)`, 'Keeping migration 0087 — additive, safe with old code', 'Health checkpoints: waiting for green', `Closing alerts linked to ${live.ver}`],
      done: { title: `${prev.ver} is live`, text: `${live.ver} is marked rolled back. Fix forward on a new release.` },
      onDone: () => { live.status = 'rolledback'; prev.status = 'live'; openAlerts().filter(a => a.release === live.ver).forEach(a => resolveAlert(a, `Rolled back to ${prev.ver}`));
        audit('undo-2', 'rose', `<b>${esc(me().name)}</b> rolled production back from ${live.ver} to ${prev.ver}`); } }); };
  A.promote = () => { if (!can('deploy')) return deny('deploy'); const stg = S.sys.releases.find(r => r.status === 'staging'), live = liveRel();
    if (openAlerts().some(a => a.sev === 'critical')) return toast('Deploys are frozen', 'A critical alert is open. Resolve or roll back first.', 'rose', 'lock');
    runSteps({ title: `Deploying ${stg.ver.replace('-rc.2', '')}`, icon: 'rocket', steps: ['Build images', 'Unit + integration tests (1,312)', 'Migration dry-run 0088 on prod copy', 'Canary 10% — 14 tenants', 'Health checkpoints green for 10 min', 'Full rollout'],
      done: { title: 'Deployed to production', text: 'Every gate passed. The system map shows the new version.' },
      onDone: () => { S.sys.releases.forEach(r => { if (r.status === 'previous') r.status = 'old'; }); live.status = 'previous'; stg.ver = stg.ver.replace('-rc.2', ''); stg.env = 'production'; stg.status = 'live'; stg.at = nowStr(); stg.by = 'CI · approved by ' + me().name;
        audit('rocket', 'teal', `<b>${esc(me().name)}</b> deployed ${stg.ver} to production`); } }); };

  function boot() {
    if (document.documentElement.dataset.sb === '1') document.body.classList.add('sb-collapsed');
    $('#themeBtn').innerHTML = ico(document.documentElement.classList.contains('dark') ? 'sun' : 'moon', 'h-5 w-5');
    bind();
    if (!store.get('hms-setup-flows')) publishFlows();
    let ok = false; try { const s = JSON.parse(store.get('hms-platform-session') || 'null'); ok = s && s.exp > Date.now(); } catch (e) {}
    if (ok) { $('#pLogin').remove(); render(); } else { loginView(); render(); }
    icons();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
