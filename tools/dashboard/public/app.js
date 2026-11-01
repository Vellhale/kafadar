// Kafadar Paneli: /api/dashboard verisini çizer (sunucu: ../server.mjs).
// Kulüp ve film adları kullanıcılardan gelir: DOM'a yalnızca textContent ile yazılır.

const STORAGE_KEY = 'kafadar.panel.v1';
const AUTO_REFRESH_MS = 5 * 60 * 1000;
const MAX_CLUB_MEMBERS = 6;

const WEEKLY_METRICS = [
  { key: 'active_users', title: 'Aktif kullanıcı' },
  { key: 'signups', title: 'Kayıt' },
  { key: 'onboarded', title: 'Başlangıç adımlarını bitiren' },
  { key: 'club_joins', title: 'Kulübe katılım' },
  { key: 'sessions_planned', title: 'Planlanan oturum' },
  { key: 'sessions_held', title: 'Gerçekleşen oturum' },
  { key: 'attendees', title: 'Sesli odaya giren' },
  { key: 'chat_messages', title: 'Sohbet mesajı' },
];

const NUMBER = new Intl.NumberFormat('tr-TR');
const COMPACT = new Intl.NumberFormat('tr-TR', { notation: 'compact' });

const state = { source: 'cloud', weeks: 8, data: null, loading: false, ...readSaved() };

const byId = (id) => document.getElementById(id);
const content = byId('content');
const tooltip = byId('tooltip');

// ---------------------------------------------------------------- yardımcılar

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = String(value);
    else if (key === 'style') Object.assign(node.style, value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  node.append(...children.flat().filter((child) => child != null && child !== false));
  return node;
}

