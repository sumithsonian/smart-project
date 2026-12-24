/**
 * 「約束の3週間」試作エンジン。UI・DOMに依存しない純粋関数だけを置く。
 * applyAction(state, action) は次の状態か { error } を返す。乱数は state.rng だけを使う。
 */
export const CONFIG = {
  weeks: 3,
  daysPerWeek: 3,
  deck: [2, 3, 3, 4, 4, 5, 5, 6],
  deckCopies: 3,
  kept: 1,
  cannot: [0, -1, -2],
  /** 自動の仲間が、相手のむだに気づいたとき声をかける割合。 */
  speakUp: 0.4,
}

export const CASES = [
  { id: 'hurry', name: '急ぐ社長', quote: 'とにかく早く見せてくれ', early: [4, 2, 0], broken: -2, wanted: 5, goal: 18, hint: '早い週に約束を守るほど点が高い' },
  { id: 'strict', name: '失敗を嫌う社長', quote: 'できないことは、できないと言ってください', early: [0, 0, 0], broken: -6, wanted: 6, goal: 12, hint: '約束を破ると、とても重い' },
  { id: 'lost', name: '迷っている社長', quote: '何がほしいのか、うまく言えなくて', early: [0, 0, 0], broken: -2, wanted: 10, goal: 34, hint: '本当にほしい仕事を出すと大きい' },
]

/** 担当。confidence: 自動のとき、間に合う見込みがこの割合以上なら約束する。 */
export const ROLES = [
  { role: 'ディレクター', name: '青木', habit: '見込みが高ければ約束する', confidence: 0.75, checks: false, jobs: [['予約ルールの整理', '社長', '予約の決まりは、もう紙にまとめてあるんだ'], ['店長インタビュー', '店長', '取材は苦手で、できれば載りたくないんです'], ['スタッフ向け手引き', 'スタッフ', '使い方は、見れば分かると思います']] },
  { role: 'デザイナー', name: '星野', habit: '半々なら、思いきって約束する', confidence: 0.5, checks: false, jobs: [['スマホ画面のデザイン', '店長', 'うちのお客さんは、ほとんどパソコンで見ますよ'], ['料理の写真撮影', '社長', '写真は先月、プロに撮ってもらったばかりだ'], ['ロゴの作り直し', '常連客', 'あのロゴ、昔から好きなんですよ']] },
  { role: 'エンジニア', name: '工藤', habit: '確かめてからでないと約束しない', confidence: 1, checks: true, jobs: [['ネット予約機能', '店長', '予約は電話のほうが、席を調整しやすいんです'], ['口コミの表示', '社長', '口コミは、よそのサイトで見てもらえばいい'], ['多言語の表示', 'スタッフ', '海外のお客さんは、ほとんど来ません']] },
  { role: 'ライター', name: '森', habit: '断れず、あぶなくても約束しがち', confidence: 0.3, checks: false, jobs: [['料理の紹介文', '店長', '料理は毎週変わるので、文章は載せられません'], ['シェフの物語', '常連客', 'シェフの話より、おいしければ十分です'], ['よくある質問', 'スタッフ', '同じ質問をされることは、あまりないです']] },
]

const key = (owner, job) => `${owner}-${job}`
const clone = (value) => JSON.parse(JSON.stringify(value))

