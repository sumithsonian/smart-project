/**
 * 「もう1つ、いいですか？」試作エンジン。UI・DOMに依存しない純粋関数だけを置く。
 * applyAction(state, action) は次の状態か { error } を返す。乱数は state.rng だけを使う。
 */
export const CONFIG = {
  weeks: 6,
  coins: 3,
  /** 同じ種類が setSize 枚そろうと、setJoy の喜びが加わる。 */
  setSize: 3,
  setJoy: 12,
  /** 何週先まで、要望の中身が分かるか。それより先は種類だけ分かる。 */
  ahead: 2,
  /** 約束した要件を外したときの喜び。 */
  brokenPromise: -1,
  /** 粗い仕事の数ごとの喜び（重なるほど目立つ）。 */
  rough: [0, -3, -7, -12, -18, -25, -33, -42, -52],
  goal: 39,
}

/**
 * 案件ごとの種。自動プレイで選んだもの。どれも、目先の喜びだけで選ぶ遊び方や、
 * 種類を決めて集めるだけの遊び方では目標に届かず、先を読む遊び方なら届く。
 */
export const CASES = [394, 358, 353, 286, 360, 86, 283, 276, 267, 59]

/** 担当。parts はこの順に、必要な週数を並べる。 */
export const ROLES = [
  { id: 'design', short: 'デ', role: 'デザイナー', name: '星野' },
  { id: 'code', short: 'エ', role: 'エンジニア', name: '工藤' },
  { id: 'write', short: 'ラ', role: 'ライター', name: '森' },
]

/** 種類。同じ種類が setSize 枚そろって公開されると、setJoy の喜びが加わる。 */
export const KINDS = {
  book: '予約',
  food: '料理',
  tale: '物語',
  help: '案内',
}

/** 初めの要望。種類ごとに2つずつ選ばれる。 */
export const FIRST = [
  { id: 'booking', kind: 'book', name: 'ネット予約', parts: [1, 3, 0], joy: 3 },
  { id: 'seats', kind: 'book', name: '空席の表', parts: [1, 2, 0], joy: 2 },
  { id: 'days', kind: 'book', name: '営業日の表', parts: [0, 1, 1], joy: 1 },
  { id: 'photo', kind: 'food', name: '料理の写真', parts: [2, 0, 1], joy: 3 },
  { id: 'menu', kind: 'food', name: 'メニュー表', parts: [1, 0, 2], joy: 2 },
  { id: 'drink', kind: 'food', name: 'お酒の紹介', parts: [1, 0, 1], joy: 1 },
  { id: 'story', kind: 'tale', name: 'シェフの話', parts: [0, 0, 2], joy: 1 },
  { id: 'logo', kind: 'tale', name: '新しいロゴ', parts: [3, 0, 0], joy: 2 },
  { id: 'room', kind: 'tale', name: '店内めぐり', parts: [2, 1, 0], joy: 2 },
  { id: 'mobile', kind: 'help', name: 'スマホ対応', parts: [1, 2, 0], joy: 3 },
  { id: 'lang', kind: 'help', name: '英語ページ', parts: [0, 1, 2], joy: 2 },
  { id: 'faq', kind: 'help', name: 'Q&A', parts: [0, 1, 1], joy: 1 },
]

/** 追加の要望。5週目に届いても作れるよう、1人あたり2週まで。 */
export const LATER = [
  { id: 'line', kind: 'book', name: 'LINE予約', parts: [0, 2, 1], joy: 2, quote: '若い人はみんなLINEだって。LINEで予約できない？' },
  { id: 'party', kind: 'book', name: '宴会の相談', parts: [1, 1, 1], joy: 2, quote: '宴会の相談も、サイトで受けられたら最高だね' },
  { id: 'takeout', kind: 'book', name: 'お持ち帰り', parts: [1, 2, 0], joy: 3, quote: 'お持ち帰りもネットで頼めたら、喜ばれると思うんだ' },
  { id: 'movie', kind: 'food', name: '厨房の動画', parts: [2, 1, 0], joy: 3, quote: '厨房の動画、のせられないかな。絶対おいしそうだよ' },
  { id: 'allphoto', kind: 'food', name: '全品の写真', parts: [2, 0, 1], joy: 2, quote: 'いっそ、全部の料理を写真で見せようよ' },
  { id: 'season', kind: 'food', name: '季節コース', parts: [1, 0, 1], joy: 1, quote: '春のコースを始めるんだ。サイトでも目立たせたいなあ' },
  { id: 'tv', kind: 'tale', name: 'テレビ特集', parts: [1, 0, 2], joy: 3, quote: 'テレビの取材が来ることになった！特集ページ、作れる？' },
  { id: 'voice', kind: 'tale', name: '動画の日記', parts: [1, 1, 1], joy: 2, quote: '動画で日記をつけてみたいんだ。どうだろう' },
  { id: 'letter', kind: 'tale', name: '生産者紹介', parts: [0, 1, 2], joy: 2, quote: '野菜を作ってくれる人たちも、紹介したいな' },
  { id: 'map', kind: 'help', name: '行き方地図', parts: [2, 0, 0], joy: 1, quote: '駅から迷う人が多くてさ。地図、あると助かるな' },
  { id: 'kids', kind: 'help', name: '子ども連れ', parts: [1, 0, 1], joy: 1, quote: '子ども連れでも大丈夫って、伝えられないかな' },
  { id: 'chat', kind: 'help', name: 'チャット', parts: [0, 2, 1], joy: 3, quote: '質問にすぐ答えるチャット、うちにも置ける？' },
]
const ALL = Object.fromEntries([...FIRST, ...LATER].map((card) => [card.id, card]))
export const cardOf = (id) => ALL[id]

