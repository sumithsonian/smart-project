/**
 * 「もう1つ、いいですか？」試作エンジン。UI・DOMに依存しない純粋関数だけを置く。
 * applyAction(state, action) は次の状態か { error } を返す。乱数は state.rng だけを使う。
 */
export const CONFIG = {
  weeks: 6,
  coins: 3,
  /** 初期要望の枚数。 */
  initial: 8,
  /** 約束した要件を外したときの喜び。 */
  brokenPromise: -1,
  /** 粗い仕事の数ごとの喜び（重なるほど目立つ）。 */
  rough: [0, -1, -3, -6, -10],
  goal: 34,
}

/** 担当。parts はこの順に、必要な週数を並べる。 */
export const ROLES = [
  { id: 'design', role: 'デザイナー', name: '星野' },
  { id: 'code', role: 'エンジニア', name: '工藤' },
  { id: 'write', role: 'ライター', name: '森' },
]

/** 初期要望。 */
export const FIRST = [
  { id: 'booking', name: 'ネット予約', parts: [1, 3, 0], joy: 6 },
  { id: 'mobile', name: 'スマホ対応', parts: [2, 1, 0], joy: 5 },
  { id: 'photo', name: '料理の写真', parts: [2, 0, 1], joy: 5 },
  { id: 'story', name: 'シェフの物語', parts: [0, 0, 2], joy: 3 },
  { id: 'seats', name: '空席の表示', parts: [1, 2, 0], joy: 4 },
  { id: 'menu', name: 'メニュー紹介', parts: [1, 0, 2], joy: 5 },
  { id: 'review', name: '口コミ', parts: [0, 1, 1], joy: 3 },
  { id: 'lang', name: '英語ページ', parts: [0, 1, 2], joy: 5 },
  { id: 'logo', name: '新しいロゴ', parts: [2, 0, 0], joy: 3 },
  { id: 'faq', name: 'よくある質問', parts: [0, 0, 1], joy: 1 },
]
/** 必ず初期要望に入るもの（追加要望や個人の目標につながる）。 */
const ALWAYS = ['booking', 'photo', 'story', 'mobile']

/** 追加の要望。needs があれば、その要望が計画か完成にあるときだけ意味がある。 */
export const LATER = [
  { id: 'movie', name: '厨房の動画', parts: [2, 0, 1], joy: 7, quote: '厨房の様子、動画で見せられないかな。絶対おいしそうに見えるよ' },
  { id: 'takeout', name: 'お持ち帰り注文', parts: [1, 2, 0], joy: 7, quote: 'お持ち帰りもネットで頼めたら、みんな喜ぶと思うんだ' },
  { id: 'tv', name: 'テレビ特集', parts: [1, 0, 2], joy: 7, quote: '来月、テレビの取材が来ることになった！特集ページ、作れる？' },
  { id: 'season', name: '季節のコース', parts: [1, 0, 1], joy: 3, quote: '春のコースを始めるんだ。サイトでも目立たせたいなあ' },
  { id: 'gift', name: 'ギフト券', parts: [1, 1, 0], joy: 3, quote: 'お食事券を贈りたいって、お客さんに言われてね' },
  { id: 'map', name: '行き方の地図', parts: [1, 0, 0], joy: 1, quote: '駅から迷う人が多くてさ。地図、あると助かるな' },
  { id: 'line', name: 'LINEで予約', parts: [0, 2, 0], joy: 5, needs: 'booking', quote: '予約、LINEでもできるようにならない？若い人はみんなLINEだって' },
  { id: 'party', name: '宴会の予約', parts: [0, 1, 1], joy: 3, needs: 'booking', quote: '予約のついでに、宴会の相談も受けられたら最高だね' },
  { id: 'allphoto', name: '全メニューの写真', parts: [2, 0, 0], joy: 4, needs: 'photo', quote: '写真、すごくいいね！いっそ全部の料理を撮ろうよ' },
  { id: 'voice', name: 'シェフの動画日記', parts: [1, 0, 1], joy: 3, needs: 'story', quote: 'シェフの話が好評でね。動画の日記も、どうだろう' },
]
const ALL = Object.fromEntries([...FIRST, ...LATER].map((card) => [card.id, card]))
export const cardOf = (id) => ALL[id]

