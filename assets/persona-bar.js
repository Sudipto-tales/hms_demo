/* HMS demo — support-session banner (Doc 06 §1, Doc 08 §8).
 * When the Platform Console starts persona access it writes `hms-persona` to localStorage.
 * Every tenant screen then shows who is acting, the mode, and a live countdown. */
(() => {
  'use strict';
  let s = null;
  try { s = JSON.parse(localStorage.getItem('hms-persona') || 'null'); } catch (e) {}
  if (!s || !(s.ends > Date.now())) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bar = document.createElement('div');
  bar.className = 'sticky top-0 z-[60] flex flex-wrap items-center gap-3 bg-violet-600 px-4 py-2 text-sm text-white sm:px-6';
  bar.innerHTML = `<i data-lucide="venetian-mask" class="h-4 w-4"></i>
    <span>Support session: <b>${esc(s.by)}</b> (HMS platform) is acting as <b>${esc(s.user)}</b> · ${s.write ? 'read &amp; write' : 'read-only'} · logged in your audit log</span>
    <span id="personaLeft" class="rounded-md bg-white/15 px-2 py-0.5 font-mono font-bold"></span><span class="flex-1"></span>
    <button id="personaEnd" class="rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25">End session</button>`;
  const end = () => { try { localStorage.removeItem('hms-persona'); localStorage.removeItem('hms-session'); } catch (e) {} location.replace(window.ROUTE ? ROUTE('index') : 'index.html'); };
  const tick = () => { const left = Math.max(0, Math.round((s.ends - Date.now()) / 1000)); document.getElementById('personaLeft').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (!left) end(); };
  const mount = () => { document.getElementById('main').prepend(bar); document.getElementById('personaEnd').onclick = end; tick(); setInterval(tick, 1000); window.lucide && lucide.createIcons(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