/** 個人の目標。state（終了後）から、かなったかを決める。 */
export const WISHES = {
  design: [
    { id: 'food', text: '料理の札を、粗くせず2つ出したい', done: (s) => list(s, 'done').filter((card) => cardOf(card.id).kind === 'food' && card.way !== 'rough').length >= 2 },
    { id: 'pride', text: '粗い仕事を、1つも出したくない', done: (s) => !list(s, 'done').some((card) => card.way === 'rough') },
  ],
  code: [
    { id: 'waste', text: '作りかけを、捨てたくない', done: (s) => s.wasted.every((row) => row.every((id) => !id)) },
    { id: 'study', text: '1週は手を空けて、勉強したい', done: (s) => s.done[1].includes(null) },
  ],
  write: [
    { id: 'tale', text: '物語の札を、2つ出したい', done: (s) => list(s, 'done').filter((card) => cardOf(card.id).kind === 'tale').length >= 2 },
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
    /** queue[i] は、i+1週目に届く要望。画面に出してよい範囲は forecast で決まる。 */
    queue: [],
    /** order は作る順。cards は計画に入ったことがある要望。 */
    order: [], cards: {},
    /** done[担当][週] は、その週に作ったもの。wasted は、そのうち捨てたもの。 */
    done: ROLES.map(() => []), wasted: ROLES.map(() => []),
    wishes: {},
  }
  for (let i = 0; i < 5; i++) random(state)
  const chosen = Object.keys(KINDS).flatMap((kind) => shuffle(state, FIRST.filter((card) => card.kind === kind)).slice(0, 2).map((card) => card.id))
  state.first = FIRST.map((card) => card.id).filter((id) => chosen.includes(id))
  // 同じ種類は2つまで届く
  for (const card of shuffle(state, LATER)) {
    if (state.queue.length < CONFIG.weeks - 1 && state.queue.filter((id) => cardOf(id).kind === card.kind).length < 2) state.queue.push(card.id)
  }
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
/**
 * その担当の仕事を1週短くできるか。外注は1週の仕事もまるごと任せられる。
 * 粗く作るときは作業をなくせないので、2週以上の仕事だけ。
 */
export function canShorten(card, way, role) {
  return card.left[role] > 0 && (way === 'coin' || card.left[role] + card.worked[role] >= 2)
}

/** 種類ごとの枚数（予定も含む）。 */
export function setCounts(cards) {
  return Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, cards.filter((card) => cardOf(card.id).kind === kind).length]))
}
export function joyParts(state) {
  const cards = [...finished(state), ...planned(state)]
  const roughCount = cards.filter((card) => card.way === 'rough').length
  return {
    made: finished(state).reduce((sum, card) => sum + cardOf(card.id).joy, 0),
    coming: planned(state).reduce((sum, card) => sum + cardOf(card.id).joy, 0),
    sets: Object.values(setCounts(cards)).filter((count) => count >= CONFIG.setSize).length * CONFIG.setJoy,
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
}

function drawRequest(state) {
  state.answer = null
  state.request = state.queue[state.week - 1] ?? null
  if (state.request) state.seen.push(state.request)
}

/** これから届く要望。近いものは中身まで、遠いものは種類だけ分かる。 */
export function forecast(state) {
  return state.queue.map((id, i) => ({ week: i + 1, id, kind: cardOf(id).kind }))
    .filter((item) => item.week > state.week)
    .map((item) => (item.week <= state.week + CONFIG.ahead ? item : { ...item, id: null }))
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
      if (!canShorten(card, action.way, action.role)) return { error: 'これ以上は短くできません。' }
      if (action.way === 'coin') {
        if (state.coins < 1) return { error: 'コインがありません。' }
        state.coins -= 1
      }
      card.way = action.way
      card.left[action.role] -= 1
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