function random(state) {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0
  return state.rng / 4294967296
}
function shuffle(state, list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random(state) * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 本音を聞く相手。1週目は右どなり、2週目は左どなりの担当の仕事。 */
export const clueOwner = (holder, week) => (week === 1 ? (holder + 1) % 4 : week === 2 ? (holder + 3) % 4 : null)
export const clueHolder = (owner, week) => (week === 1 ? (owner + 3) % 4 : week === 2 ? (owner + 1) % 4 : null)

export function createGame({ caseId, human = 0, seed }) {
  const state = {
    caseId, human, rng: seed >>> 0, week: 0, step: 'plan', meetingThisWeek: null,
    players: [], events: [], work: [], meetings: [], tells: [],
  }
  for (let i = 0; i < 5; i++) random(state)
  const deck = shuffle(state, Array(CONFIG.deckCopies).fill(CONFIG.deck).flat())
  state.players = ROLES.map((_, owner) => {
    const [wanted, ...unwanted] = shuffle(state, [0, 1, 2])
    return {
      wanted, unwanted, plan: null, days: 0, reply: null, result: null,
      jobs: [0, 1, 2].map((job) => ({ actual: deck[owner * 3 + job], progress: 0, thisWeek: 0, delivered: false, opened: false, checked: false })),
      /** 知っていること。clues: いらない仕事, numbers: 本当の日数。値は知った週。 */
      clues: {}, numbers: {},
    }
  })
  startWeek(state)
  return state
}

function startWeek(state) {
  state.week += 1
  state.step = 'plan'
  state.meetingThisWeek = null
  state.players.forEach((player, id) => {
    Object.assign(player, { days: CONFIG.daysPerWeek, plan: null, reply: null, result: null })
    for (const job of player.jobs) job.thisWeek = 0
    const owner = clueOwner(id, state.week)
    if (owner !== null) player.clues[key(owner, state.players[owner].unwanted[state.week - 1])] = state.week
  })
  state.players.forEach((_, id) => { if (id !== state.human) planBot(state, id) })
}

/** その仕事が今の進みで間に合う割合。知っていれば 0 か 1。 */
export function chance(progress, { number = null, atLeast = 2 } = {}) {
  if (number !== null) return progress >= number ? 1 : 0
  const rest = CONFIG.deck.filter((days) => days >= atLeast)
  return rest.filter((days) => days <= progress).length / rest.length
}
const chanceFor = (state, id, job) => chance(state.players[id].jobs[job].progress, { number: state.players[id].numbers[key(id, job)] ? state.players[id].jobs[job].actual : null })

function planBot(state, id) {
  const player = state.players[id]
  const open = [0, 1, 2].filter((job) => !player.jobs[job].delivered)
  const good = open.filter((job) => !player.clues[key(id, job)])
  const choices = shuffle(state, good.length ? good : open)
  // 続きのある仕事を優先し、同じなら前の予定を変えない
  choices.sort((a, b) => player.jobs[b].progress - player.jobs[a].progress || (b === player.plan) - (a === player.plan))
  player.plan = choices[0] ?? null
}

function spend(state, id, job, kind) {
  const player = state.players[id]
  player.days -= 1
  if (kind === 'check') {
    player.jobs[job].checked = true
    player.numbers[key(id, job)] = state.week
  } else {
    player.jobs[job].progress += 1
    player.jobs[job].thisWeek += 1
  }
}

/** ひと声。話す側だけが1日使い、相手の仕事について知っていることを伝える。 */
const news = (state, from, to) => (from === to ? [] : [0, 1, 2].filter((job) => state.players[from].clues[key(to, job)] && !state.players[to].clues[key(to, job)]))
function tell(state, from, to) {
  const items = news(state, from, to)
  state.players[from].days -= 1
  for (const job of items) state.players[to].clues[key(to, job)] = state.week
  const old = state.players[to].plan
  if (to !== state.human && items.includes(old)) planBot(state, to)
  state.tells.push({ week: state.week, from, to, jobs: items, change: state.players[to].plan === old ? null : { from: old, to: state.players[to].plan } })
}

function botsSpeakUp(state) {
  for (const from of [0, 1, 2, 3]) {
    if (from === state.human) continue
    for (const to of [0, 1, 2, 3]) {
      const { plan, clues } = state.players[to]
      if (to === from || plan === null || state.players[from].days < 1) continue
      if (state.players[from].clues[key(to, plan)] && !clues[key(to, plan)] && random(state) < CONFIG.speakUp) tell(state, from, to)
    }
  }
}

function workBot(state, id) {
  const player = state.players[id]
  const { confidence, checks } = ROLES[id]
  const job = player.plan
  if (job === null) return
  if (checks && player.days > 0 && !player.numbers[key(id, job)]) spend(state, id, job, 'check')
  while (player.days > 0 && chanceFor(state, id, job) < confidence) spend(state, id, job, 'make')
  const next = [0, 1, 2].find((other) => other !== job && !player.jobs[other].delivered && !player.clues[key(id, other)])
  while (player.days > 0 && next !== undefined && player.jobs[next].progress < 6) spend(state, id, next, 'make')
}

const replyBot = (state, id) => {
  const { plan } = state.players[id]
  return plan !== null && chanceFor(state, id, plan) >= ROLES[id].confidence ? plan : null
}

const canUse = (state, job) => {
  const target = state.players[state.human].jobs[job]
  return target && !target.delivered
}

export function applyAction(previous, action) {
  const state = clone(previous)
  const me = state.players[state.human]
  const wrongStep = { error: '今はその操作はできません。' }
  switch (action.type) {
    case 'DECLARE_PLAN': {
      if (state.step !== 'plan') return wrongStep
      if (!canUse(state, action.job)) return { error: 'その仕事は選べません。' }
      me.plan = action.job
      state.step = 'meet'
      return state
    }
    case 'TELL': {
      if (state.step !== 'meet') return wrongStep
      if (me.days < 1) return { error: '今週の日数は使いきりました。' }
      if (!state.players[action.to] || !news(state, state.human, action.to).length) return { error: 'その人に伝えることはありません。' }
      tell(state, state.human, action.to)
      return state
    }
    case 'HOLD_MEETING': {
      if (state.step !== 'meet') return wrongStep
      const guests = [...new Set(action.guests)].filter((id) => id !== state.human && state.players[id])
      if (guests.length) {
        if (me.days < 1) return { error: '打ち合わせに使う日数がありません。' }
        const members = [state.human, ...guests].sort()
        const before = members.map((id) => ({ clues: { ...state.players[id].clues }, numbers: { ...state.players[id].numbers } }))
        for (const id of members) {
          state.players[id].days -= 1
          for (const known of before) {
            for (const field of ['clues', 'numbers']) {
              for (const item of Object.keys(known[field])) state.players[id][field][item] ??= state.week
            }
          }
        }
        const lines = members.flatMap((speaker, index) =>
          ['clues', 'numbers'].flatMap((field) => Object.keys(before[index][field])
            .filter((item) => before.some((known) => !known[field][item]))
            .map((item) => ({ speaker, field, item, number: field === 'numbers' ? state.players[+item[0]].jobs[+item[2]].actual : null }))))
        state.meetingThisWeek = { members, lines, changes: [] }
        for (const id of guests) {
          const old = state.players[id].plan
          if (state.players[id].clues[key(id, old)]) planBot(state, id)
          if (state.players[id].plan !== old) state.meetingThisWeek.changes.push({ id, from: old, to: state.players[id].plan })
        }
        state.meetings.push({ week: state.week, members })
      }
      botsSpeakUp(state)
      state.step = 'work'
      return state
    }
    case 'MAKE': case 'CHECK': {
      if (state.step !== 'work') return wrongStep
      if (!canUse(state, action.job)) return { error: 'その仕事は選べません。' }
      if (me.days < 1) return { error: '今週の日数は使いきりました。' }
      if (action.type === 'CHECK' && me.numbers[key(state.human, action.job)]) return { error: 'もう確かめてあります。' }
      if (action.type === 'MAKE' && me.jobs[action.job].progress >= 6) return { error: '6日あれば必ず終わります。' }
      spend(state, state.human, action.job, action.type === 'CHECK' ? 'check' : 'make')
      return state
    }
    case 'TAKE_BACK': {
      if (state.step !== 'work' || !(me.jobs[action.job]?.thisWeek > 0)) return wrongStep
      me.days += 1
      me.jobs[action.job].progress -= 1
      me.jobs[action.job].thisWeek -= 1
      return state
    }
    case 'END_WORK': {
      if (state.step !== 'work') return wrongStep
      state.players.forEach((player, id) => {
        if (id !== state.human) workBot(state, id)
        player.jobs.forEach((job, index) => {
          if (job.thisWeek) state.work.push({ week: state.week, owner: id, job: index, days: job.thisWeek, ownerKnew: Boolean(player.clues[key(id, index)]), knewBefore: state.players.map((other) => Boolean(other.clues[key(id, index)])) })
        })
      })
      state.step = 'reply'
      return state
    }
    case 'REPLY': {
      if (state.step !== 'reply') return wrongStep
      if (action.job !== null && !canUse(state, action.job)) return { error: 'その仕事は約束できません。' }
      const rule = CASES.find((item) => item.id === state.caseId)
      state.players.forEach((player, id) => {
        player.reply = id === state.human ? action.job : replyBot(state, id)
        if (player.reply === null) {
          player.result = { kind: 'cannot', points: CONFIG.cannot[state.week - 1] }
        } else {
          const job = player.jobs[player.reply]
          job.opened = true
          state.players.forEach((other) => { other.numbers[key(id, player.reply)] ??= state.week })
          job.delivered = job.progress >= job.actual
          player.result = job.delivered
            ? { kind: 'kept', points: CONFIG.kept + rule.early[state.week - 1] }
            : { kind: 'broken', points: rule.broken }
        }
        state.events.push({ week: state.week, owner: id, job: player.reply, ...player.result })
      })
      state.step = 'result'
      return state
    }
    case 'NEXT_WEEK': {
      if (state.step !== 'result') return wrongStep
      if (state.week < CONFIG.weeks) startWeek(state)
      else {
        const rule = CASES.find((item) => item.id === state.caseId)
        state.players.forEach((player, id) => {
          if (player.jobs[player.wanted].delivered) state.events.push({ week: null, owner: id, job: player.wanted, kind: 'wanted', points: rule.wanted })
        })
        state.step = 'end'
      }
      return state
    }
    default: return wrongStep
  }
}

export const score = (state) => state.events.reduce((total, event) => total + event.points, 0)

/** そのプレイヤーが知ってよいことだけを返す。画面はこの結果だけを使う。 */
export function redactFor(state, id) {
  const viewer = state.players[id]
  const ended = state.step === 'end'
  const meeting = state.meetingThisWeek
  return {
    caseId: state.caseId, me: id, week: state.week, step: state.step, score: score(state),
    events: clone(state.events), meetings: clone(state.meetings),
    // ひと声は当事者だけが中身を知る
    tells: state.tells.map((item) => (ended || item.from === id || item.to === id ? clone(item) : { week: item.week, from: item.from, to: item.to })),
    meeting: meeting && meeting.members.includes(id) ? clone(meeting) : null,
    players: state.players.map((player, owner) => ({
      plan: player.plan, days: player.days, reply: player.reply, result: player.result,
      // 誰が誰の話を聞いたかは公開。中身は伏せる
      heardAbout: [1, 2].filter((week) => week <= state.week).map((week) => clueOwner(owner, week)),
      canTell: news(state, id, owner).length > 0,
      jobs: player.jobs.map((job, index) => ({
        progress: job.progress, thisWeek: job.thisWeek, delivered: job.delivered, opened: job.opened, checked: job.checked,
        number: ended || viewer.numbers[key(owner, index)] ? job.actual : null,
        unwanted: ended ? index !== player.wanted : Boolean(viewer.clues[key(owner, index)]),
        wanted: ended ? index === player.wanted : null,
      })),
    })),
  }
}

/** 終了後のふり返り。知っていたのに伝わらなかったことを、日数で示す。 */
export function review(state) {
  if (state.step !== 'end') return null
  const sum = (rows) => {
    const total = {}
    for (const row of rows) (total[key(row.owner, row.job)] ??= { owner: row.owner, job: row.job, days: 0, knowers: row.knewBefore.flatMap((knew, id) => (knew ? [id] : [])) }).days += row.days
    return Object.values(total)
  }
  const silent = state.work.filter((row) => !row.ownerKnew && row.knewBefore.some(Boolean))
  return {
    iKnew: sum(silent.filter((row) => row.owner !== state.human && row.knewBefore[state.human])),
    theyKnew: sum(silent.filter((row) => row.owner === state.human)),
    otherSilentDays: silent.filter((row) => row.owner !== state.human && !row.knewBefore[state.human]).reduce((total, row) => total + row.days, 0),
    meetingDays: state.meetings.reduce((total, meeting) => total + meeting.members.length, 0),
    tellDays: state.tells.length,
  }
}
