/* global document, window, crypto */
import { CASES, CONFIG, ROLES, applyAction, chance, createGame, redactFor, review } from './engine.js'

const app = document.getElementById('app')
const COLORS = ['#3b7dd8', '#e8609a', '#2f9e6e', '#9a63d1']
let game = null
let ui = { caseId: 'hurry', human: 0, guests: [], reply: undefined, error: '' }

const jobName = (owner, job) => ROLES[owner].jobs[job][0]
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
const rule = () => CASES.find((item) => item.id === (game?.caseId ?? ui.caseId))
const keptPoints = (week) => CONFIG.kept + rule().early[week - 1]

function face(id, mood = 'flat') {
  const hair = [
    '<path d="M12 28C10 8 54 6 52 28 44 18 24 16 12 28z"/>',
    '<path d="M10 46C4 8 60 8 54 46L48 46 47 24C36 26 26 22 18 20L16 46z"/>',
    '<path d="M12 26 14 12 22 16 28 7 35 14 44 8 45 16 53 15 52 27C40 20 24 20 12 26z"/>',
    '<circle cx="32" cy="9" r="8"/><path d="M11 30C9 8 55 8 53 30 46 20 38 18 32 14 26 18 18 20 11 30z"/>',
  ][id]
  const mouth = { flat: 'M26 45h12', happy: 'M23 42q9 10 18 0', sad: 'M24 48q8-8 16 0' }[mood]
  const glasses = id === 2 ? '<g fill="none" stroke="#1d1b16" stroke-width="2"><circle cx="24" cy="33" r="6"/><circle cx="40" cy="33" r="6"/><path d="M30 33h4"/></g>' : ''
  return `<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="33" r="21" fill="#ffe3c7" stroke="#1d1b16" stroke-width="2.5"/><g fill="${COLORS[id]}" stroke="#1d1b16" stroke-width="2.5" stroke-linejoin="round">${hair}</g><circle cx="24" cy="33" r="2.5"/><circle cx="40" cy="33" r="2.5"/>${glasses}<path d="${mouth}" fill="none" stroke="#1d1b16" stroke-width="2.5" stroke-linecap="round"/></svg>`
}

