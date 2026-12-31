(() => {
  'use strict';

  const guest = document.querySelector('.guest-home');
  const member = document.querySelector('#memberHome').content.firstElementChild;
  const meta = document.querySelector('.home-meta');
  const credit = document.querySelector('#memberCredit')?.content.firstElementChild;
  const publicTitle = meta.textContent;
  let dispose;
  function renderHome() {
    if (window.KinojoMembership?.active()) {
      if (member.isConnected) return;
      guest.replaceWith(member);
      meta.textContent = '아이온2 · 지켈 서버 · 깡 레기온';
      if (credit) footer.append(credit);
      window.dispatchEvent(new Event('kinojo:member-banner'));
      dispose = mountRecords();
    } else {
      dispose?.();
      dispose = null;
      if (member.isConnected) member.replaceWith(guest);
      meta.textContent = publicTitle;
      credit?.remove();
      request();
    }
  }
  const footer = document.querySelector('.common-footer');
  const feed = document.querySelector('#kjAionFeed');
  let job;
  function measure() {
    job = 0;
    if (!guest.offsetWidth || guest.closest('[data-shell-parked]')) return;
    // Use shell padding. The expanded player is an overlay.
    const style = footer && getComputedStyle(footer);
    const foot = footer ? footer.getBoundingClientRect().height
      + parseFloat(style.marginTop) + parseFloat(style.marginBottom) : 0;
    const details = feed.querySelector('details[open]');
    const extra = details ? details.offsetHeight - details.querySelector('summary').offsetHeight - 2 : 0;
    const room = innerHeight - guest.getBoundingClientRect().top - scrollY + extra - foot
      - parseFloat(getComputedStyle(document.body).paddingBottom)
      - parseFloat(getComputedStyle(guest).marginBottom);
    if (Number.isFinite(room)) guest.style.setProperty('--room', Math.floor(room) + 'px');
  }
  function request() {
    if (!job) job = requestAnimationFrame(measure);
  }
  const observer = new ResizeObserver(request);
  [feed, footer, guest.parentElement, document.querySelector('.kinojo-page-heading')]
    .filter(Boolean).forEach(element => observer.observe(element));
  for (const event of ['resize', 'kinojo:bgm-size-changed', 'pageshow']) {
    window.addEventListener(event, request);
  }
  document.fonts.ready.then(request);
  window.addEventListener('kinojo:membership', renderHome);
  renderHome();

  function mountRecords() {
    const controller = new AbortController();
    const {signal} = controller;
    const motion = window.KinojoMotion;
    const { esc, full, power } = motion;
    const list = document.querySelector('[data-sanctuary-master-list="directory"]');
    const records = document.getElementById('homeRecords');
    const api = window.KinojoSupabase;
    const timeFormat = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });

    let master = [];
    let schedule;
    let requestId = 0;

    function renderSchedule() {
      if (!schedule) return;
      const byCode = new Map(master.map(item => [item.code, item.id]));
      for (const link of list.querySelectorAll('.kinojo-sanctuary-link')) {
        const code = new URL(link.href).searchParams.get('id');
        const id = byCode.get(code);
        const times = schedule.filter(item => id != null && String(item.sanctuaryId) === String(id));
        const next = times.find(item => Date.parse(item.endAt || item.startAt) >= Date.now());
        const label = document.createElement('span');
        label.className = 'home-time';
        if (next) {
          const date = next.occurrenceDate.slice(5).replace('-', '/');
          const day = '일월화수목금토'[new Date(next.occurrenceDate).getUTCDay()];
          label.textContent = date + ' (' + day + ') ' + timeFormat.format(new Date(next.startAt));
        } else {
          label.textContent = times.length ? '종료' : '미정';
        }
        link.querySelector('.home-time')?.remove();
        link.lastElementChild.before(label);
      }
    }

    async function loadSchedule() {
      const current = ++requestId;
      const stop = motion.progress();
      const today = new Date(Date.now() + 9 * 3600000);
      const start = new Date(today);
      start.setUTCDate(today.getUTCDate() - (today.getUTCDay() + 4) % 7);
      const end = new Date(start);
      end.setUTCDate(start.getUTCDate() + 7);
      const from = start.toISOString().slice(0, 10);
      const until = end.toISOString().slice(0, 10);
      schedule = null;
      list.querySelectorAll('.home-time').forEach(label => label.remove());
      const status = document.querySelector('.home-schedule-status');
      status.hidden = true;
      try {
        const result = await api.getSanctuaryManagementMonth(today.toISOString().slice(0, 7));
        if (current !== requestId) return;
        if (!result?.ok || !Array.isArray(result.occurrences)) throw new Error();
        schedule = result.occurrences.filter(item => item?.occurrenceDate >= from &&
          item.occurrenceDate < until && Number.isFinite(Date.parse(item.startAt)))
          .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
        renderSchedule();
      } catch {
        if (current === requestId) status.hidden = false;
      } finally {
        stop();
      }
    }

    function summaryRow(label, key, item, value) {
      const name = item?.name || item?.characterName || item?.character_name;
      if (!name || value == null || value === '' || full(value) === '–') return '';
      const id = 'home-record-' + key;
      const job = item.className || item.class_name || item.job || '';
      const server = (item.serverName || item.server_name || item.meta || '').replace(/^(천족|마족)\s*·\s*/, '');
      const tag = [item.rankingLegionName || item.legionName, server].filter(Boolean).join(' · ');
      const score = key === 'enhance' ? (value > 0 ? '+' : '') + full(value) + ' Lv' : power(value, key === 'growth');
      return '<tr class="v3-row" data-v3-row><th scope="row">' + label + '</th>'
        + '<td><div class="home-character">' + motion.classIcon(job)
        + '<button type="button" data-v3-expand aria-expanded="false" aria-controls="' + id + '" title="' + esc(name) + '">' + esc(name) + '</button>'
        + (tag ? '<small>' + esc(tag) + '</small>' : '') + '</div></td>'
        + '<td class="home-score" title="' + full(value) + '">' + score + '</td>'
        + '<td class="home-arrow"><span class="v3-arrow" aria-hidden="true">›</span></td></tr>'
        + motion.detail({
          id, columns: 4, name, profile: item.profileImageUrl, meta: [['클래스', job], ['소속', tag], [label, full(value)]],
          pve: item.pvePower ?? item.pve_power ?? item.latest_pve_combat_power,
          pvp: item.pvpPower ?? item.pvp_power ?? item.latest_pvp_combat_power,
          footer: '<a class="v3-btn" href="hof/">명예의 전당 ›</a>'
        });
    }

    async function loadRecords() {
      const stop = motion.progress();
      records.innerHTML = motion.skeleton(4);
      try {
        const data = await api.rpc('kinojo_web_get_hof_display_v301', {p_include_subs: false, p_include_all_legions: false});
        if (signal.aborted) return;
        if (!data || data.ok === false) throw new Error();
        const summary = data.summarySections || {};
        const pve = (summary.pveTop || summary.pveTop3 || data.pveTop || data.pveTop3)?.[0];
        const pvp = (summary.pvpTop || summary.pvpTop3 || data.pvpTop || data.pvpTop3)?.[0];
        const growth = data.weeklyAwards?.growthKing?.[0] || summary.growthGod;
        const enhance = data.weeklyAwards?.bulkUp?.[0] || summary.enhanceGod;
        const rows = summaryRow('PvE 1위', 'pve', pve, pve?.pvePower ?? pve?.pve_power ?? pve?.latest_pve_combat_power ?? pve?.value)
          + summaryRow('PvP 1위', 'pvp', pvp, pvp?.pvpPower ?? pvp?.pvp_power ?? pvp?.latest_pvp_combat_power ?? pvp?.value)
          + summaryRow('성장의 신', 'growth', growth, growth?.powerDelta ?? growth?.power_delta ?? growth?.valueDelta ?? growth?.value)
          + summaryRow('강화의 신', 'enhance', enhance, enhance?.itemLevelDelta ?? enhance?.item_level_delta ?? enhance?.valueDelta ?? enhance?.value);
        records.closest('section').hidden = !rows;
        records.innerHTML = rows ? '<table aria-labelledby="homeWeeklyTitle"><tbody>' + rows + '</tbody></table>' : '';
        motion.animateRows(records);
      } catch {
        if (signal.aborted) return;
        records.innerHTML = '<p class="home-error" role="alert">이번 주 기록을 불러오지 못했습니다.</p>';
      } finally {
        records.setAttribute('aria-busy', 'false');
        stop();
      }
    }

    records.addEventListener('click', event => {
      const row = event.target.closest('[data-v3-row]');
      if (!row) return;
      const previous = records.querySelector('[data-v3-row][data-v3-open]');
      if (previous) motion.toggle(previous, false);
      if (previous === row) return;
      motion.toggle(row, true);
      motion.leaders().then(lead => motion.applyLeaders(row.nextElementSibling, lead));
    }, {signal});

    function setMaster(payload) {
      master = payload.items;
      renderSchedule();
    }
    window.addEventListener('kinojo:sanctuary-master-rendered', event => setMaster(event.detail), {signal});
    if (window.KinojoSanctuaryMaster) {
      window.KinojoSanctuaryMaster.load().then(payload => {
        if (!signal.aborted) window.KinojoSanctuaryMaster.renderAll(payload);
      }).catch(() => {
        if (!signal.aborted) document.querySelector('.home-schedule-status').hidden = false;
      });
    } else if (list.querySelector('.sanctuary-master-loading')) {
      list.innerHTML = motion.skeleton(4);
    }

    loadSchedule();
    loadRecords();
    return () => {
      controller.abort();
      requestId++;
      records.replaceChildren();
      list.replaceChildren();
    };
  }
})();
