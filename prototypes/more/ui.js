/* global document, window, crypto */
import { CONFIG, ROLES, WISHES, applyAction, cardOf, createGame, finished, joy, joyParts, overflow, planned, result, shortenRole } from './engine.js'

const app = document.getElementById('app')
let game = null
let ui = { seed: 0, selected: null, weekStart: null, error: '' }

const COLORS = { booking: '#9fc9ff', mobile: '#ffc48a', photo: '#ffb0c4', story: '#cdb8f5', seats: '#9fe3df', menu: '#f3dc6b', review: '#b9e08c', lang: '#c5cbd8', logo: '#ffa99a', faq: '#dcc7a6', movie: '#ff9fb0', takeout: '#8fdcb4', tv: '#ffd257', season: '#ffc0e0', gift: '#b7d1ff', map: '#c9e6a3', line: '#7fdc8c', party: '#e7b6ff', allphoto: '#ffcba8', voice: '#b3bdf7' }
const ART = {
  booking: '<rect x="4" y="6" width="24" height="22" rx="3"/><path d="M4 13h24M11 3v6M21 3v6M11 21l4 3 7-7"/>',
  mobile: '<rect x="9" y="3" width="14" height="26" rx="3"/><path d="M15 25h2"/>',
  photo: '<path d="M3 20h26c-1 5-5 8-13 8S4 25 3 20zM10 14c-3-3 2-4 0-8M17 14c-3-3 2-4 0-8M24 14c-3-3 2-4 0-8"/>',
  story: '<path d="M9 18c-6 0-6-8 0-8 1-7 13-7 14 0 6 0 6 8 0 8v9H9zM9 23h14"/>',
  seats: '<path d="M8 4v14h14M10 18v9M22 18v9M8 12h9"/>',
  menu: '<path d="M16 8C12 5 7 5 3 6v19c4-1 9-1 13 2 4-3 9-3 13-2V6c-4-1-9-1-13 2zM16 8v19"/>',
  review: '<path d="M4 6h24v16H15l-6 6v-6H4zM11 14h.1M16 14h.1M21 14h.1"/>',
  lang: '<circle cx="16" cy="16" r="12"/><path d="M4 16h24M16 4c7 7 7 17 0 24M16 4c-7 7-7 17 0 24"/>',
  logo: '<path d="M16 3l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z"/>',
  faq: '<circle cx="16" cy="16" r="12"/><path d="M12 13c0-6 9-5 8 0-1 3-4 3-4 6M16 23h.1"/>',
  movie: '<rect x="3" y="7" width="18" height="18" rx="3"/><path d="M21 14l8-5v14l-8-5"/>',
  takeout: '<path d="M6 11h20l-2 17H8zM11 11c0-9 10-9 10 0"/>',
  tv: '<rect x="3" y="10" width="26" height="17" rx="3"/><path d="M10 3l6 7 6-7"/>',
  season: '<circle cx="16" cy="16" r="3"/><path d="M16 13c-5-9 5-9 0 0M19 15c9-5 9 5 0 1M18 19c5 9-6 9-3 0M13 17c-9 4-9-7 0-2"/>',
  gift: '<rect x="4" y="12" width="24" height="16" rx="2"/><path d="M16 12v16M4 18h24M16 12C6 12 9 2 16 12 23 2 26 12 16 12"/>',
  map: '<path d="M16 29C8 20 6 16 6 12a10 10 0 0120 0c0 4-2 8-10 17z"/><circle cx="16" cy="12" r="3"/>',
  line: '<path d="M16 5c18 0 15 18 0 23v-5C-1 23 1 5 16 5zM11 14h.1M16 14h.1M21 14h.1"/>',
  party: '<path d="M7 4h7v7c0 6-7 6-7 0zM18 8h7v7c0 6-7 6-7 0zM10 16v9M7 25h7M21 20v8M18 28h7"/>',
  allphoto: '<path d="M4 10h6l2-4h8l2 4h6v17H4z"/><circle cx="16" cy="18" r="5"/>',
  voice: '<rect x="12" y="3" width="8" height="16" rx="4"/><path d="M6 15c0 13 20 13 20 0M16 25v4"/>',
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
const button = (act, label, { data = {}, cls = '', disabled = false, pressed } = {}) => `<button type="button" class="${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${v}"`).join(' ')} ${pressed === undefined ? '' : `aria-pressed="${pressed}"`} ${disabled ? 'disabled' : ''}>${label}</button>`
const need = (parts, color = '') => `<span class="need" ${color ? `style="--c:${color}"` : ''}>${parts.map((n, i) => (n ? `<span>${ROLES[i].role}${'<i></i>'.repeat(n)}</span>` : '')).join('')}</span>`
const heart = (id) => `<span class="heart">♥${cardOf(id).joy}</span>`
const wishText = (role) => WISHES[role][game.wishes[role]].text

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
    const { id, role: title, name } = ROLES[role]
    const slots = Array.from({ length: columns - item.length }, (_, i) => item.length + i).map((at) => `<div class="slot ${at >= CONFIG.weeks ? 'none' : ''}"></div>`).join('')
    const blocks = item.groups.map((g) => {
      if (!g.id) return '<div class="slot past" title="手が空いた週"></div>'
      const card = game.cards[g.id]
      const cls = ['block', g.size > 1 ? 'wide' : '', g.past ? 'past' : '', g.waste ? 'waste' : '', card.way === 'rough' ? 'rough' : '', ui.selected === g.id ? 'sel' : '', g.at + g.size > CONFIG.weeks ? 'over' : ''].join(' ')
      return `<button type="button" class="${cls}" style="--c:${COLORS[g.id]};grid-column:span ${g.size}" data-act="select" data-id="${g.id}" data-at="${role}-${g.at}" aria-label="${title}、${cardOf(g.id).name}、${g.size}週${g.waste ? '、捨てた作業' : g.past ? '、済み' : ''}">${icon(g.id)}<span>${cardOf(g.id).name}</span></button>`
    }).join('')
    return `<div class="lane">${face(id)}<div><b>${title} ${name}</b><p class="small">${wishText(id)}</p></div></div>${blocks}${slots}`
  }).join('')
  return `<section class="box plan"><h2>3人の予定表</h2>${game.step === 'end' ? '' : '<p class="small">札を押すと、その仕事をどうするか選べます。</p>'}<div class="grid" style="--cols:${columns}"><div class="corner"></div>${heads}${rows}</div></section>`
}

function panel() {
  const card = game.cards[ui.selected]
  if (!card || game.step === 'end') return ''
  const info = cardOf(card.id)
  const worked = card.worked.reduce((a, b) => a + b, 0)
  let acts = ''
  if (card.status === 'plan') {
    acts = button('first', '先にやる', { data: { id: card.id } })
    if (game.step === 'week') {
      if (!card.way) {
        const coin = shortenRole(card, 'coin')
        const rough = shortenRole(card, 'rough')
        acts += button('shorten', `外注する（コイン1枚）${coin === null ? '' : `<small>${ROLES[coin].role} −1週</small>`}`, { data: { id: card.id, way: 'coin' }, disabled: coin === null || !game.coins })
        acts += button('shorten', `粗く作る${rough === null ? '' : `<small>${ROLES[rough].role} −1週</small>`}`, { data: { id: card.id, way: 'rough' }, disabled: rough === null })
      }
      acts += button('drop', '外す', { data: { id: card.id } })
    } else acts += button('toggle', '約束から外す', { data: { id: card.id } })
  }
  const notes = [
    card.promised && game.step === 'week' && card.status === 'plan' && '約束した要件なので、外すと喜びが1減ります。',
    worked && card.status === 'plan' && `外すと、もう使った${worked}週がむだになります。`,
    card.way === 'rough' && '粗く作る予定です。', card.way === 'coin' && '外注しています。',
    card.status === 'done' && '完成しています。', card.status === 'dropped' && '外した要望です。',
  ].filter(Boolean).join('')
  return `<div class="bar" style="background:${COLORS[card.id]}"><div><div><p class="big">${info.name} ${heart(card.id)}</p><p class="small">${notes}</p></div><div class="btns panel">${acts}${button('select', '閉じる', { data: { id: card.id } })}</div></div></div>`
}

function site() {
  const parts = [...finished(game), ...planned(game)]
  if (!parts.length) return ''
  return `<section class="box"><h2>お店のサイト</h2><p class="small">${game.step === 'end' ? '公開したものです。' : '色つきは完成、点線はこれから作る予定です。'}</p><div class="site">${parts.map((card) => `<div class="part ${card.status === 'done' ? '' : 'soon'} ${card.way === 'rough' ? 'crack' : ''}" style="--c:${COLORS[card.id]}">${icon(card.id)}${cardOf(card.id).name}</div>`).join('')}</div></section>`
}
function wishes() {
  const end = result(game)
  const people = [...ROLES, { id: 'direct', role: 'ディレクター（あなた）', name: '' }]
  return `<section class="box"><h2>${end ? '4人の目標' : 'あなたの目標'}</h2>${end ? '' : '<p class="small">個人の目標は、チームが目標に届いたときだけかないます。</p>'}<ul class="wishes">${people.filter((p) => end || p.id === 'direct').map((p) => {
    const r = end?.wishes[p.id]
    return `<li>${face(p.id, r ? (r.done ? 'happy' : 'sad') : 'flat')}<div><b>${p.role} ${p.name}</b>${wishText(p.id)}${r ? `<br><span class="${r.done ? 'yes' : 'no'}">${r.done ? 'かなった' : r.met ? 'できたのに、チームが届かなかった' : 'かなわなかった'}</span>` : ''}</div></li>`
  }).join('')}</ul></section>`
}

function header() {
  const p = joyParts(game)
  const now = joy(game)
  const max = CONFIG.goal * 1.2
  const lost = -(p.rough + p.broken)
  const made = Math.max(0, p.made - lost)
  const coming = Math.max(0, now - made)
  return `<header class="head"><h1>もう1つ、いいですか？</h1>
    <div class="joy"><p><span>お客さんの喜び（予定どおりなら）</span><span>♥${now} / 目標${CONFIG.goal}</span></p><div class="meter"><i style="width:${Math.min(100, made / max * 100)}%"></i><i style="width:${Math.min(100, coming / max * 100)}%"></i><u style="left:${CONFIG.goal / max * 100}%"></u></div></div>
    <div class="coins" role="img" aria-label="外注のコイン、残り${game.coins}枚">外注 ${Array.from({ length: CONFIG.coins }, (_, i) => `<span class="coin ${i < game.coins ? '' : 'used'}"></span>`).join('')}</div></header>`
}

function client() {
  if (game.step === 'define') {
    return `<section class="box client">${face('client')}<div class="say"><blockquote>「うちの店のサイトを作ってほしい。やりたいことは、いっぱいあるんだ」</blockquote><p>作ると約束するものを選んでください。選ばなかったものは、今回は見送りです。</p></div></section>`
  }
  const id = game.request
  if (!id) return `<section class="box client">${face('client', 'happy')}<div class="say"><blockquote>「${game.week === CONFIG.weeks ? 'いよいよ来週公開だね。楽しみだなあ' : '順調かな？よろしく頼むよ'}」</blockquote><p>今週は、新しい要望はありません。</p></div></section>`
  const info = cardOf(id)
  const reply = { accept: '受けました。予定表に入っています。', decline: '今回は断りました。' }[game.answer]
  return `<section class="box client">${face('client', game.answer === 'decline' ? 'sad' : 'happy')}<div class="say"><blockquote>「${info.quote}」</blockquote>
    <div class="offer"><strong>${info.name}</strong>${heart(id)}${need(info.parts, COLORS[id])}</div>
    ${reply ? `<p><b>${reply}</b></p>` : `<div class="acts">${button('accept', '受ける', { cls: 'main' })}${button('decline', '断る')}</div>`}</div></section>`
}

function define() {
  return `<section><h2>初めの要望</h2><div class="cards">${game.first.map((id) => {
    const on = Boolean(game.cards[id])
    return `<button type="button" class="pick" data-act="toggle" data-id="${id}" aria-pressed="${on}" style="--c:${COLORS[id]}"><span class="top">${icon(id)}${heart(id)}</span><b>${cardOf(id).name}</b>${need(cardOf(id).parts, COLORS[id])}</button>`
  }).join('')}</div></section>`
}

function endCard() {
  const r = result(game)
  const count = Object.values(r.wishes).filter((w) => w.done).length
  const p = joyParts(game)
  const waste = game.wasted.flat().filter(Boolean).length
  const idle = game.done.flat().filter((id) => id === null).length
  const later = finished(game).filter((card) => !card.promised)
  const refused = game.seen.filter((id) => !game.cards[id])
  const names = (ids) => ids.map((id) => `「${cardOf(id).name}」`).join('')
  const look = [
    `約束した${Object.values(game.cards).filter((c) => c.promised).length}件のうち、${game.broken ? `<b>${game.broken}件</b>を途中で外しました。` : 'すべてを守りました。'}`,
    later.length ? `あとから来た要望は、${names(later.map((c) => c.id))}をかなえました。` : 'あとから来た要望は、1つもかなえませんでした。',
    refused.length && `断ったのは、${names(refused)}です。`,
    waste && `作りかけを外して、<b>${waste}週ぶん</b>の仕事がむだになりました。`,
    `手が空いた週は、3人合わせて<b>${idle}週</b>でした。`,
    p.rough && `粗い仕事が目について、喜びが${-p.rough}減りました。`,
  ].filter(Boolean)
  return `<section class="box end"><h1>${r.team ? count === 4 ? '全員が笑顔で公開！' : 'お客さんは大喜び！' : 'お客さんは、少し物足りなそうです'}</h1><p><b>♥${joy(game)}</b> / 目標${CONFIG.goal}。個人の目標がかなった人：${count}人</p>
    <h2 style="margin-top:14px">ふり返り</h2><ul class="look">${look.map((x) => `<li>${x}</li>`).join('')}</ul>
    <div class="acts">${button('again', '新しい案件で遊ぶ', { cls: 'main' })}${button('retry', '同じ案件を、別の計画で')}</div></section>`
}

function bar() {
  const over = overflow(game)
  const late = over.map((n, i) => (n ? `${ROLES[i].role}が${n}週` : '')).filter(Boolean).join('、')
  let big, sub, btns
  if (game.step === 'define') {
    const free = ROLES.map((_, role) => CONFIG.weeks - planned(game).reduce((sum, card) => sum + card.left[role], 0))
    big = late ? `${late}はみ出しています` : '何を約束して、どれだけ余裕を残しますか？'
    sub = late ? '約束を減らしてください。' : `空き：${ROLES.map((r, i) => `${r.role}${free[i]}週`).join('、')}。このあと、要望は増えます。`
    btns = button('promise', 'これで約束する', { cls: 'main', disabled: Boolean(late) || !planned(game).length })
  } else {
    const wait = game.request && !game.answer
    big = wait ? '新しい要望に、どう返事しますか？' : late ? `${late}はみ出しています` : `${game.week}週目の予定が決まりました`
    sub = wait ? '先に受けてから、予定表を見て組み直すこともできます。' : late ? '札を押して、外す、粗く作る、外注する、から選んでください。' : '進めると、今週の仕事は戻せません。'
    const changed = ui.weekStart && JSON.stringify(ui.weekStart) !== JSON.stringify(game)
    btns = (changed ? button('undo', '今週を決め直す') : '') + button('next', game.week === CONFIG.weeks ? '仕上げて公開する' : '今週を進める', { cls: 'main', disabled: Boolean(wait || late) })
  }
  return `<div class="bar"><div><div aria-live="polite"><p class="big ${late ? 'warn' : ''}">${big}</p><p class="small">${ui.error || sub}</p></div><div class="btns">${btns}</div></div></div>`
}

const startScreen = () => `<main class="wrap start"><div><h1>もう1つ、いいですか？</h1><p class="lead">6週間でお店のサイトを作ります。でも、お客さんの「やりたいこと」は、まだまだ増えます。</p></div>
  <section class="box"><ul class="how">
    <li><b>1</b><div><strong>約束する</strong>初めの要望から、作るものを決めます。詰めこむほど喜ばれますが、余裕がなくなります。</div></li>
    <li><b>2</b><div><strong>要望が増える</strong>毎週のように、魅力的な要望が届きます。受けるなら、何を外すか、どこを粗く作るか、外注するかを決めます。</div></li>
    <li><b>3</b><div><strong>公開する</strong>お客さんを喜ばせるのがチームの目標です。4人には、それぞれの目標もあります。</div></li></ul></section>
  ${button('start', 'はじめる', { cls: 'main go' })}</main>`

function gameScreen() {
  const end = game.step === 'end'
  return `<main class="wrap">${header()}${end ? endCard() : client()}${board()}${game.step === 'define' ? define() : ''}<div class="cols">${site()}${wishes()}</div></main>${end ? '' : panel() || bar()}`
}
function render() {
  const d = document.activeElement?.dataset
  const focus = d?.act ? Object.entries(d).map(([k, v]) => `[data-${k}="${v}"]`).join('') : null
  app.innerHTML = game ? gameScreen() : startScreen()
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true })
}
function send(action) {
  const next = applyAction(game, action)
  ui.error = next.error ?? ''
  if (!next.error) game = next
  return !next.error
}
function begin(seed) {
  game = createGame({ seed })
  ui = { seed, selected: null, weekStart: null, error: '' }
}
const newWeek = () => { ui.selected = null; ui.weekStart = game; render(); window.scrollTo(0, 0) }
const fresh = () => begin(crypto.getRandomValues(new Uint32Array(1))[0])

const handlers = {
  start: () => { fresh(); newWeek() }, again: () => { fresh(); newWeek() }, retry: () => { begin(ui.seed); newWeek() },
  toggle: (d) => { if (send({ type: 'TOGGLE_FIRST', id: d.id })) ui.selected = null },
  select: (d) => { ui.selected = ui.selected === d.id ? null : d.id },
  promise: () => { if (send({ type: 'PROMISE' })) newWeek() },
  accept: () => { if (send({ type: 'ACCEPT' })) ui.selected = null },
  decline: () => { send({ type: 'DECLINE' }) },
  first: (d) => { if (send({ type: 'FIRST', id: d.id })) ui.selected = null },
  shorten: (d) => { if (send({ type: 'SHORTEN', id: d.id, way: d.way })) ui.selected = null },
  drop: (d) => { if (send({ type: 'DROP', id: d.id })) ui.selected = null },
  undo: () => { game = ui.weekStart; ui.selected = null; ui.error = '' },
  next: () => { if (send({ type: 'NEXT_WEEK' })) newWeek() },
}
app.addEventListener('click', (event) => {
  const target = event.target.closest('[data-act]')
  if (!target || target.disabled) return
  handlers[target.dataset.act](target.dataset)
  render()
})
const boot = (data) => { if (data?.ui) ({ game, ui } = data); render() }
window.claude?.hot?.snapshot?.(() => ({ game, ui }))
if (window.claude?.hot?.ready) window.claude.hot.ready(boot)
else boot(window.claude?.hot?.data ?? {})
