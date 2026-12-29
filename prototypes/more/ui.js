/* global document, window, localStorage */
import { CASES, CONFIG, KINDS, ROLES, WISHES, applyAction, canShorten, cardOf, createGame, finished, forecast, joy, joyParts, overflow, planned, result, setCounts } from './engine.js'

const app = document.getElementById('app')
let game = null
let ui = { at: 0, selected: null, role: 0, weekStart: null, note: '' }
let cleared = []
try { cleared = JSON.parse(localStorage.getItem('more-cleared') ?? '[]') } catch { /* 保存できない環境では、記録なしで遊ぶ */ }

const KIND_COLOR = { book: '#9fcbff', food: '#ffb3a0', tale: '#d3bcf7', help: '#a8e0a0' }
const color = (id) => KIND_COLOR[cardOf(id).kind]
const ART = {
  booking: '<rect x="4" y="6" width="24" height="22" rx="3"/><path d="M4 13h24M11 3v6M21 3v6M11 21l4 3 7-7"/>',
  mobile: '<rect x="9" y="3" width="14" height="26" rx="3"/><path d="M15 25h2"/>',
  photo: '<path d="M3 20h26c-1 5-5 8-13 8S4 25 3 20zM10 14c-3-3 2-4 0-8M17 14c-3-3 2-4 0-8M24 14c-3-3 2-4 0-8"/>',
  story: '<path d="M9 18c-6 0-6-8 0-8 1-7 13-7 14 0 6 0 6 8 0 8v9H9zM9 23h14"/>',
  seats: '<path d="M8 4v14h14M10 18v9M22 18v9M8 12h9"/>',
  menu: '<path d="M16 8C12 5 7 5 3 6v19c4-1 9-1 13 2 4-3 9-3 13-2V6c-4-1-9-1-13 2zM16 8v19"/>',
  lang: '<circle cx="16" cy="16" r="12"/><path d="M4 16h24M16 4c7 7 7 17 0 24M16 4c-7 7-7 17 0 24"/>',
  logo: '<path d="M16 3l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z"/>',
  faq: '<circle cx="16" cy="16" r="12"/><path d="M12 13c0-6 9-5 8 0-1 3-4 3-4 6M16 23h.1"/>',
  movie: '<rect x="3" y="7" width="18" height="18" rx="3"/><path d="M21 14l8-5v14l-8-5"/>',
  takeout: '<path d="M6 11h20l-2 17H8zM11 11c0-9 10-9 10 0"/>',
  tv: '<rect x="3" y="10" width="26" height="17" rx="3"/><path d="M10 3l6 7 6-7"/>',
  season: '<circle cx="16" cy="16" r="3"/><path d="M16 13c-5-9 5-9 0 0M19 15c9-5 9 5 0 1M18 19c5 9-6 9-3 0M13 17c-9 4-9-7 0-2"/>',
  map: '<path d="M16 29C8 20 6 16 6 12a10 10 0 0120 0c0 4-2 8-10 17z"/><circle cx="16" cy="12" r="3"/>',
  line: '<path d="M16 5c18 0 15 18 0 23v-5C-1 23 1 5 16 5zM11 14h.1M16 14h.1M21 14h.1"/>',
  party: '<path d="M7 4h7v7c0 6-7 6-7 0zM18 8h7v7c0 6-7 6-7 0zM10 16v9M7 25h7M21 20v8M18 28h7"/>',
  allphoto: '<path d="M4 10h6l2-4h8l2 4h6v17H4z"/><circle cx="16" cy="18" r="5"/>',
  voice: '<rect x="12" y="3" width="8" height="16" rx="4"/><path d="M6 15c0 13 20 13 20 0M16 25v4"/>',
  days: '<rect x="4" y="6" width="24" height="22" rx="3"/><path d="M4 13h24M11 3v6M21 3v6M10 18h.1M16 18h.1M22 18h.1M10 23h.1M16 23h.1"/>',
  drink: '<path d="M8 4h16c0 9-3 13-8 13S8 13 8 4zM16 17v10M10 28h12"/>',
  room: '<path d="M4 14L16 4l12 10v14H4zM12 28v-9h8v9"/>',
  letter: '<path d="M16 28V14M16 18c-9 0-10-6-10-9 6 0 10 3 10 9zM16 15c0-6 4-9 10-9 0 5-2 9-10 9"/>',
  kids: '<circle cx="11" cy="8" r="4"/><path d="M11 12v9M6 16h10M11 21l-4 7M11 21l4 7"/><circle cx="23" cy="15" r="3"/><path d="M23 18v5M20 28l3-5 3 5"/>',
  chat: '<path d="M4 6h24v16H15l-6 6v-6H4zM11 14h.1M16 14h.1M21 14h.1"/>',
}
const icon = (id) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[id]}</svg>`
const HAIR = {
  design: ['#e8609a', '<path d="M10 46C4 8 60 8 54 46L48 46 47 24C36 26 26 22 18 20L16 46z"/>'],
  code: ['#2f9e6e', '<path d="M12 26 14 12 22 16 28 7 35 14 44 8 45 16 53 15 52 27C40 20 24 20 12 26z"/>'],
  write: ['#9a63d1', '<circle cx="32" cy="9" r="8"/><path d="M11 30C9 8 55 8 53 30 46 20 38 18 32 14 26 18 18 20 11 30z"/>'],
  direct: ['#3b7dd8', '<path d="M12 28C10 8 54 6 52 28 44 18 24 16 12 28z"/>'],
  client: ['#fff', '<path d="M14 22C2 20 8 4 20 8 24-1 40-1 44 8 56 4 62 20 50 22z"/>'],
}
function face(id, mood = 'flat') {
  const [color, hair] = HAIR[id]
  const mouth = { flat: 'M26 45h12', happy: 'M23 42q9 10 18 0', sad: 'M24 48q8-8 16 0' }[mood]
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="33" r="21" fill="#ffe3c7" stroke="#20242e" stroke-width="2.5"/><g fill="${color}" stroke="#20242e" stroke-width="2.5" stroke-linejoin="round">${hair}</g><circle cx="24" cy="33" r="2.5"/><circle cx="40" cy="33" r="2.5"/><path d="${mouth}" fill="none" stroke="#20242e" stroke-width="2.5" stroke-linecap="round"/></svg>`
}
const button = (act, label, { data = {}, cls = '', disabled = false } = {}) => `<button type="button" class="${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${v}"`).join(' ')} ${disabled ? 'disabled' : ''}>${label}</button>`
/** 必要な週数。どの担当の列かは、予定表の印と同じ文字で示す。 */
const need = (parts) => `<span class="need">${parts.map((n, i) => (n ? `<span aria-label="${ROLES[i].role}${n}週"><i>${ROLES[i].short}</i>${n}</span>` : '')).join('')}</span>`
const heart = (id) => `<span class="heart">♥${cardOf(id).joy}</span>`
const wishText = (role) => WISHES[role][game.wishes[role]].text
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0')
const lateText = (state) => overflow(state).map((n, i) => (n ? `${ROLES[i].role}が${n}週` : '')).filter(Boolean).join('、')
/** 操作したら喜びがどう変わるか。 */
function change(action) {
  const next = applyAction(game, action)
  return next.error ? null : joy(next) - joy(game)
}

function header() {
  const now = joy(game)
  const max = CONFIG.goal * 1.25
  return `<header class="head"><div class="joy"><p><span><span class="case">案件${ui.at + 1}：</span>お客さんの喜び</span><b class="${now >= CONFIG.goal && !lateText(game) ? 'yes' : ''}">♥${now} / 目標${CONFIG.goal}</b></p>
    <div class="meter"><i style="width:${Math.max(0, Math.min(100, now / max * 100))}%"></i><u style="left:${CONFIG.goal / max * 100}%"></u></div></div>
    <div class="coins" role="img" aria-label="外注のコイン、残り${game.coins}枚">外注${Array.from({ length: CONFIG.coins }, (_, i) => `<span class="coin ${i < game.coins ? '' : 'used'}"></span>`).join('')}</div></header>`
}

/** 種類ごとの進み。初めは、その下に選べる札も並ぶ。 */
function kinds() {
  const counts = setCounts([...finished(game), ...planned(game)])
  const define = game.step === 'define'
  return `<section class="kinds ${define ? 'define' : ''}" aria-label="種類のそろい方">${Object.entries(KINDS).map(([kind, name]) => {
    const n = counts[kind]
    const full = n >= CONFIG.setSize
    const picks = define ? game.first.filter((id) => cardOf(id).kind === kind).map((id) => {
      const on = Boolean(game.cards[id])
      return `<button type="button" class="pick" data-act="toggle" data-id="${id}" aria-pressed="${on}"><span class="top">${on ? '<b>✓</b>' : icon(id)}${heart(id)}</span><b>${cardOf(id).name}</b>${need(cardOf(id).parts)}</button>`
    }).join('') : ''
    return `<div class="kind" style="--c:${KIND_COLOR[kind]}"><p class="chip ${full ? 'full' : ''}"><b>${name}</b><span>${full ? `♥+${CONFIG.setJoy}` : `${n}/${CONFIG.setSize}`}</span></p>${picks}</div>`
  }).join('')}</section>`
}

function coming() {
  const items = forecast(game)
  if (!items.length || game.step === 'end') return ''
  return `<section class="coming"><h2>このあと来る要望</h2><ol>${items.map(({ week, id, kind }) => `<li style="--c:${KIND_COLOR[kind]}" class="${id ? '' : 'far'}"><span class="when">${week}週目${id ? ` ${heart(id)}` : ''}</span>${id ? `<b>${cardOf(id).name}</b><span class="line">${need(cardOf(id).parts)}</span>` : `<b>${KINDS[kind]}</b><span class="line" aria-label="中身はまだ分からない">？？</span>`}</li>`).join('')}</ol></section>`
}

/** 担当1人ぶんの予定を、続いた週ごとの札にまとめる。 */
function lane(role) {
  const cells = game.done[role].map((id, week) => ({ id, past: true, waste: Boolean(id && game.wasted[role][week]) }))
  for (const card of planned(game)) for (let i = 0; i < card.left[role]; i++) cells.push({ id: card.id, past: false, waste: false })
  const groups = []
  cells.forEach((cell, at) => {
    const last = groups.at(-1)
    if (last && cell.id && last.id === cell.id && last.past === cell.past && last.waste === cell.waste) last.size += 1
    else groups.push({ ...cell, at, size: 1 })
  })
  return { groups, length: cells.length }
}
function board() {
  const lanes = ROLES.map((_, role) => lane(role))
  const columns = Math.max(CONFIG.weeks, ...lanes.map((item) => item.length))
  const heads = Array.from({ length: columns }, (_, i) => `<div class="wk ${i >= CONFIG.weeks ? 'out' : game.step === 'week' && i + 1 === game.week ? 'now' : i + 1 < game.week ? 'past' : ''}">${i >= CONFIG.weeks ? '超過' : `${i + 1}週`}</div>`).join('')
  const rows = lanes.map((item, role) => {
    const { id, role: title, short } = ROLES[role]
    const slots = Array.from({ length: columns - item.length }, (_, i) => item.length + i).map((at) => `<div class="slot ${at >= CONFIG.weeks ? 'none' : ''}"></div>`).join('')
    const blocks = item.groups.map((g) => {
      if (!g.id) return '<div class="slot past" title="手が空いた週"></div>'
      const card = game.cards[g.id]
      const cls = ['block', g.size > 1 ? 'wide' : '', g.past ? 'past' : '', g.waste ? 'waste' : '', card.way === 'rough' ? 'rough' : '', ui.selected === g.id ? (ui.role === role ? 'sel' : 'mate') : '', g.at + g.size > CONFIG.weeks ? 'over' : ''].join(' ')
      return `<button type="button" class="${cls}" style="--c:${color(g.id)};grid-column:span ${g.size}" data-act="select" data-id="${g.id}" data-role="${role}" data-at="${g.at}" aria-label="${title}、${cardOf(g.id).name}、${g.size}週${g.waste ? '、捨てた作業' : g.past ? '、済み' : ''}">${icon(g.id)}<span>${cardOf(g.id).name}</span></button>`
    }).join('')
    return `<div class="lane ${item.length > CONFIG.weeks ? 'late' : ''}">${face(id)}<p><b><i>${short}</i>${title}</b><span>${game.step === 'define' ? '' : `「${wishText(id)}」`}</span></p></div>${blocks}${slots}`
  }).join('')
  return `<section class="plan" aria-label="3人の予定表"><div class="grid" style="--cols:${columns}"><div class="corner">3人の予定表</div>${heads}${rows}</div></section>`
}

function client() {
  const id = game.request
  if (!id) return `<section class="client">${face('client', 'happy')}<div class="say"><blockquote>「いよいよ公開だね。楽しみだなあ」</blockquote><p class="small">最後の週は、新しい要望はありません。</p></div></section>`
  const offer = `<div class="offer" style="--c:${color(id)}"><strong>${cardOf(id).name}</strong>${heart(id)}${need(cardOf(id).parts)}</div>`
  return `<section class="client">${face('client', game.answer === 'decline' ? 'sad' : 'happy')}<div class="say"><blockquote>「${cardOf(id).quote}」</blockquote>${offer}</div></section>`
}

function panel() {
  const card = game.cards[ui.selected]
  if (!card || game.step === 'end') return ''
  let acts = ''
  if (card.status === 'plan') {
    const { id } = card
    if (game.step === 'week') {
      if (!card.way) {
        const { role } = ui
        const { short } = ROLES[role]
        const way = (name, label, cost, no) => {
          const data = { id, way: name, role }
          const diff = change({ type: 'SHORTEN', ...data })
          return button('shorten', `${label}<small>${diff === null ? no : `${short}−1週、${cost(diff)}`}</small>`, { data, disabled: diff === null })
        }
        const gone = `${short}の仕事は済み`
        acts += way('coin', '外注する', () => 'コイン1枚', card.left[role] ? 'コインがない' : gone)
          + way('rough', '粗く作る', (diff) => `♥${signed(diff)}`, canShorten(card, 'coin', role) ? '1週の仕事は不可' : gone)
      }
      acts += button('drop', `外す<small>♥${signed(change({ type: 'DROP', id }) ?? 0)}</small>`, { data: { id } })
    } else acts += button('toggle', '約束から外す', { data: { id } })
    acts += button('first', '先にやる<small>順番を前へ</small>', { data: { id } })
  }
  const worked = card.worked.reduce((a, b) => a + b, 0)
  const notes = card.status === 'done' ? '完成しています。' : card.status === 'dropped' ? '外した要望です。' : [
    card.way === 'rough' && '粗く作る予定です。', card.way === 'coin' && '外注しています。',
    worked && `外すと、使った${worked}週がむだになります。`,
  ].filter(Boolean).join('')
  return `<div class="bar" style="background:${color(card.id)}"><div><div class="title"><p class="big">${cardOf(card.id).name} ${heart(card.id)}${card.status === 'plan' && game.step === 'week' ? `<span class="who">${ROLES[ui.role].role}の仕事</span>` : ''}</p>${button('select', '閉じる', { data: { id: card.id } })}</div>${notes ? `<p class="small">${notes}</p>` : ''}<div class="btns panel">${acts}</div></div></div>`
}
function bar() {
  const late = lateText(game)
  let big, sub, btns
  if (game.step === 'define') {
    const none = !planned(game).length
    big = none ? '上の札を押して、作るものを約束しよう' : late ? `${late}、はみ出した` : 'この約束で始める？'
    sub = none ? `同じ色が3つで♥+${CONFIG.setJoy}。3つ目はあとから来る。` : late ? '札をもう一度押すと、外せます。' : ui.note || '空いた週は、あとから来る要望に使えます。'
    btns = button('promise', 'これで約束する', { cls: 'main', disabled: Boolean(late) || none })
  } else if (game.request && !game.answer) {
    const next = applyAction(game, { type: 'ACCEPT' })
    const over = lateText(next)
    big = 'この要望、どうする？'
    sub = ui.note || (over ? `受けると、${over}はみ出します。受けてから組み直せます。` : 'いまの空きに入ります。')
    btns = button('decline', '断る<small>もう来ない</small>') + button('accept', `受ける<small>♥${signed(joy(next) - joy(game))}${over ? '、はみ出す' : ''}</small>`, { cls: 'main' })
  } else {
    big = late ? `${late}、はみ出した` : `${game.week}週目を進める？`
    sub = (late ? '' : ui.note) || (late ? '赤い担当の札を押して、短くするか外す。' : '進めると、もう戻せません。')
    const changed = ui.weekStart && JSON.stringify(ui.weekStart) !== JSON.stringify(game)
    btns = (changed ? button('undo', '今週をやり直す') : '') + button('next', game.week === CONFIG.weeks ? '仕上げて公開する' : '1週進める', { cls: 'main', disabled: Boolean(late) })
  }
  return `<div class="bar"><div><div aria-live="polite"><p class="big ${late ? 'warn' : ''}">${big}</p><p class="small">${sub}</p></div><div class="btns">${btns}</div></div></div>`
}

function site() {
  const parts = [...finished(game), ...planned(game)]
  return `<section class="box"><h2>公開したサイト</h2><div class="site">${parts.map((card) => `<div class="part ${card.way === 'rough' ? 'crack' : ''}" style="--c:${color(card.id)}">${icon(card.id)}${cardOf(card.id).name}</div>`).join('')}</div></section>`
}
function wishes() {
  const end = result(game)
  const people = [...ROLES, { id: 'direct', role: 'あなた（ディレクター）' }]
  return `<section class="box"><h2>4人の目標</h2><p class="small">チームが目標に届いたときだけ、かないます。</p><ul class="wishes">${people.map((p) => {
    const r = end.wishes[p.id]
    return `<li>${face(p.id, r.done ? 'happy' : 'sad')}<div><b>${p.role}</b>${wishText(p.id)}<br><span class="${r.done ? 'yes' : 'no'}">${r.done ? 'かなった' : r.met ? 'できたのに、チームが届かなかった' : 'かなわなかった'}</span></div></li>`
  }).join('')}</ul></section>`
}
function endCard() {
  const r = result(game)
  const count = Object.values(r.wishes).filter((w) => w.done).length
  const p = joyParts(game)
  const counts = setCounts(finished(game))
  const names = (ids) => ids.map((id) => `「${cardOf(id).name}」`).join('')
  const kindNames = (test) => Object.keys(KINDS).filter((k) => test(counts[k])).map((k) => `「${KINDS[k]}」`).join('')
  const full = kindNames((n) => n >= CONFIG.setSize)
  const short = kindNames((n) => n === CONFIG.setSize - 1)
  const refused = game.seen.filter((id) => !game.cards[id])
  const waste = game.wasted.flat().filter(Boolean).length
  const idle = game.done.flat().filter((id) => id === null).length
  const look = [
    `札の♥${p.made}${p.sets ? `、そろった♥${p.sets}` : ''}${p.rough ? `、粗い仕事で♥−${-p.rough}` : ''}${p.broken ? `、破った約束で♥−${-p.broken}` : ''}`,
    full && `そろった種類：${full}`,
    short && `あと1つでそろった種類：${short}`,
    refused.length && `断った要望：${names(refused)}`,
    `手が空いた週：3人合わせて${idle}週${waste ? `。むだになった仕事：${waste}週` : ''}`,
  ].filter(Boolean)
  const lack = CONFIG.goal - joy(game)
  const last = ui.at === CASES.length - 1
  return `<section class="box end"><h1>${r.team ? count === 4 ? '全員が笑顔で公開！' : 'お客さんは大喜び！' : `あと♥${lack}で、大喜びだった`}</h1><p><b>♥${joy(game)}</b> / 目標${CONFIG.goal}${r.team ? `。個人の目標：4人中${count}人` : ''}</p>
    <ul class="look">${look.map((x) => `<li>${x}</li>`).join('')}</ul>
    <div class="acts">${r.team && !last ? button('go', '次の案件へ', { cls: 'main', data: { at: ui.at + 1 } }) : ''}${button('go', '同じ案件を、別の計画で', { cls: r.team ? '' : 'main', data: { at: ui.at } })}${button('home', '案件を選ぶ')}</div></section>`
}

const startScreen = () => `<main class="start"><div class="hero">${face('client', 'happy')}<h1>もう1つ、いいですか？</h1></div>
  <p class="lead">6週間でお店のサイトを作る。<br>お客さんの「やりたい」は、毎週ふえる。<br><b>何を約束して、何を断る？</b></p>
  ${button('go', `案件${ui.at + 1}をはじめる`, { cls: 'main go', data: { at: ui.at } })}
  <h2>案件を選ぶ</h2><div class="cases">${CASES.map((_, i) => button('go', `${i + 1}${cleared.includes(i) ? '<small>達成</small>' : ''}`, { data: { at: i }, cls: cleared.includes(i) ? 'ok' : '' })).join('')}</div></main>`

function gameScreen() {
  if (game.step === 'end') return `<main class="wrap done">${header()}${endCard()}${board()}<div class="cols">${wishes()}${site()}</div></main>`
  return `<main class="wrap ${game.step}">${header()}${game.step === 'define' ? '' : client()}${kinds()}${coming()}${board()}</main>${panel() || bar()}`
}
function render() {
  const d = document.activeElement?.dataset
  const focus = d?.act ? Object.entries(d).map(([k, v]) => `[data-${k}="${v}"]`).join('') : null
  app.innerHTML = game ? gameScreen() : startScreen()
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true })
}
/** 何が変わったかを、1行で伝える。 */
function tell(before, after) {
  const out = []
  const was = setCounts([...finished(before), ...planned(before)])
  const now = setCounts([...finished(after), ...planned(after)])
  for (const kind of Object.keys(KINDS)) {
    if (was[kind] < CONFIG.setSize && now[kind] >= CONFIG.setSize) out.push(`「${KINDS[kind]}」が3つ、♥+${CONFIG.setJoy}！`)
    if (was[kind] >= CONFIG.setSize && now[kind] < CONFIG.setSize) out.push(`「${KINDS[kind]}」がそろわなくなった。`)
  }
  const paid = before.coins - after.coins
  if (paid > 0) out.push(`外注で1週短くした。コイン残り${after.coins}枚。`)
  if (joy(before) !== joy(after)) out.push(`喜び ♥${joy(before)}→${joy(after)}`)
  const built = finished(after).filter((card) => before.cards[card.id]?.status !== 'done')
  if (built.length) out.push(`${built.map((card) => `「${cardOf(card.id).name}」`).join('')}が完成。`)
  return out.join(' ')
}
function send(action) {
  const next = applyAction(game, action)
  ui.note = next.error ?? tell(game, next)
  if (!next.error) game = next
  return !next.error
}
const newWeek = () => { ui.selected = null; ui.weekStart = game; render(); window.scrollTo(0, 0) }
const handlers = {
  go: (d) => { ui = { at: Number(d.at), selected: null, role: 0, weekStart: null, note: '' }; game = createGame({ seed: CASES[ui.at] }); newWeek() },
  home: () => { game = null; ui.at = Math.max(0, CASES.findIndex((_, i) => !cleared.includes(i))); window.scrollTo(0, 0) },
  toggle: (d) => { if (send({ type: 'TOGGLE_FIRST', id: d.id })) ui.selected = null },
  select: (d) => {
    const role = Number(d.role ?? ui.role)
    const close = ui.selected === d.id && ui.role === role
    ui.selected = close ? null : d.id
    ui.role = role
  },
  promise: () => { if (send({ type: 'PROMISE' })) newWeek() },
  accept: () => { if (send({ type: 'ACCEPT' })) { ui.selected = null; if (lateText(game)) ui.note = '' } },
  decline: () => { send({ type: 'DECLINE' }) },
  first: (d) => { if (send({ type: 'FIRST', id: d.id })) ui.selected = null },
  shorten: (d) => { if (send({ type: 'SHORTEN', id: d.id, way: d.way, role: Number(d.role) })) ui.selected = null },
  drop: (d) => { if (send({ type: 'DROP', id: d.id })) ui.selected = null },
  undo: () => { game = ui.weekStart; ui.selected = null; ui.note = '' },
  next: () => {
    if (!send({ type: 'NEXT_WEEK' })) return
    if (result(game)?.team && !cleared.includes(ui.at)) {
      cleared.push(ui.at)
      try { localStorage.setItem('more-cleared', JSON.stringify(cleared)) } catch { /* 記録なしでも続けられる */ }
    }
    newWeek()
  },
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