/** 個人の目標。state（終了後）から、かなったかを決める。 */
export const WISHES = {
  design: [
    { id: 'fine', text: '写真か動画を、粗くせずに公開したい', done: (s) => ['photo', 'movie', 'allphoto'].some((id) => s.cards[id]?.status === 'done' && s.cards[id].way !== 'rough') },
    { id: 'pride', text: '粗い仕事を、1つも世に出したくない', done: (s) => !list(s, 'done').some((card) => card.way === 'rough') },
  ],
  code: [
    { id: 'waste', text: '作りかけを、一度も捨てたくない', done: (s) => s.wasted.every((row) => row.every((id) => !id)) },
    { id: 'study', text: '1週は手を空けて、勉強したい', done: (s) => s.done[1].includes(null) },
  ],
  write: [
    { id: 'story', text: 'シェフの物語を、必ずのせたい', done: (s) => s.cards.story?.status === 'done' },
    { id: 'promise', text: '約束を、1つも破りたくない', done: (s) => !s.broken },
  ],
  direct: [
    { id: 'coin', text: '外注のコインを1枚残したい', done: (s) => s.coins >= 1 },
    { id: 'extra', text: 'あとから来た要望を、3つかなえたい', done: (s) => list(s, 'done').filter((card) => !card.promised).length >= 3 },
  ],
}

const clone = (value) => JSON.parse(JSON.stringify(value))
function random(state) {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0
  return state.rng / 4294967296
}
function shuffle(state, items) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random(state) * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
function list(state, status) {
  return state.order.map((id) => state.cards[id]).filter((card) => card.status === status)
}
export const planned = (state) => list(state, 'plan')
export const finished = (state) => list(state, 'done')

export function createGame({ seed }) {
  const state = {
    rng: seed >>> 0, step: 'define', week: 0, coins: CONFIG.coins, broken: 0,
    first: [], request: null, answer: null, seen: [],
    /** order は作る順。cards は計画に入ったことがある要望。 */
    order: [], cards: {},
    /** done[担当][週] は、その週に作ったもの。wasted は、そのうち捨てたもの。 */
    done: ROLES.map(() => []), wasted: ROLES.map(() => []),
    wishes: {},
  }
  for (let i = 0; i < 5; i++) random(state)
  const others = shuffle(state, FIRST.map((card) => card.id).filter((id) => !ALWAYS.includes(id)))
  const chosen = [...ALWAYS, ...others.slice(0, CONFIG.initial - ALWAYS.length)]
  state.first = FIRST.map((card) => card.id).filter((id) => chosen.includes(id))
  for (const role of Object.keys(WISHES)) state.wishes[role] = random(state) < 0.5 ? 0 : 1
  return state
}

export const weeksLeft = (state) => CONFIG.weeks - Math.max(0, state.week - 1)
/** 担当ごとに、はみ出している週数。 */
export function overflow(state) {
  return ROLES.map((_, role) => Math.max(0, planned(state).reduce((sum, card) => sum + card.left[role], 0) - weeksLeft(state)))
}
const fits = (state) => overflow(state).every((weeks) => weeks === 0)

function addCard(state, id, promised) {
  state.cards[id] = { id, promised, status: 'plan', way: null, left: [...cardOf(id).parts], worked: [0, 0, 0] }
  state.order = [...state.order.filter((other) => other !== id), id]
}
const supported = (state, id) => {
  const { needs } = cardOf(id)
  return !needs || ['plan', 'done'].includes(state.cards[needs]?.status)
}

/** 粗く作る、外注する、のどちらも、いちばん長く残っている担当の仕事を1週減らす。 */
export function shortenRole(card, way) {
  const min = way === 'rough' ? 2 : 1
  const best = Math.max(...card.left)
  // 粗く作るときは、作業をまるごと消すことはできない
  const role = card.left.indexOf(best)
  return best > 0 && best + card.worked[role] >= min ? role : null
}

export function joyParts(state) {
  const cards = [...finished(state), ...planned(state)]
  const roughCount = cards.filter((card) => card.way === 'rough').length
  return {
    made: finished(state).reduce((sum, card) => sum + cardOf(card.id).joy, 0),
    coming: planned(state).reduce((sum, card) => sum + cardOf(card.id).joy, 0),
    rough: CONFIG.rough[Math.min(roughCount, CONFIG.rough.length - 1)],
    broken: state.broken ? state.broken * CONFIG.brokenPromise : 0,
  }
}
export const joy = (state) => Object.values(joyParts(state)).reduce((sum, value) => sum + value, 0)

