/* global document, window */
import { CLIENTS, PEOPLE, REQUESTS, WAYS, total } from './rules.js'

const app = document.getElementById('app')
let state = { client: 'money', picks: {}, last: null }

const KINDS = { tech: '機能', look: '見た目', text: '読み物' }
const PHASES = ['企画：要望を選ぶ', '設計：順番を決める', '開発：作り方を決める', 'テスト：直すか出すか', '公開：お客さんの反応']
const line = (d) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
const ART = {
  booking: '<rect x="4" y="6" width="24" height="22" rx="3"/><path d="M4 13h24M11 3v6M21 3v6M11 21l4 3 7-7"/>',
  seats: '<path d="M8 4v14h14M10 18v9M22 18v9M8 12h9"/>',
  review: '<path d="M4 6h24v16H15l-6 6v-6H4zM11 14h.1M16 14h.1M21 14h.1"/>',
  lang: '<circle cx="16" cy="16" r="12"/><path d="M4 16h24M16 4c7 7 7 17 0 24M16 4c-7 7-7 17 0 24"/>',
  mobile: '<rect x="9" y="3" width="14" height="26" rx="3"/><path d="M15 25h2"/>',
  photo: '<path d="M3 20h26c-1 5-5 8-13 8S4 25 3 20zM10 14c-3-3 2-4 0-8M17 14c-3-3 2-4 0-8M24 14c-3-3 2-4 0-8"/>',
  movie: '<rect x="3" y="6" width="26" height="20" rx="3"/><path d="M13 12l7 4-7 4z"/>',
  logo: '<path d="M16 3l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z"/>',
  menu: '<path d="M16 8C12 5 7 5 3 6v19c4-1 9-1 13 2 4-3 9-3 13-2V6c-4-1-9-1-13 2zM16 8v19"/>',
  story: '<path d="M9 18c-6 0-6-8 0-8 1-7 13-7 14 0 6 0 6 8 0 8v9H9zM9 23h14"/>',
  faq: '<circle cx="16" cy="16" r="12"/><path d="M12 13c0-6 9-5 8 0-1 3-4 3-4 6M16 23h.1"/>',
  news: '<path d="M5 27C4 12 12 5 27 5c0 15-7 23-22 22zM5 27l13-13"/>',
}
const LAYOUT = [['logo', ''], ['mobile', ''], ['lang', ''], ['news', ''], ['photo', 'wide tall'], ['booking', 'wide'], ['seats', ''], ['review', ''], ['movie', 'wide tall'], ['menu', 'wide'], ['story', ''], ['faq', '']]