function svg(tag, attrs = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) if (value != null) node.setAttribute(key, String(value));
  if (text != null) node.textContent = String(text);
  return node;
}

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const day = (value) => new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
const weekLabel = (value) => day(value).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dateTime = (value) =>
  new Date(value).toLocaleString('tr-TR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

function relative(value) {
  if (!value) return '—';
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return 'az önce';
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} saat önce`;
  return `${Math.round(hours / 24)} gün önce`;
}

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return {
      ...(saved.source === 'local' || saved.source === 'cloud' ? { source: saved.source } : {}),
      ...([4, 8, 12].includes(saved.weeks) ? { weeks: saved.weeks } : {}),
    };
  } catch {
    return {};
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ source: state.source, weeks: state.weeks }));
  } catch {
    // Tarayıcı depolaması kapalıysa seçim yalnızca bu oturumda kalır
  }
}

// ---------------------------------------------------------------- ipucu

function placeTooltip(event) {
  const target = event.currentTarget;
  const rect = target.getBoundingClientRect();
  const pointer = event.type.startsWith('pointer');
  const x = pointer ? event.clientX : rect.left + rect.width / 2;
  const y = pointer ? event.clientY : rect.top;
  const box = tooltip.getBoundingClientRect();
  tooltip.style.left = `${Math.min(Math.max(8, x - box.width / 2), window.innerWidth - box.width - 8)}px`;
  tooltip.style.top = `${Math.max(8, y - box.height - 14)}px`;
}

/** Değer önde, etiket arkada; fareyle ve klavye odağıyla aynı içerik */
function withTooltip(node, value, label) {
  const show = (event) => {
    tooltip.replaceChildren(el('strong', { text: value }), el('span', { text: label }));
    tooltip.hidden = false;
    placeTooltip(event);
  };
  const hide = () => {
    tooltip.hidden = true;
  };
  node.addEventListener('pointerenter', show);
  node.addEventListener('pointermove', placeTooltip);
  node.addEventListener('pointerleave', hide);
  node.addEventListener('focus', show);
  node.addEventListener('blur', hide);
  return node;
}

// ---------------------------------------------------------------- özet kutuları

function deltaNode(current, previous, period) {
  if (previous == null) return el('span', { class: 'tile-sub', text: period });
  const diff = current - previous;
  if (diff === 0) return el('span', { class: 'tile-sub', text: `${period} aynı` });
  return el(
    'span',
    { class: 'tile-sub' },
    el('span', { class: `delta ${diff > 0 ? 'up' : 'down'}`, text: `${diff > 0 ? '▲' : '▼'} ${NUMBER.format(Math.abs(diff))}` }),
    ` ${period}`,
  );
}

/** Son hafta vurgu renginde, öncekiler geri planda */
function sparkline(values) {
  if (values.length < 2) return null;
  const width = 96;
  const height = 30;
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => [
    3 + (index / (values.length - 1)) * (width - 6),
    height - 4 - (value / max) * (height - 8),
  ]);
  const chart = svg('svg', { class: 'spark', width, height, viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
  chart.append(
    svg('polyline', {
      points: points.map(([x, y]) => `${x},${y}`).join(' '),
      fill: 'none',
      stroke: 'var(--deemphasis)',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
    }),
  );
  const [lastX, lastY] = points.at(-1);
  chart.append(svg('circle', { cx: lastX, cy: lastY, r: 4, fill: 'var(--series-1)', stroke: 'var(--surface)', 'stroke-width': 2 }));
  return chart;
}

function tile(label, value, sub, chart) {
  return el(
    'article',
    { class: 'tile' },
    el('span', { class: 'tile-label', text: label }),
    el('div', { class: 'tile-row' }, el('span', { class: 'tile-value', text: NUMBER.format(value ?? 0) }), chart),
    sub,
  );
}

function renderKpis({ totals, weeks }) {
  const current = weeks.at(-1) ?? {};
  const previous = weeks.at(-2);
  byId('kpis').replaceChildren(
    tile('Kayıt olan', totals.users, el('span', { class: 'tile-sub', text: `bu hafta ${NUMBER.format(current.signups ?? 0)} yeni` })),
    tile(
      'Bu hafta aktif',
      current.active_users,
      deltaNode(current.active_users ?? 0, previous?.active_users, 'geçen haftaya göre'),
      sparkline(weeks.map((week) => week.active_users)),
    ),
    tile(
      'Gerçekleşen oturum',
      totals.sessions_held,
      el('span', { class: 'tile-sub', text: `${NUMBER.format(totals.sessions_planned)} oturum planlandı` }),
    ),
    tile(
      'Sesli odaya giren',
      totals.attendees,
      el('span', {
        class: 'tile-sub',
        text: totals.attendees > 0 ? `ikinci oturuma gelen: %${percent(totals.repeat_attendees, totals.attendees)}` : 'henüz giriş yok',
      }),
    ),
    tile('Sohbet mesajı', totals.messages, deltaNode(current.chat_messages ?? 0, previous?.chat_messages, 'bu hafta, geçen haftaya göre')),
  );
}

// ---------------------------------------------------------------- huni

/** En çok kişinin kaybedildiği adım (bir önceki adıma göre); kayıp yoksa -1 */
function biggestDrop(funnel) {
  let index = -1;
  let largest = 0;
  for (let i = 1; i < funnel.length; i += 1) {
    const lost = Number(funnel[i - 1].users) - Number(funnel[i].users);
    if (lost > largest) {
      largest = lost;
      index = i;
    }
  }
  return index;
}

function renderFunnel(funnel) {
  const top = Number(funnel[0]?.users ?? 0);
  const max = Math.max(1, ...funnel.map((step) => Number(step.users)));
  const drop = biggestDrop(funnel);
  byId('funnel').replaceChildren(
    ...funnel.map((step, index) => {
      const users = Number(step.users);
      const previous = index > 0 ? Number(funnel[index - 1].users) : null;
      const ofTop = percent(users, top);
      const ofPrevious = previous ? percent(users, previous) : null;
      const note =
        previous == null ? 'başlangıç' : previous === 0 ? 'önceki adımda kimse yok' : `önceki adımdan %${ofPrevious}`;
      const row = el(
        'li',
        { class: 'funnel-row', tabindex: 0 },
        el('div', { class: 'funnel-label' }, el('span', { text: step.label }), el('small', { text: note })),
        el(
          'div',
          { class: 'funnel-track' },
          users > 0 ? el('div', { class: 'funnel-bar', style: { width: `calc((100% - 150px) * ${users / max})` } }) : null,
          el(
            'span',
            { class: 'funnel-value' },
            NUMBER.format(users),
            el('span', { text: ` · %${ofTop}` }),
            index === drop ? el('span', { class: 'drop-flag', text: 'en büyük kayıp' }) : null,
          ),
        ),
      );
      const detail = [`kayıtların %${ofTop}`, ofPrevious != null ? `önceki adımdan %${ofPrevious}` : null]
        .filter(Boolean)
        .join(' · ');
      return withTooltip(row, `${NUMBER.format(users)} kişi`, `${step.label} · ${detail}`);
    }),
  );
}

// ---------------------------------------------------------------- değerlendirme

function renderInsights({ funnel, weeks, totals, clubs, feedback_counts: feedback }) {
  const items = [];
  const add = (icon, text) => items.push(el('li', {}, el('span', { class: 'insight-icon', 'aria-hidden': 'true', text: icon }), el('span', { text })));

  if (totals.users < 10) {
    add('i', `Şimdilik ${NUMBER.format(totals.users)} gerçek kullanıcı var (senin test hesapların dahil); oranları yorumlamak için erken.`);
  }

  const drop = biggestDrop(funnel);
  if (drop > 0) {
    const from = funnel[drop - 1];
    const to = funnel[drop];
    add(
      '↘',
      `En büyük kayıp “${from.label}” → “${to.label}” adımında: ${NUMBER.format(Number(from.users))} kişiden ${NUMBER.format(Number(to.users))} kişiye düşüyor.`,
    );
  }

  const current = weeks.at(-1);
  const previous = weeks.at(-2);
  if (current && previous) {
    const diff = current.active_users - previous.active_users;
    const trend = diff > 0 ? `${diff} kişi artmış` : diff < 0 ? `${-diff} kişi azalmış` : 'değişmemiş';
    add(diff >= 0 ? '↗' : '↘', `Bu hafta ${NUMBER.format(current.active_users)} kişi aktif; geçen haftaya göre ${trend}.`);
  }

  if (totals.sessions_planned > 0) {
    add(
      '◎',
      `Planlanan ${NUMBER.format(totals.sessions_planned)} oturumun ${NUMBER.format(totals.sessions_held)} tanesi gerçekleşti (en az iki kişi sesli odaya girdi).`,
    );
  }

  if (totals.attendees > 0) {
    add('↻', `Sesli odaya girenlerin %${percent(totals.repeat_attendees, totals.attendees)} kadarı ikinci bir oturuma da geldi.`);
  } else {
    add('·', 'Henüz kimse sesli odaya girmedi; ilk oturumlar gerçekleştiğinde katılım burada görünecek.');
  }

  const activeClubs = clubs.filter((club) => club.status === 'active').length;
  if (clubs.length > 0) {
    add('▣', `Gerçek üyesi olan ${NUMBER.format(clubs.length)} kulübün ${NUMBER.format(activeClubs)} tanesi aktif (4+ üye).`);
  }

  const feedbackTotal = feedback ? feedback.bug + feedback.idea + feedback.other : 0;
  if (feedbackTotal > 0) {
    add(
      '✉',
      `${NUMBER.format(feedbackTotal)} geri bildirim geldi: ${NUMBER.format(feedback.bug)} hata, ${NUMBER.format(feedback.idea)} öneri. Ayrıntılar aşağıda.`,
    );
  }

  byId('insights').replaceChildren(...items);
}

// ---------------------------------------------------------------- haftalık küçük grafikler

/** Eksen için temiz üst sınır: orta çizgi de tam sayı kalsın */
function niceCeil(value) {
  if (value <= 2) return 2;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 4, 6, 8, 10]) if (value <= step * magnitude) return step * magnitude;
  return 10 * magnitude;
}

/** Üstte 4px yuvarlak, tabanda kare sütun */
function columnPath(x, y, width, height) {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

function miniChart(weeks, { key, title }) {
  const values = weeks.map((week) => Number(week[key]));
  const current = values.at(-1) ?? 0;
  const max = niceCeil(Math.max(...values, 0));
  const size = { width: 300, height: 118, left: 28, right: 4, top: 8, bottom: 22 };
  const plotWidth = size.width - size.left - size.right;
  const plotHeight = size.height - size.top - size.bottom;
  const band = plotWidth / values.length;
  const barWidth = Math.min(24, band - 2, band * 0.7);
  const yOf = (value) => size.top + plotHeight - (value / max) * plotHeight;

  const chart = svg('svg', { viewBox: `0 0 ${size.width} ${size.height}`, role: 'img', 'aria-label': `${title}, haftalık` });
  for (const tick of [0, max / 2, max]) {
    chart.append(svg('line', { x1: size.left, x2: size.width - size.right, y1: yOf(tick), y2: yOf(tick), class: tick === 0 ? 'baseline' : 'gridline' }));
    chart.append(svg('text', { x: size.left - 6, y: yOf(tick) + 3, 'text-anchor': 'end', class: 'axis-text' }, COMPACT.format(tick)));
  }

  const labelled = new Set([0, values.length - 1, ...(values.length >= 6 ? [Math.floor((values.length - 1) / 2)] : [])]);
  values.forEach((value, index) => {
    const bandX = size.left + band * index;
    const week = weekLabel(weeks[index].week_start);
    const isCurrent = index === values.length - 1;
    const hit = svg('rect', {
      x: bandX,
      y: size.top,
      width: band,
      height: plotHeight,
      class: 'col-hit',
      tabindex: 0,
      'aria-label': `${week} haftası: ${value}`,
    });
    withTooltip(hit, NUMBER.format(value), `${title} · ${week} haftası${isCurrent ? ' (sürüyor)' : ''}`);
    chart.append(hit);
    if (value > 0) {
      chart.append(svg('path', { class: 'col', d: columnPath(bandX + (band - barWidth) / 2, yOf(value), barWidth, yOf(0) - yOf(value)) }));
    }
    if (labelled.has(index)) {
      chart.append(
        svg('text', { x: bandX + band / 2, y: size.height - 6, 'text-anchor': 'middle', class: 'axis-text' }, isCurrent ? 'Bu hafta' : week),
      );
    }
  });

  return el(
    'figure',
    { class: 'mini' },
    el(
      'figcaption',
      { class: 'mini-head' },
      el('span', { class: 'mini-title', text: title }),
      el('span', { class: 'mini-value' }, NUMBER.format(current), el('small', { text: 'bu hafta' })),
    ),
    chart,
  );
}

function table(columns, rows, empty) {
  if (rows.length === 0) return el('p', { class: 'empty', text: empty });
  return el(
    'table',
    {},
    el('thead', {}, el('tr', {}, ...columns.map((column) => el('th', { class: column.num ? 'num' : null, text: column.title })))),
    el(
      'tbody',
      {},
      ...rows.map((row) =>
        el(
          'tr',
          {},
          ...columns.map((column) => {
            const value = column.value(row);
            const cell = el('td', { class: column.num ? 'num' : column.muted ? 'muted' : null });
            if (value instanceof Node) cell.append(value);
            else cell.textContent = String(value ?? '—');
            return cell;
          }),
        ),
      ),
    ),
  );
}

function renderWeekly(weeks) {
  byId('weekly').replaceChildren(...WEEKLY_METRICS.map((metric) => miniChart(weeks, metric)));
  byId('weekly-table').replaceChildren(
    table(
      [
        { title: 'Hafta', value: (week) => weekLabel(week.week_start) },
        ...WEEKLY_METRICS.map((metric) => ({ title: metric.title, num: true, value: (week) => NUMBER.format(Number(week[metric.key])) })),
      ],
      weeks.toReversed(),
      'Bu dönemde veri yok.',
    ),
  );
}

// ---------------------------------------------------------------- kulüpler ve oturumlar

const CLUB_STATUS = {
  active: { label: 'Aktif', tone: 'info' },
  forming: { label: 'Kuruluyor', tone: '' },
  archived: { label: 'Kapandı', tone: '' },
};

const chip = (label, tone = '') => el('span', { class: `chip ${tone}`.trim(), text: label });

function membersMeter(club) {
  return el(
    'span',
    { class: 'meter', title: `${club.members} üye, ${club.real_members} gerçek` },
    el(
      'span',
      { class: 'meter-track', 'aria-hidden': 'true' },
      el('span', { class: 'meter-fill', style: { width: `${percent(club.members, MAX_CLUB_MEMBERS)}%` } }),
    ),
    `${club.members}/${MAX_CLUB_MEMBERS} · ${club.real_members} gerçek`,
  );
}

function sessionPhase(session) {
  if (session.status === 'cancelled') return chip('İptal');
  const start = new Date(session.starts_at).getTime();
  const end = start + session.duration_minutes * 60_000;
  const now = Date.now();
  if (now < start) return chip('Planlandı');
  if (now < end) return chip('Sürüyor', 'info');
  return session.attendees >= 2 ? chip('✓ Gerçekleşti', 'good') : chip('! Gerçekleşmedi', 'warning');
}

function renderClubs(clubs) {
  byId('clubs').replaceChildren(
    table(
      [
        { title: 'Kulüp', value: (club) => club.name },
        { title: 'Durum', value: (club) => chip(CLUB_STATUS[club.status]?.label ?? club.status, CLUB_STATUS[club.status]?.tone) },
        { title: 'Üye', value: membersMeter },
        { title: 'Planlanan', num: true, value: (club) => NUMBER.format(club.sessions_planned) },
        { title: 'Yapılan', num: true, value: (club) => NUMBER.format(club.sessions_held) },
        { title: 'Odaya giren', num: true, value: (club) => NUMBER.format(club.attendees) },
        { title: 'Mesaj', num: true, value: (club) => NUMBER.format(club.messages) },
        { title: 'Son hareket', muted: true, value: (club) => relative(club.last_activity) },
      ],
      clubs,
      'Henüz gerçek üyesi olan bir kulüp yok.',
    ),
  );
}

function renderSessions(sessions) {
  byId('sessions').replaceChildren(
    table(
      [
        { title: 'Başlangıç', muted: true, value: (session) => dateTime(session.starts_at) },
        { title: 'Kulüp', value: (session) => session.club },
        { title: 'Film', value: (session) => session.film ?? '—' },
        { title: 'Durum', value: sessionPhase },
        { title: 'Odaya giren', num: true, value: (session) => NUMBER.format(session.attendees) },
      ],
      sessions,
      'Henüz oturum planlanmadı.',
    ),
  );
}

// ---------------------------------------------------------------- geri bildirimler

const FEEDBACK_CATEGORY = {
  bug: { label: 'Hata', tone: 'warning' },
  idea: { label: 'Öneri', tone: 'info' },
  other: { label: 'Diğer', tone: '' },
};
const PLATFORM_LABEL = { android: 'Android', ios: 'iOS', web: 'Web' };

// Bulut henüz güncellenmediyse (eski metrics_dashboard) alanlar gelmez: bölüm boş kalır
function renderFeedback(feedback = [], counts = null) {
  byId('feedback-summary').textContent = counts
    ? `${NUMBER.format(counts.bug)} hata · ${NUMBER.format(counts.idea)} öneri · ${NUMBER.format(counts.other)} diğer · bu hafta ${NUMBER.format(counts.this_week)} yeni`
    : 'Uygulamadan gönderilen son 50 mesaj, kimliksiz';
  if (feedback.length === 0) {
    byId('feedback').replaceChildren(el('li', { class: 'empty', text: 'Henüz geri bildirim gelmedi.' }));
    return;
  }
  byId('feedback').replaceChildren(
    ...feedback.map((item) => {
      const category = FEEDBACK_CATEGORY[item.category] ?? { label: item.category, tone: '' };
      const meta = [item.app_version, PLATFORM_LABEL[item.platform], relative(item.created_at)].filter(Boolean).join(' · ');
      return el(
        'li',
        { class: 'feedback-item' },
        el('div', { class: 'feedback-head' }, chip(category.label, category.tone), el('span', { class: 'feedback-meta', text: meta })),
        el('p', { class: 'feedback-body', text: item.body }),
      );
    }),
  );
}

// ---------------------------------------------------------------- yükleme

function showNotice(error) {
  const notice = byId('notice');
  const hint =
    state.source === 'local'
      ? 'Yerel veritabanına ulaşılamadı. Docker Desktop açık ve `npx supabase start` çalışıyor mu?'
      : 'Bulut verisi alınamadı. İnternet bağlantını ve `npx supabase login` ile girişini kontrol et.';
  notice.replaceChildren(el('div', {}, el('strong', { text: hint }), el('pre', { text: error.message })));
  notice.hidden = false;
}

function render(data) {
  renderKpis(data);
  renderFunnel(data.funnel);
  renderInsights(data);
  renderWeekly(data.weeks);
  renderFeedback(data.feedback, data.feedback_counts);
  renderClubs(data.clubs);
  renderSessions(data.sessions);
  const at = new Date(data.generated_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  byId('updated').textContent = `Güncellendi ${at} · ${data.source === 'local' ? 'yerel' : 'bulut'}`;
}

async function load() {
  if (state.loading) return;
  state.loading = true;
  document.body.classList.add('loading');
  if (state.data) content.classList.add('refetching');
  else byId('kpis').replaceChildren(el('p', { class: 'boot', text: 'Veriler yükleniyor…' }));
  content.setAttribute('aria-busy', 'true');
  try {
    const response = await fetch(`/api/dashboard?source=${state.source}&weeks=${state.weeks}`);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
    state.data = body;
    byId('notice').hidden = true;
    render(body);
  } catch (error) {
    showNotice(error instanceof Error ? error : new Error(String(error)));
    if (!state.data) byId('kpis').replaceChildren();
  } finally {
    state.loading = false;
    document.body.classList.remove('loading');
    content.classList.remove('refetching');
    content.setAttribute('aria-busy', 'false');
  }
}

// ---------------------------------------------------------------- olaylar

for (const group of document.querySelectorAll('.segmented')) {
  const filter = group.dataset.filter;
  const sync = () => {
    for (const button of group.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.value === String(state[filter])));
    }
  };
  sync();
  group.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    state[filter] = filter === 'weeks' ? Number(button.dataset.value) : button.dataset.value;
    sync();
    save();
    void load();
  });
}

byId('refresh').addEventListener('click', () => void load());

byId('weekly-toggle').addEventListener('click', (event) => {
  const showTable = event.currentTarget.getAttribute('aria-pressed') !== 'true';
  event.currentTarget.setAttribute('aria-pressed', String(showTable));
  event.currentTarget.textContent = showTable ? 'Grafik' : 'Tablo';
  byId('weekly').hidden = showTable;
  byId('weekly-table').hidden = !showTable;
});

// Pencere açık olduğu sürece sunucuya haber ver (kapanınca sunucu da kapanır)
const heartbeat = () => fetch('/api/heartbeat', { method: 'POST', keepalive: true }).catch(() => undefined);
void heartbeat();
setInterval(heartbeat, 15_000);

setInterval(() => {
  if (document.visibilityState === 'visible') void load();
}, AUTO_REFRESH_MS);

void load();