const button = (act, label, { data = {}, main = false, pressed, disabled = false } = {}) =>
  `<button type="button" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${v}"`).join(' ')} class="${main ? 'main' : ''}" ${pressed === undefined ? '' : `aria-pressed="${pressed}"`} ${disabled ? 'disabled' : ''}>${label}</button>`

function pips(job) {
  const size = job.number ?? 6
  const boxes = Array.from({ length: Math.max(size, job.progress) }, (_, i) => `<span class="pip ${i < job.progress ? 'on' : i >= 2 && job.number === null ? 'maybe' : ''}"></span>`).join('')
  return `<span class="pips" role="img" aria-label="${job.progress}日ぶん進んだ。必要なのは${job.number ?? '2〜6'}日">${boxes}<span>${job.number === null ? `${job.progress}/？日` : `${job.progress}/${job.number}日`}</span></span>`
}
function tags(job, ended = false) {
  return [
    job.delivered && '<span class="tag yes">納品ずみ</span>',
    job.wanted && '<span class="tag yes">本当にほしい仕事</span>',
    job.unwanted && `<span class="tag no">${ended ? 'いらない仕事' : 'いらないらしい'}</span>`,
    job.checked && job.number === null && '<span class="tag">本人は日数を確認ずみ</span>',
  ].filter(Boolean).join(' ')
}
function speech(player, step) {
  const r = player.result
  if (step === 'end') return null
  if (r?.kind === 'kept') return ['good', `「${player.replyName}」、出せました！ ${signed(r.points)}点`]
  if (r?.kind === 'broken') return ['bad', `「${player.replyName}」、間に合いませんでした… ${signed(r.points)}点`]
  if (r) return ['', `今週は出せません、と伝えました。${signed(r.points)}点`]
  return player.plan === null ? null : ['', step === 'reply' ? '今週の作業は終わりました。' : `今週は「${player.planName}」を進めます。`]
}
const mood = (player) => ({ kept: 'happy', broken: 'sad' }[player.result?.kind] ?? 'flat')
const heard = (player, me) => player.heardAbout.map((owner, i) => `${i + 1}週目に${owner === me ? 'あなた' : ROLES[owner].name}`).join('、')

function mate(view, id) {
  const p = view.players[id]
  const s = speech(p, view.step)
  const inviting = view.step === 'meet'
  return `<section class="card mate" style="--role:${COLORS[id]}" aria-label="${ROLES[id].name}">
    <div class="who">${face(id, mood(p))}<div><h3>${ROLES[id].role} ${ROLES[id].name}</h3><p class="small">${ROLES[id].habit}</p></div></div>
    ${s ? `<p class="say new ${s[0]}">${s[1]}</p>` : ''}
    <ul class="rows">${p.jobs.map((job, i) => `<li class="row ${p.plan === i && view.step !== 'end' ? 'plan' : ''}"><span class="name">${jobName(id, i)}</span>${pips(job)}<span>${tags(job, view.step === 'end')}</span></li>`).join('')}</ul>
    ${view.step === 'end' ? '' : `<p class="small">仕事の話を聞いた相手：${heard(p, view.me)}</p>`}
    ${inviting ? `<div class="acts">${button('guest', ui.guests.includes(id) ? '呼ぶ（取り消す）' : '打ち合わせに呼ぶ', { data: { id }, pressed: ui.guests.includes(id), disabled: view.players[view.me].days < 1 })}${p.canTell ? button('tell', 'ひと声かける（自分の1日）', { data: { id }, disabled: view.players[view.me].days < 1 }) : ''}</div>` : ''}
  </section>`
}

function odds(job) {
  if (job.number !== null) return job.progress >= job.number ? '必ず間に合います' : `あと${job.number - job.progress}日必要です`
  const hit = Math.round(chance(job.progress) * CONFIG.deck.length)
  if (!hit) return 'いま約束しても、間に合いません'
  return hit === CONFIG.deck.length ? '必ず間に合います' : `いま約束して間に合うのは、${CONFIG.deck.length}回に${hit}回`
}
function myJob(view, i) {
  const me = view.players[view.me]
  const job = me.jobs[i]
  let acts = ''
  if (!job.delivered) {
    if (view.step === 'plan') acts = button('plan', '今週はこれを進める', { data: { job: i } })
    if (view.step === 'work') {
      acts = button('make', '1日作る', { data: { job: i }, disabled: me.days < 1 || job.progress >= 6 })
      if (job.thisWeek) acts += button('back', '1日戻す', { data: { job: i } })
      if (job.number === null) acts += button('check', '1日使って日数を確かめる', { data: { job: i }, disabled: me.days < 1 })
    }
    if (view.step === 'reply') acts = button('choose', ui.reply === i ? 'これを約束する' : 'これにする', { data: { job: i }, pressed: ui.reply === i })
  }
  const chosen = view.step === 'reply' ? ui.reply === i : me.plan === i && !['result', 'end'].includes(view.step)
  return `<section class="card job ${chosen ? 'chosen' : ''} ${job.delivered ? 'done' : ''}">
    <h3>${jobName(view.me, i)}</h3>
    <p class="days">${job.number === null ? '本当は ？日' : `本当は ${job.number}日`}</p>
    ${pips(job)}
    ${job.delivered || view.step === 'end' ? '' : `<p class="small">${odds(job)}</p>`}
    <p>${tags(job, view.step === 'end')}</p>
    ${acts ? `<div class="acts">${acts}</div>` : ''}
  </section>`
}

function clueList(view) {
  const items = view.players.flatMap((p, owner) => p.jobs.flatMap((job, i) => (job.unwanted ? [[owner, i]] : [])))
  return `<section class="card"><h3>あなたが知っている本音</h3><p class="small">仲間は、まだ知らないかもしれません。</p><ul>${items.map(([owner, i]) => {
    const [name, person, quote] = ROLES[owner].jobs[i]
    return `<li><b>${person}「${quote}」</b><br><span class="small">${owner === view.me ? 'あなた' : ROLES[owner].name}の「${name}」は、いらない</span></li>`
  }).join('')}</ul></section>`
}

function talk(view) {
  const rows = []
  const who = (id) => (id === view.me ? 'あなた' : ROLES[id].name)
  for (const t of view.tells.filter((item) => item.week === view.week)) {
    if (!t.jobs) { rows.push(`${who(t.from)}が${who(t.to)}にひと声かけました。`); continue }
    rows.push(`<b>${who(t.from)} → ${who(t.to)}</b>：${t.jobs.map((job) => `「${jobName(t.to, job)}」は、いらないそうです。`).join('')}${t.change ? `${who(t.to)}は「${jobName(t.to, t.change.to)}」に変えました。` : ''}`)
  }
  const said = new Set()
  for (const line of view.meeting?.lines ?? []) {
    if (said.has(line.field + line.item)) continue
    said.add(line.field + line.item)
    const owner = +line.item[0]
    const job = +line.item[2]
    rows.push(`<b>${who(line.speaker)}</b>：${line.field === 'clues' ? `${who(owner)}の「${jobName(owner, job)}」は、いらないそうです。` : `「${jobName(owner, job)}」は、${line.number}日かかります。`}`)
  }
  for (const c of view.meeting?.changes ?? []) rows.push(`${who(c.id)}は、予定を「${jobName(c.id, c.to)}」に変えました。`)
  if (view.meeting && !view.meeting.lines.length) rows.push('打ち合わせをしましたが、新しい話は出ませんでした。')
  return rows.length ? `<section class="card talk" aria-live="polite"><h3>今週の会話</h3><ul>${rows.map((row) => `<li>${row}</li>`).join('')}</ul></section>` : ''
}

function guide(view) {
  const me = view.players[view.me]
  const n = ui.guests.length + 1
  switch (view.step) {
    case 'plan': return [`今週、どの仕事を進めますか？`, '仲間の予定は、もう出ています。自分の予定は、あとで変えられます。', '']
    case 'meet': return ['仲間と話しますか？', `参加者は1人1日ずつ使い、知っていることを全部出し合います。あなたの残りは${me.days}日。`,
      button('meeting', ui.guests.length ? `${n}人で打ち合わせ（合計${n}日）` : '打ち合わせをしない', { main: true })]
    case 'work': return [`残り${me.days}日を、どう使いますか？`, '「作る」と進みます。「確かめる」と、本当の日数が分かります。',
      button('endwork', me.days ? `${me.days}日残して終える` : '作業を終える', { main: true })]
    case 'reply': return ['お客さんに、何と言いますか？', `守れば${signed(keptPoints(view.week))}点、間に合わないと${signed(rule().broken)}点。「出せません」は${signed(CONFIG.cannot[view.week - 1])}点。`,
      button('choose', '出せません', { data: { job: 'none' }, pressed: ui.reply === null }) + button('reply', ui.reply === undefined ? '返事を選んでください' : ui.reply === null ? '「出せません」と伝える' : 'お客さんに約束する', { main: true, disabled: ui.reply === undefined })]
    case 'result': {
      const [, text] = speech(me, view.step)
      return [`あなた：${text}`, `今週のチームは${signed(view.players.reduce((sum, p) => sum + p.result.points, 0))}点でした。`, button('next', view.week < CONFIG.weeks ? `${view.week + 1}週目へ` : '結果を見る', { main: true })]
    }
    default: return null
  }
}

function endCard(view) {
  const r = review(game)
  const win = view.score >= rule().goal
  const names = (list) => list.map((id) => ROLES[id].name).join('と')
  const kinds = { kept: '約束を守った', broken: '間に合わなかった', cannot: '「出せません」と伝えた', wanted: '本当にほしい仕事だった' }
  const look = [
    ...r.iKnew.map((x) => `あなたは「${jobName(x.owner, x.job)}」がいらないと知っていました。でも伝わらず、${ROLES[x.owner].name}は<b>${x.days}日</b>使いました。`),
    ...r.theyKnew.map((x) => `あなたが<b>${x.days}日</b>使った「${jobName(x.owner, x.job)}」は、いらない仕事でした。${names(x.knowers)}は知っていました。`),
  ]
  if (r.otherSilentDays) look.push(`ほかの仲間どうしでも、知っていた人がいたのに<b>${r.otherSilentDays}日</b>が使われました。`)
  if (!look.length) look.push('誰かが知っていたのに伝わらなかったむだは、ありませんでした。')
  look.push(`話すために使ったのは、チームで<b>${r.meetingDays + r.tellDays}日</b>でした。`)
  return `<section class="card end">
    <div><h1>${win ? '目標達成！' : '目標に届きませんでした'}</h1><p class="points"><b>${view.score}</b> 点 / 目標 ${rule().goal}点（${rule().name}）</p></div>
    <div class="cols"><div><h2>ふり返り</h2><ul class="look">${look.map((x) => `<li>${x}</li>`).join('')}</ul></div>
    <div><h2>点の内訳</h2><table><thead><tr><th>週</th><th>担当</th><th>できごと</th><th>点</th></tr></thead><tbody>${view.events.map((e) => `<tr><td>${e.week ?? '最後'}</td><td>${e.owner === view.me ? 'あなた' : ROLES[e.owner].name}</td><td>${e.job === null ? '' : `「${jobName(e.owner, e.job)}」 `}${kinds[e.kind]}</td><td>${signed(e.points)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="acts">${button('again', '同じ案件をもう一度（中身は変わる）', { main: true })}${button('home', '案件と担当を選び直す')}</div>
  </section>`
}

const RULES = [
  ['3週間', '4人が毎週3日ずつ使い、レストランのサイトを作り直します。'],
  ['むだな仕事', '各担当の仕事3つのうち、本当にほしいのは1つ。残り2つは、出しても最後のボーナスがつきません。'],
  ['知っている人', 'どれがむだかは、1週目と2週目に、本人ではなく別の仲間が聞きます。話すには日数がかかります。'],
  ['本当の日数', 'どの仕事も2〜6日かかりますが、何日かは伏せられています。'],
  ['約束', '週の終わりに、お客さんへ「出します」か「出せません」を返します。点は4人の合計です。'],
]
const rulesList = () => `<ul class="how">${RULES.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul>`

function startScreen() {
  return `<main class="wrap start">
    <div><h1>約束の3週間</h1><p class="lead">分からないことが残ったまま、お客さんに何を約束しますか？ 仲間3人は自動で動きます。1回10分ほどです。</p></div>
    <section class="card">${rulesList()}</section>
    <section><h2>お客さんを選ぶ</h2><div class="pick">${CASES.map((c) => `<button type="button" data-act="case" data-id="${c.id}" aria-pressed="${ui.caseId === c.id}"><b>${c.name}</b><span>「${c.quote}」</span><span class="small">${c.hint}。目標${c.goal}点</span></button>`).join('')}</div></section>
    <section><h2>あなたの担当を選ぶ</h2><div class="pick roles">${ROLES.map((r, i) => `<button type="button" data-act="role" data-id="${i}" aria-pressed="${ui.human === i}">${face(i, ui.human === i ? 'happy' : 'flat')}<b>${r.role}</b></button>`).join('')}</div></section>
    ${button('start', 'はじめる', { main: true }).replace('class="main"', 'class="main go"')}
  </main>`
}

function gameScreen() {
  const view = redactFor(game, game.human)
  view.players.forEach((p, id) => {
    p.planName = p.plan === null ? '' : jobName(id, p.plan)
    p.replyName = p.reply === null ? '' : jobName(id, p.reply)
  })
  const others = [1, 2, 3].map((n) => (view.me + n) % 4)
  const c = rule()
  const g = guide(view)
  // 操作する場所を、いつも上に置く
  const mineFirst = ['plan', 'work', 'reply'].includes(view.step)
  const team = `<div class="team">${others.map((id) => mate(view, id)).join('')}</div>`
  const mine = `<div class="mine" style="--role:${COLORS[view.me]}"><div><div class="who">${face(view.me, mood(view.players[view.me]))}<div><h2>あなた：${ROLES[view.me].role}</h2>${view.step === 'end' ? '' : `<p>今週の残り <b>${view.players[view.me].days}日</b></p>`}</div></div>
      <div class="jobs">${[0, 1, 2].map((i) => myJob(view, i)).join('')}</div></div>
      ${view.step === 'end' ? '' : `<div class="notes">${clueList(view)}</div>`}</div>`
  return `<main class="wrap">
    <header class="top"><div><h1>${c.name}</h1>${view.step === 'end' ? '' : `<p>今週は守ると${signed(keptPoints(view.week))}点、破ると${signed(c.broken)}点。本当にほしい仕事は最後に${signed(c.wanted)}点</p>`}</div>
      <ul class="weeks">${[1, 2, 3].map((w) => `<li class="${w === view.week ? 'now' : w < view.week ? 'past' : ''}">${w}週目</li>`).join('')}</ul>
      <p class="points"><b>${view.score}</b> / 目標${c.goal}点</p></header>
    ${view.step === 'end' ? endCard(view) : ''}
    ${mineFirst ? talk(view) + mine + team : team + (view.step === 'end' ? '' : talk(view)) + mine}
    <details ${ui.rules ? 'open' : ''}><summary>ルールを見る</summary><div class="card">${rulesList()}</div></details>
  </main>
  ${g ? `<div class="bar"><div><div class="text" aria-live="polite"><p class="big">${g[0]}</p><p class="small">${g[1]}</p>${ui.error ? `<p class="error">${ui.error}</p>` : ''}</div><div class="buttons">${g[2]}</div></div></div>` : ''}`
}

function render() {
  const f = document.activeElement?.dataset
  const focus = f?.act ? Object.entries(f).map(([k, v]) => `[data-${k}="${v}"]`).join('') : null
  app.innerHTML = game ? gameScreen() : startScreen()
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true })
}

