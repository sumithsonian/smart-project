/* global document, window, localStorage */
import { CASES, HAPPY_MAX, CONFIG, KINDS, ROLES, WISHES, applyAction, boards, cardOf, createGame, current, holes, launchWeek, links, passed, rating, result, starts, upcoming } from './engine.js'

const app = document.getElementById('app')
let game = null
/** pick: 選んでいる要望 / start: 置いてみている週 / back: 約束の前の状態 */
let ui = { at: 0, pick: null, start: 0, back: [], note: '' }
let cleared = []
try { cleared = JSON.parse(localStorage.getItem('barrel-cleared') ?? '[]') } catch { /* 保存できない環境では、記録なしで遊ぶ */ }

const KIND_COLOR = { book: '#9fcbff', food: '#ffb3a0', tale: '#d3bcf7' }
const color = (id) => KIND_COLOR[cardOf(id).kind]
/** 板ごとの、いまの様子と、目標に届く形。 */
const BOARDS = [
  { id: 'quality', name: '品質', now: (g) => `同じ色のとなり合い ${links(g).length}組`, need: `${CONFIG.goal - CONFIG.quality}組ほしい` },
  { id: 'money', name: 'お金', now: (g) => `手の空き ${holes(g).length}つ`, need: `${CONFIG.money - CONFIG.goal}つまで` },
  { id: 'time', name: '納期', now: (g) => `公開 ${Math.max(1, launchWeek(g))}週目`, need: `${CONFIG.deadline - CONFIG.goal}週目まで` },
]
const TALL = 8
const ART = {
  booking: '<rect x="4" y="6" width="24" height="22" rx="3"/><path d="M4 13h24M11 3v6M21 3v6M11 21l4 3 7-7"/>',
  photo: '<path d="M3 20h26c-1 5-5 8-13 8S4 25 3 20zM10 14c-3-3 2-4 0-8M17 14c-3-3 2-4 0-8M24 14c-3-3 2-4 0-8"/>',
  story: '<path d="M9 18c-6 0-6-8 0-8 1-7 13-7 14 0 6 0 6 8 0 8v9H9zM9 23h14"/>',
  seats: '<path d="M8 4v14h14M10 18v9M22 18v9M8 12h9"/>',
  menu: '<path d="M16 8C12 5 7 5 3 6v19c4-1 9-1 13 2 4-3 9-3 13-2V6c-4-1-9-1-13 2zM16 8v19"/>',
  logo: '<path d="M16 3l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z"/>',
  movie: '<rect x="3" y="7" width="18" height="18" rx="3"/><path d="M21 14l8-5v14l-8-5"/>',
  takeout: '<path d="M6 11h20l-2 17H8zM11 11c0-9 10-9 10 0"/>',
  tv: '<rect x="3" y="10" width="26" height="17" rx="3"/><path d="M10 3l6 7 6-7"/>',
  season: '<circle cx="16" cy="16" r="3"/><path d="M16 13c-5-9 5-9 0 0M19 15c9-5 9 5 0 1M18 19c5 9-6 9-3 0M13 17c-9 4-9-7 0-2"/>',
  line: '<path d="M16 5c18 0 15 18 0 23v-5C-1 23 1 5 16 5zM11 14h.1M16 14h.1M21 14h.1"/>',
  party: '<path d="M7 4h7v7c0 6-7 6-7 0zM18 8h7v7c0 6-7 6-7 0zM10 16v9M7 25h7M21 20v8M18 28h7"/>',
  allphoto: '<path d="M4 10h6l2-4h8l2 4h6v17H4z"/><circle cx="16" cy="18" r="5"/>',
  voice: '<rect x="12" y="3" width="8" height="16" rx="4"/><path d="M6 15c0 13 20 13 20 0M16 25v4"/>',
  days: '<rect x="4" y="6" width="24" height="22" rx="3"/><path d="M4 13h24M11 3v6M21 3v6M10 18h.1M16 18h.1M22 18h.1M10 23h.1M16 23h.1"/>',
  drink: '<path d="M8 4h16c0 9-3 13-8 13S8 13 8 4zM16 17v10M10 28h12"/>',
  room: '<path d="M4 14L16 4l12 10v14H4zM12 28v-9h8v9"/>',
  chat: '<path d="M4 6h24v16H15l-6 6v-6H4zM11 14h.1M16 14h.1M21 14h.1"/>',
  farm: '<path d="M16 12L10 28 7 14zM16 12l9-1-15 17M14 9c-3-7 4-7 3 0M19 9c1-7 8-4 2 1"/>',
  review: '<path d="M4 5h24v17H15l-6 6v-6H4zM16 18c-8-6-4-11 0-6 4-5 8 0 0 6z"/>',
  order: '<path d="M4 27h7V15H4zM12 27h8V5h-8zM21 27h7V19h-7z"/>',
}
const icon = (id) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[id]}</svg>`
const HAIR = {
  design: ['#e8609a', '<path d="M10 46C4 8 60 8 54 46L48 46 47 24C36 26 26 22 18 20L16 46z"/>'],
  code: ['#2f9e6e', '<path d="M12 26 14 12 22 16 28 7 35 14 44 8 45 16 53 15 52 27C40 20 24 20 12 26z"/>'],
  write: ['#9a63d1', '<circle cx="32" cy="9" r="8"/><path d="M11 30C9 8 55 8 53 30 46 20 38 18 32 14 26 18 18 20 11 30z"/>'],
  client: ['#fff', '<path d="M14 22C2 20 8 4 20 8 24-1 40-1 44 8 56 4 62 20 50 22z"/>'],
}
function face(id, mood = 'flat') {
  const [color, hair] = HAIR[id]
  const mouth = { flat: 'M26 45h12', happy: 'M23 42q9 10 18 0', sad: 'M24 48q8-8 16 0' }[mood]
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="33" r="21" fill="#ffe3c7" stroke="#20242e" stroke-width="2.5"/><g fill="${color}" stroke="#20242e" stroke-width="2.5" stroke-linejoin="round">${hair}</g><circle cx="24" cy="33" r="2.5"/><circle cx="40" cy="33" r="2.5"/><path d="${mouth}" fill="none" stroke="#20242e" stroke-width="2.5" stroke-linecap="round"/></svg>`
}
const button = (act, label, { data = {}, cls = '', disabled = false } = {}) => `<button type="button" class="${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${v}"`).join(' ')} ${disabled ? 'disabled' : ''}>${label}</button>`

const wishOf = (role) => WISHES[role][game.wishes[role]]
/** いま置いてみている形。置けないときは null。 */
const preview = () => {
  if (!ui.pick) return null
  const next = applyAction(game, { type: 'PLACE', id: ui.pick, start: ui.start })
  return next.error ? null : next
}

/** 桶。水は、一番低い板の高さまでしかたまらない。 */
function barrel(next) {
  const now = boards(game)
  const then = next ? boards(next) : now
  const level = Math.min(...Object.values(then))
  const planks = BOARDS.map(({ id, name }) => {
    const size = Math.max(now[id], then[id])
    const parts = Array.from({ length: Math.min(TALL, size) }, (_, i) => `<i class="${i >= then[id] ? 'lost' : i >= now[id] ? 'gain' : ''}"></i>`).join('')
    return `<div class="plank ${then[id] === level && level < CONFIG.goal ? 'low' : ''}"><div class="wood">${parts}</div><b>${name} <span>${then[id]}</span></b></div>`
  }).join('')
  const lows = BOARDS.filter(({ id }) => then[id] === level)
  const done = level >= CONFIG.goal
  return `<section class="tub"><div class="barrel" role="img" aria-label="${BOARDS.map(({ id, name }) => `${name}${then[id]}`).join('、')}。水は${level}まで。目標は${CONFIG.goal}">
    <div class="water" style="height:calc(${level} * var(--u))"></div>${planks}<div class="goal" style="bottom:calc(${CONFIG.goal} * var(--u) + var(--foot))"><span>目標</span></div></div>
    <div class="tell"><p class="big">${done ? '目標まで、水がたまった！' : `水は、一番低い${lows.map((b) => `「${b.name}」`).join('')}まで`}</p>
    <ul>${BOARDS.map((b) => `<li class="${then[b.id] < CONFIG.goal ? 'low' : 'fine'}"><b>${b.name}</b><span>${b.now(next ?? game)}</span> <small>${b.need}</small></li>`).join('')}</ul></div></section>`
}

/** 要望の形を、小さな予定表で見せる。 */
function shape(id) {
  const cells = cardOf(id).shape.flatMap((part, row) => (part ? Array.from({ length: part[1] }, (_, i) => `<i style="grid-area:${row + 1}/${part[0] + i + 1}"></i>`) : []))
  return `<span class="shape" role="img" aria-label="${KINDS[cardOf(id).kind]}の仕事、${cardOf(id).shape.map((p, i) => (p ? `${ROLES[i].role}${p[1]}週` : '')).filter(Boolean).join('、')}">${cells.join('')}</span>`
}
function offers() {
  const promise = game.step === 'promise'
  const cards = current(game).map((id) => `<button type="button" class="card" style="--c:${color(id)}" data-act="pick" data-id="${id}" aria-pressed="${ui.pick === id}" ${starts(game, id).length ? '' : 'disabled'}>${shape(id)}<b>${cardOf(id).name}</b></button>`).join('')
  const next = upcoming(game)
  const quote = ui.pick ? cardOf(ui.pick).quote : promise ? `この中から${CONFIG.promise}つ、作ってくれる？` : 'もう1つ、いいですか？'
  return `<section class="client">${face('client', 'happy')}<p>「${quote}」</p></section>
    <section class="offers" style="--n:${promise ? CONFIG.offers : CONFIG.perRound}" aria-label="いまの要望">${cards}</section>
    ${next.length ? `<section class="next" aria-label="次の週に来る要望"><h2>${game.week + 1}週目に<br>来る要望</h2>${next.map((id) => `<div style="--c:${color(id)}">${shape(id)}<span>${cardOf(id).name}</span></div>`).join('')}</section>` : `<p class="next last">新しい要望は、これが最後。</p>`}`
}

function schedule(next) {
  const view = next ?? game
  const last = launchWeek(view)
  const out = []
  for (let week = 0; week < CONFIG.weeks; week++) {
    const now = game.step === 'week' && week === game.week - 1
    const text = last === week + 1 ? '公開' : `${week + 1}`
    out.push(`<div class="wk ${now ? 'now' : ''} ${last === week + 1 ? 'launch' : ''}" style="grid-area:1/${week + 2}">${text}</div>`)
  }
  const empty = new Set(holes(view))
  ROLES.forEach(({ id, short, role }, row) => {
    out.push(`<div class="who" style="grid-area:${row + 2}/1">${face(id)}<b><span class="short">${short}</span><span class="long">${role}</span></b></div>`)
    for (let week = 0; week < CONFIG.weeks; week++) {
      const cell = row * CONFIG.weeks + week
      const gone = week < passed(game)
      const id = view.cells[cell]
      const at = `grid-area:${row + 2}/${week + 2}`
      if (!id) {
        out.push(`<button type="button" tabindex="-1" class="slot ${gone ? 'gone' : ''} ${empty.has(cell) ? 'idle' : ''}" style="${at}" data-act="at" data-week="${week}" aria-label="${role}、${week + 1}週${empty.has(cell) ? gone ? '、手が空いたまま過ぎた' : '、手が空いている' : ''}">${empty.has(cell) ? gone ? 'むだ' : '空き' : ''}</button>`)
        continue
      }
      if (week && view.cells[cell - 1] === id) continue
      let size = 1
      while (week + size < CONFIG.weeks && view.cells[cell + size] === id) size++
      const ghost = !game.cells[cell]
      out.push(`<button type="button" tabindex="-1" class="block ${ghost ? 'ghost' : ''} ${gone ? 'gone' : ''} ${size > 1 ? 'wide' : ''}" style="${at}/auto/span ${size};--c:${color(id)}" data-act="at" data-week="${week}" aria-label="${role}、${week + 1}週から${size}週、${cardOf(id).name}">${icon(id)}<span>${cardOf(id).name}</span></button>`)
    }
  })
  for (const [a, b] of links(view)) {
    const side = b === a + 1
    out.push(`<i class="link ${side ? 'side' : 'down'} ${game.cells[a] && game.cells[b] ? '' : 'new'}" style="grid-area:${Math.floor(a / CONFIG.weeks) + 2}/${a % CONFIG.weeks + 2}" aria-hidden="true">＋</i>`)
  }
  if (ui.pick && !next) for (const [row, part] of cardOf(ui.pick).shape.entries()) {
    if (!part) continue
    for (let i = 0; i < part[1]; i++) {
      const week = ui.start + part[0] + i
      if (week < CONFIG.weeks) out.push(`<i class="clash" style="grid-area:${row + 2}/${week + 2}" aria-hidden="true"></i>`)
    }
  }
  return `<section class="plan" aria-label="3人の予定表"><div class="grid">${out.join('')}</div></section>`
}

function wishes() {
  const end = result(game)
  return `<section class="wishes"><h2>3人の目標${end ? '' : '<span>（できれば、かなえたい）</span>'}</h2><ul>${ROLES.map(({ id, role }) => {
    const ok = wishOf(id).done(game)
    return `<li>${face(id, end ? ok ? 'happy' : 'sad' : 'flat')}<p><b>${role}</b>${wishOf(id).text}${end ? `<br><strong class="${ok ? 'yes' : 'no'}">${ok ? 'かなった' : 'かなわなかった'}</strong>` : ''}</p></li>`
  }).join('')}</ul></section>`
}

/** 置いてみたとき、桶がどう変わるか。 */
function effect(next) {
  const a = boards(game)
  const b = boards(next)
  const parts = BOARDS.filter(({ id }) => a[id] !== b[id]).map(({ id, name }) => `${name}が${Math.abs(b[id] - a[id])}${b[id] > a[id] ? 'のびる' : 'ちぢむ'}`)
  return parts.length ? `${parts.join('、')}。` : '桶の板は変わらない。'
}
function bar(next) {
  const promise = game.step === 'promise'
  const left = CONFIG.promise - game.placed.length
  let big, sub, btns
  if (ui.pick) {
    big = next ? `「${cardOf(ui.pick).name}」を、${ui.start + 1}週目から？` : 'ここには入らない'
    sub = next ? effect(next) : '赤い所が、ほかの仕事か、過ぎた週に重なっている。'
    const move = (by, label, name) => `<button type="button" class="step" data-act="slide" data-by="${by}" aria-label="${name}" ${ui.start + by < passed(game) || ui.start + by >= CONFIG.weeks ? 'disabled' : ''}>${label}</button>`
    btns = move(-1, '◀', '1週早く') + move(1, '▶', '1週おそく') + button('place', promise ? left === 1 ? '約束して始める' : '約束する' : '受ける', { cls: 'main', disabled: !next })
  } else if (promise) {
    big = `あと${left}つ、約束するものを選ぼう`
    sub = ui.note || '上の要望を押すと、予定表に置いてみられます。'
    btns = ui.back.length ? button('back', '1つ戻す') : ''
  } else {
    big = `${game.week}週目。1つ受ける？ 全部断る？`
    sub = ui.note || '受けられるのは1つ。残りは、もう来ない。'
    btns = button('decline', '全部断る')
  }
  return `<div class="bar"><div><div aria-live="polite"><p class="big">${big}</p><p class="small">${sub}</p></div><div class="btns">${btns}</div></div></div>`
}

function endCard() {
  const r = result(game)
  const b = boards(game)
  const good = r.rating >= CONFIG.goal
  const happy = Object.values(r.wishes).filter(Boolean).length
  const lows = BOARDS.filter(({ id }) => b[id] === r.rating)
  const why = {
    quality: `となり合った同じ色は、${links(game).length}組でした。`,
    money: `手が空いた週が、3人合わせて${holes(game).length}つありました。`,
    time: `公開は${launchWeek(game)}週目でした。`,
  }
  const spare = BOARDS.filter(({ id }) => b[id] >= r.rating + 2)
  const last = ui.at === CASES.length - 1
  return `<section class="box end"><h1>${good ? happy === HAPPY_MAX[ui.at] ? 'お客さんも、チームも笑顔！' : 'お客さんは大満足！' : `水が、あと${CONFIG.goal - r.rating}段たりなかった`}</h1>
    <ul class="look">${good ? `<li>3人の目標は、${happy}人がかないました。${happy < HAPPY_MAX[ui.at] ? `この案件では、${HAPPY_MAX[ui.at]}人までかなえられます。` : 'これがこの案件の最高です！'}</li>` : lows.map(({ id, name }) => `<li><b>${name}が低かった。</b>${why[id]}</li>`).join('')}${!good && spare.length ? `<li>${spare.map(({ name }) => `「${name}」`).join('')}は、余っていました。</li>` : ''}</ul>
    <div class="acts">${good && !last ? button('go', '次の案件へ', { cls: 'main', data: { at: ui.at + 1 } }) : ''}${button('go', '同じ案件を、別の計画で', { cls: good ? '' : 'main', data: { at: ui.at } })}${button('home', '案件を選ぶ')}</div></section>`
}

const startScreen = () => `<main class="start"><div class="hero">${face('client', 'happy')}<h1>いちばん低い板</h1></div>
  <p class="lead">お店のサイトを作る。お客さんの満足は、<b>桶の水</b>。<br>品質、お金、納期の3枚の板のうち、<b>一番低い所まで</b>しかたまらない。</p>
  <p class="lead">毎週ふえる要望を、3人の予定表にはめこもう。</p>
  ${button('go', `案件${ui.at + 1}をはじめる`, { cls: 'main go', data: { at: ui.at } })}
  <h2>案件を選ぶ</h2><div class="cases">${CASES.map((_, i) => button('go', `${i + 1}${cleared.includes(i) ? '<small>達成</small>' : ''}`, { data: { at: i }, cls: cleared.includes(i) ? 'ok' : '' })).join('')}</div></main>`

function gameScreen() {
  if (game.step === 'end') return `<main class="wrap done">${endCard()}${barrel(null)}${schedule(null)}${wishes()}</main>`
  const next = preview()
  return `<main class="wrap">${barrel(next)}<div class="ask">${offers()}</div>${schedule(next)}${wishes()}</main>${bar(next)}`
}
function render() {
  const d = document.activeElement?.dataset
  const focus = d?.act ? Object.entries(d).map(([k, v]) => `[data-${k}="${v}"]`).join('') : null
  app.innerHTML = game ? gameScreen() : startScreen()
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true })
}
function send(action) {
  const before = game
  const next = applyAction(game, action)
  if (next.error) { ui.note = next.error; return }
  game = next
  ui.pick = null
  ui.back = game.step === 'promise' ? [...ui.back, before] : []
  ui.note = game.step === before.step && game.step === 'promise' ? '' : game.step === 'week' && before.step === 'promise' ? 'ここから毎週、要望がふえる。もう戻せない。' : ''
  if (game.step === 'end') {
    if (rating(game) >= CONFIG.goal && !cleared.includes(ui.at)) {
      cleared.push(ui.at)
      try { localStorage.setItem('barrel-cleared', JSON.stringify(cleared)) } catch { /* 記録なしでも続けられる */ }
    }
    window.scrollTo(0, 0)
  }
}
const handlers = {
  go: (d) => { ui = { at: Number(d.at), pick: null, start: 0, back: [], note: '' }; game = createGame({ seed: CASES[ui.at] }); window.scrollTo(0, 0) },
  home: () => { game = null; ui.at = Math.max(0, CASES.findIndex((_, i) => !cleared.includes(i))); window.scrollTo(0, 0) },
  pick: (d) => {
    if (ui.pick === d.id) { ui.pick = null; return }
    ui.pick = d.id
    ui.start = starts(game, d.id)[0]
  },
  at: (d) => {
    if (!ui.pick) { ui.note = '先に、上の要望を1つ選んでください。'; return }
    ui.start = Number(d.week)
  },
  slide: (d) => { ui.start += Number(d.by) },
  place: () => send({ type: 'PLACE', id: ui.pick, start: ui.start }),
  decline: () => send({ type: 'DECLINE' }),
  back: () => { game = ui.back.at(-1); ui.back = ui.back.slice(0, -1) },
}
app.addEventListener('click', (event) => {
  const target = event.target.closest('[data-act]')
  if (!target || target.disabled) return
  handlers[target.dataset.act](target.dataset)
  render()
})
const boot = (data) => { if (data?.ui && 'at' in data.ui) ({ game, ui } = data); render() }
window.claude?.hot?.snapshot?.(() => ({ game, ui }))
if (window.claude?.hot?.ready) window.claude.hot.ready(boot)
else boot(window.claude?.hot?.data ?? {})