function drop(state, id) {
  const card = state.cards[id]
  card.status = 'dropped'
  if (card.promised) state.broken += 1
  state.done.forEach((weeks, role) => weeks.forEach((made, week) => { if (made === id) state.wasted[role][week] = id }))
  // 土台がなくなった追加要望も、一緒に外れる
  for (const other of planned(state)) if (cardOf(other.id).needs === id) drop(state, other.id)
}

function drawRequest(state) {
  state.answer = null
  const room = weeksLeft(state)
  const options = LATER.filter((card) => !state.seen.includes(card.id) && supported(state, card.id) && Math.max(...card.parts) <= room)
  state.request = options.length && state.week < CONFIG.weeks ? shuffle(state, options)[0].id : null
  if (state.request) state.seen.push(state.request)
}

export function applyAction(previous, action) {
  const state = clone(previous)
  const wrong = { error: '今はその操作はできません。' }
  const card = state.cards[action.id]
  switch (action.type) {
    case 'TOGGLE_FIRST': {
      if (state.step !== 'define' || !state.first.includes(action.id)) return wrong
      if (card) {
        delete state.cards[action.id]
        state.order = state.order.filter((id) => id !== action.id)
      } else addCard(state, action.id, true)
      return state
    }
    case 'PROMISE': {
      if (state.step !== 'define') return wrong
      if (!state.order.length) return { error: '要件を1つは選んでください。' }
      if (!fits(state)) return { error: '予定表からはみ出しています。' }
      state.step = 'week'
      state.week = 1
      drawRequest(state)
      return state
    }
    case 'ACCEPT': {
      if (state.step !== 'week' || !state.request || state.answer) return wrong
      if (!supported(state, state.request)) return { error: '元になる要望が、もう計画にありません。' }
      addCard(state, state.request, false)
      state.answer = 'accept'
      return state
    }
    case 'DECLINE': {
      if (state.step !== 'week' || !state.request || state.answer) return wrong
      state.answer = 'decline'
      return state
    }
    case 'FIRST': {
      if (card?.status !== 'plan') return wrong
      state.order = [action.id, ...state.order.filter((id) => id !== action.id)]
      return state
    }
    case 'SHORTEN': {
      if (state.step !== 'week' || card?.status !== 'plan' || card.way || !['rough', 'coin'].includes(action.way)) return wrong
      const role = shortenRole(card, action.way)
      if (role === null) return { error: 'これ以上は短くできません。' }
      if (action.way === 'coin') {
        if (state.coins < 1) return { error: 'コインがありません。' }
        state.coins -= 1
      }
      card.way = action.way
      card.left[role] -= 1
      if (card.left.every((weeks) => weeks === 0)) card.status = 'done'
      return state
    }
    case 'DROP': {
      if (state.step !== 'week' || card?.status !== 'plan') return wrong
      drop(state, action.id)
      return state
    }
    case 'NEXT_WEEK': {
      if (state.step !== 'week') return wrong
      if (state.request && !state.answer) return { error: '先に、お客さんに返事をしてください。' }
      if (!fits(state)) return { error: '予定表からはみ出しています。' }
      ROLES.forEach((_, role) => {
        const next = planned(state).find((item) => item.left[role] > 0)
        state.done[role].push(next?.id ?? null)
        state.wasted[role].push(null)
        if (next) { next.left[role] -= 1; next.worked[role] += 1 }
      })
      for (const item of planned(state)) if (item.left.every((weeks) => weeks === 0)) item.status = 'done'
      if (state.week === CONFIG.weeks) {
        state.step = 'end'
        state.request = null
      } else {
        state.week += 1
        drawRequest(state)
      }
      return state
    }
    default: return wrong
  }
}

/** 終了後の結果。個人の目標は、チームが目標に届いたときだけかなう。 */
export function result(state) {
  if (state.step !== 'end') return null
  const team = joy(state) >= CONFIG.goal
  return {
    team,
    wishes: Object.fromEntries(Object.entries(WISHES).map(([role, options]) => {
      const met = options[state.wishes[role]].done(state)
      return [role, { met, done: team && met }]
    })),
  }
}