function send(action) {
  const next = applyAction(game, action)
  ui.error = next.error ?? ''
  if (!next.error) game = next
  return !next.error
}
const top = () => window.scrollTo(0, 0)
function newGame() {
  game = createGame({ caseId: ui.caseId, human: ui.human, seed: crypto.getRandomValues(new Uint32Array(1))[0] })
  Object.assign(ui, { guests: [], reply: undefined, error: '' })
}

const handlers = {
  case: (d) => { ui.caseId = d.id },
  role: (d) => { ui.human = +d.id },
  start: () => { newGame(); render(); top() },
  plan: (d) => { if (send({ type: 'DECLARE_PLAN', job: +d.job })) { ui.guests = []; render(); top() } },
  guest: (d) => { const id = +d.id; ui.guests = ui.guests.includes(id) ? ui.guests.filter((x) => x !== id) : [...ui.guests, id] },
  tell: (d) => { send({ type: 'TELL', to: +d.id }); if (redactFor(game, game.human).players[game.human].days < 1) ui.guests = [] },
  meeting: () => { send({ type: 'HOLD_MEETING', guests: ui.guests }); render(); top() },
  make: (d) => { send({ type: 'MAKE', job: +d.job }) },
  back: (d) => { send({ type: 'TAKE_BACK', job: +d.job }) },
  check: (d) => { send({ type: 'CHECK', job: +d.job }) },
  endwork: () => { ui.reply = undefined; send({ type: 'END_WORK' }); render(); top() },
  choose: (d) => { ui.reply = d.job === 'none' ? null : +d.job },
  reply: () => { if (send({ type: 'REPLY', job: ui.reply })) { render(); top() } },
  next: () => { send({ type: 'NEXT_WEEK' }); render(); top() },
  again: () => { newGame(); render(); top() },
  home: () => { game = null; render(); top() },
}
app.addEventListener('click', (event) => {
  const target = event.target.closest('[data-act]')
  if (!target || target.disabled) return
  handlers[target.dataset.act](target.dataset)
  render()
})
app.addEventListener('toggle', (event) => { if (event.target.matches('details')) ui.rules = event.target.open }, true)

const boot = (data) => {
  if (data?.ui) ({ game, ui } = data)
  render()
}
window.claude?.hot?.snapshot?.(() => ({ game, ui }))
if (window.claude?.hot?.ready) window.claude.hot.ready(boot)
else boot(window.claude?.hot?.data ?? {})