const btn = (act, data, inner, pressed) => `<button type="button" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${v}"`).join(' ')} aria-pressed="${pressed}">${inner}</button>`

function gauge(name, used, limit, unit) {
  const over = used > limit
  return `<div class="gauge ${over ? 'over' : ''}"><p><span>${name}</span><span><b>${used}</b> / ${limit}${unit}${over ? ' 超過' : ''}</span></p><div class="track"><i style="width:${limit ? Math.min(100, used / limit * 100) : over ? 100 : 0}%"></i></div></div>`
}

function requestCard(r) {
  const way = state.picks[r.id]
  return `<li class="req ${way ? 'on' : ''}" style="--kind:var(--${r.kind})">
    ${btn('pick', { id: r.id }, `<span class="check">${way ? '✓' : ''}</span><span class="nm">${r.name}${r.must ? '<span class="must">必須</span>' : ''}</span><span class="nums"><span>満足${r.value}</span><span>予算${r.cost}</span><span>${r.days}日</span></span>`, Boolean(way))}
    ${way ? `<div class="ways"><p class="small">どれをあきらめて作る？</p><div>${Object.entries(WAYS).map(([id, w]) => btn('way', { id: r.id, way: id }, `${w.label}<span>${w.effect}</span>`, way === id)).join('')}</div></div>` : ''}
  </li>`
}

function verdict(client, t) {
  const issues = [
    t.missing.length && `必須の「${t.missing.map((r) => r.name).join('」「')}」がまだです。`,
    t.budgetLeft < 0 && `予算が${-t.budgetLeft}足りません。`,
    t.daysLeft < 0 && `納期に${-t.daysLeft}日間に合いません。`,
    t.rough > client.rough && (client.rough ? `粗い部分が${t.rough - client.rough}つ多すぎます。` : 'このお客さんは、粗い部分を1つも許しません。'),
  ].filter(Boolean)
  if (t.team) {
    const n = t.people.filter(Boolean).length
    return `<div class="verdict ok" aria-live="polite"><h2>チームの目標を達成</h2><p>${n === 0 ? 'でも、個人の目標は誰もかなっていません。' : `個人の目標がかなったのは${n}人です。`}ほかの選び方なら、誰がかないますか？</p></div>`
  }
  return `<div class="verdict" aria-live="polite"><h2>${Object.keys(state.picks).length ? issues.length ? 'このままでは出せません' : `満足があと${client.goal - t.value}ほしいです` : 'まず、作る要望を選んでください'}</h2>${Object.keys(state.picks).length && issues.length ? `<p>${issues.join('')}</p>` : ''}</div>`
}

function render() {
  const active = document.activeElement?.dataset
  const focus = active?.act ? Object.entries(active).map(([k, v]) => `[data-${k}="${v}"]`).join('') : null
  const client = CLIENTS.find((c) => c.id === state.client)
  const t = total(client, state.picks)
  app.innerHTML = `<main class="wrap">
    <header><h1>全部は作れない。何を捨てて公開する？</h1><p class="lead">要望を選ぶと、お客さんのサイトが出来上がっていきます。予算と納期の中で、目標の満足まで届かせてください。</p>
      <ul class="flow" aria-label="プロジェクトの工程">${PHASES.map((p, i) => `<li class="${i === 0 || i === 2 ? 'now' : ''}">${p}</li>`).join('')}</ul>
      <p class="small">この盤面で試せるのは、黒い2つの工程だけです。</p></header>
    <div class="clients">${CLIENTS.map((c) => btn('client', { id: c.id }, `${c.name}<span>「${c.quote}」</span>`, c.id === client.id)).join('')}</div>
    <section class="gauges" aria-label="いまの状態">${gauge('予算', t.cost, client.budget, '')}${gauge('納期', t.days, client.days, '日')}${gauge('粗い部分', t.rough, client.rough, 'まで')}
      <div class="gauge"><p><span>満足</span><span><b>${t.value}</b> / 目標${client.goal}</span></p><div class="track"><i style="width:${Math.min(100, t.value / client.goal * 100)}%"></i></div></div></section>
    <div class="table">
      <section class="list">${Object.entries(KINDS).map(([kind, label]) => `<div><h2>${label}の要望</h2><ul>${REQUESTS.filter((r) => r.kind === kind).map(requestCard).join('')}</ul></div>`).join('')}</section>
      <div class="side">
        <section class="browser" aria-label="出来上がるサイト"><div class="chrome"><i></i><i></i><i></i>${client.name}のサイト</div><div class="site">${LAYOUT.map(([id, size]) => {
          const r = REQUESTS.find((x) => x.id === id)
          const way = state.picks[id]
          return `<div class="part ${size} ${way ? '' : 'empty'} ${way === 'rough' ? 'rough' : ''} ${way && state.last === id ? 'new' : ''}" style="--kind:var(--${r.kind})">${line(ART[id])}${r.name}</div>`
        }).join('')}</div></section>
        ${verdict(client, t)}
        <section><h2>4人それぞれの目標</h2><p class="small">チームが目標を達成したときだけ、かないます。</p><ul class="people">${PEOPLE.map((p, i) => `<li class="${t.people[i] ? 'done' : ''}"><b>${p.role} ${p.name}</b>${p.goal}<br><span class="st">${t.people[i] ? '✓ かなった' : p.done(t) && Object.keys(state.picks).length ? 'チームの達成待ち' : 'まだ'}</span></li>`).join('')}</ul></section>
      </div>
    </div>
  </main>`
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true })
}

app.addEventListener('click', (event) => {
  const d = event.target.closest('[data-act]')?.dataset
  if (!d) return
  state.last = null
  if (d.act === 'client') state.client = d.id
  if (d.act === 'way') state.picks[d.id] = d.way
  if (d.act === 'pick') {
    if (state.picks[d.id]) delete state.picks[d.id]
    else { state.picks[d.id] = 'slow'; state.last = d.id }
  }
  render()
})

const boot = (data) => { if (data?.picks) state = data; render() }
window.claude?.hot?.snapshot?.(() => state)
if (window.claude?.hot?.ready) window.claude.hot.ready(boot)
else boot(window.claude?.hot?.data ?? {})
