/* global structuredClone */
/**
 * 「いちばん低い板」試作エンジン。UI・DOMに依存しない純粋関数だけを置く。
 * applyAction(state, action) は次の状態か { error } を返す。乱数は state.rng だけを使う。
 */
export const CONFIG = {
  /** 予定表の週の数。 */
  weeks: 9,
  /** 初めの要望の枚数と、そのうち約束する枚数。 */
  offers: 5,
  promise: 3,
  /** 追加の要望が届く回数と、1回の枚数。 */
  rounds: 4,
  perRound: 3,
  /** 品質の板は quality から始まり、つながりごとに1増える。 */
  quality: 1,
  /** お金の板は money から始まり、公開までの空きごとに1減る。 */
  money: 8,
  /** 納期の板は deadline から、公開する週の数だけ減る。 */
  deadline: 12,
  goal: 5,
}

/**
 * 案件ごとの種。自動プレイで選んだもの。どれも、その場で一番よく見える手だけを選ぶ遊び方では
 * 目標に届かず、先を読めば届く。
 */
export const CASES = [16, 71, 13, 63, 27, 58, 45, 20]
/** 案件ごとの、桶を目標まで満たしたうえでかなえられる個人の目標の数。全部の道を調べた値。 */
export const HAPPY_MAX = [3, 3, 3, 3, 2, 2, 2, 3]

/** 担当。形の行は、この順に並ぶ。 */
export const ROLES = [
  { id: 'design', short: 'デ', role: 'デザイナー' },
  { id: 'code', short: 'エ', role: 'エンジニア' },
  { id: 'write', short: 'ラ', role: 'ライター' },
]
export const KINDS = { book: '予約', food: '料理', tale: '物語' }

/** 要望。shape は担当ごとの [始まりのずれ, 週数]。その担当の仕事がなければ null。 */
export const CARDS = [
  { id: 'booking', kind: 'book', name: 'ネット予約', shape: [[0, 1], [1, 2], null], quote: '電話に出られない時も、予約を受けたいんだ' },
  { id: 'seats', kind: 'book', name: '空席の表', shape: [null, [0, 2], [2, 1]], quote: 'いま空いてるか、ひと目で分からないかな' },
  { id: 'days', kind: 'book', name: '営業日の表', shape: [null, [1, 1], [0, 2]], quote: '休みの日に来ちゃう人が多くてさ' },
  { id: 'line', kind: 'book', name: 'LINE予約', shape: [null, [0, 3], null], quote: '若い人はみんなLINEだって。LINEで予約できない？' },
  { id: 'party', kind: 'book', name: '宴会の相談', shape: [[0, 1], [1, 1], [2, 1]], quote: '宴会の相談も、サイトで受けられたら最高だね' },
  { id: 'takeout', kind: 'book', name: 'お持ち帰り', shape: [[0, 1], [0, 2], null], quote: 'お持ち帰りもネットで頼めたら、喜ばれると思うんだ' },
  { id: 'chat', kind: 'book', name: 'チャット', shape: [null, [0, 1], [1, 2]], quote: '質問にすぐ答えるチャット、うちにも置ける？' },
  { id: 'photo', kind: 'food', name: '料理の写真', shape: [[0, 2], null, [1, 1]], quote: 'うちの料理、写真で見たら絶対食べたくなるよ' },
  { id: 'menu', kind: 'food', name: 'メニュー表', shape: [[1, 2], null, [0, 1]], quote: 'メニューは全部のせたいなあ' },
  { id: 'drink', kind: 'food', name: 'お酒の紹介', shape: [[0, 1], null, [1, 2]], quote: 'お酒にもこだわってるんだ。伝えたいな' },
  { id: 'movie', kind: 'food', name: '厨房の動画', shape: [[0, 2], [2, 1], null], quote: '厨房の動画、のせられないかな。絶対おいしそうだよ' },
  { id: 'allphoto', kind: 'food', name: '全品の写真', shape: [[0, 3], null, null], quote: 'いっそ、全部の料理を写真で見せようよ' },
  { id: 'season', kind: 'food', name: '季節コース', shape: [[0, 1], [1, 1], [0, 1]], quote: '春のコースを始めるんだ。サイトでも目立たせたいなあ' },
  { id: 'order', kind: 'food', name: 'おすすめ順', shape: [[2, 1], [0, 2], null], quote: '人気の順に並べ替えられたら、迷わないよね' },
  { id: 'story', kind: 'tale', name: 'シェフの話', shape: [null, null, [0, 2]], quote: 'この店を始めた話、聞いてくれるかい' },
  { id: 'logo', kind: 'tale', name: '新しいロゴ', shape: [[0, 2], null, [2, 1]], quote: 'そろそろ、ロゴも新しくしたいんだ' },
  { id: 'room', kind: 'tale', name: '店内めぐり', shape: [[0, 1], [1, 2], null], quote: '店の中を歩いてるみたいに見せたいんだよ' },
  { id: 'tv', kind: 'tale', name: 'テレビ特集', shape: [[1, 1], null, [0, 2]], quote: 'テレビの取材が来ることになった！特集ページ、作れる？' },
  { id: 'voice', kind: 'tale', name: '動画の日記', shape: [[1, 1], [0, 1], [1, 1]], quote: '動画で日記をつけてみたいんだ。どうだろう' },
  { id: 'farm', kind: 'tale', name: '生産者紹介', shape: [[0, 1], [2, 1], [1, 1]], quote: '野菜を作ってくれる人たちも、紹介したいな' },
  { id: 'review', kind: 'tale', name: '常連の声', shape: [null, [0, 1], [1, 2]], quote: '常連さんの言葉がうれしくてね。のせたいんだ' },
]
const BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]))
export const cardOf = (id) => BY_ID[id]

const lane = (state, row) => state.cells.slice(row * CONFIG.weeks, (row + 1) * CONFIG.weeks)
/** 個人の目標。公開したあとの予定表だけで決まる。 */
export const WISHES = {
  design: [
    { id: 'focus', text: '同じ色を、続けて作りたい', done: (s) => lane(s, 0).some((id, w, row) => id && row[w + 1] && id !== row[w + 1] && cardOf(id).kind === cardOf(row[w + 1]).kind) },
    { id: 'rest', text: '公開の週は、手を空けたい', done: (s) => !lane(s, 0)[launchWeek(s) - 1] },
  ],
  code: [
    { id: 'study', text: '1週は手を空けて、勉強したい', done: (s) => lane(s, 1).slice(0, launchWeek(s)).includes(null) },
    { id: 'three', text: '3色ぜんぶを作りたい', done: (s) => new Set(lane(s, 1).filter(Boolean).map((id) => cardOf(id).kind)).size === 3 },
  ],
  write: [
    { id: 'early', text: '1週目から、働きたい', done: (s) => Boolean(lane(s, 2)[0]) },
    { id: 'tale', text: '物語を、2つ書きたい', done: (s) => new Set(lane(s, 2).filter((id) => id && cardOf(id).kind === 'tale')).size >= 2 },
  ],
}

function random(state) {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0
  return state.rng / 4294967296
}
export function createGame({ seed }) {
  const state = {
    rng: Math.imul(seed, 2654435761) >>> 0,
    /** promise: 約束する / week: 届いた要望に答える / end: 公開した */
    step: 'promise', week: 0,
    offers: [], queue: [],
    /** cells[担当 * 週の数 + 週] は、そこで作る要望の id。 */
    cells: Array(ROLES.length * CONFIG.weeks).fill(null),
    placed: [], declined: [], wishes: {},
  }
  for (let i = 0; i < 9; i++) random(state)
  const deck = CARDS.map((card) => card.id)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random(state) * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  state.offers = deck.splice(0, CONFIG.offers)
  state.queue = Array.from({ length: CONFIG.rounds }, () => deck.splice(0, CONFIG.perRound))
  for (const [role, options] of Object.entries(WISHES)) state.wishes[role] = Math.floor(random(state) * options.length)
  return state
}

/** いま選べる要望と、来週届く要望。 */
export const current = (state) => (state.step === 'promise' ? state.offers.filter((id) => !state.placed.includes(id)) : state.step === 'week' ? state.queue[state.week - 1] : [])
export const upcoming = (state) => (state.step === 'end' ? [] : state.queue[state.week] ?? [])
/** もう過ぎた週の数。ここには置けない。 */
export const passed = (state) => Math.max(0, state.week - 1)

/** その週から始めたときに使うマス。置けなければ null。 */
export function cellsAt(state, id, start) {
  if (start < passed(state)) return null
  const out = []
  for (const [row, part] of cardOf(id).shape.entries()) {
    if (!part) continue
    for (let i = 0; i < part[1]; i++) {
      const week = start + part[0] + i
      const cell = row * CONFIG.weeks + week
      if (week >= CONFIG.weeks || state.cells[cell]) return null
      out.push(cell)
    }
  }
  return out
}
export const starts = (state, id) => Array.from({ length: CONFIG.weeks }, (_, i) => i).filter((start) => cellsAt(state, id, start))

export function launchWeek(state) {
  let last = 0
  state.cells.forEach((id, cell) => { if (id) last = Math.max(last, (cell % CONFIG.weeks) + 1) })
  return last
}
/** 同じ種類の、別の要望どうしがとなり合う所。1組につき1つ。 */
export function links(state) {
  const found = new Map()
  state.cells.forEach((id, cell) => {
    if (!id) return
    const week = cell % CONFIG.weeks
    for (const next of [week + 1 < CONFIG.weeks ? cell + 1 : -1, cell + CONFIG.weeks]) {
      const other = state.cells[next]
      if (!other || other === id || cardOf(other).kind !== cardOf(id).kind) continue
      const key = [id, other].sort().join('+')
      if (!found.has(key)) found.set(key, [cell, next])
    }
  })
  return [...found.values()]
}
/** 公開までの間に、手が空いているマス。 */
export function holes(state) {
  const last = launchWeek(state)
  return state.cells.flatMap((id, cell) => (!id && cell % CONFIG.weeks < last ? [cell] : []))
}
export function boards(state) {
  return {
    quality: CONFIG.quality + links(state).length,
    money: Math.max(0, CONFIG.money - holes(state).length),
    time: Math.max(0, CONFIG.deadline - Math.max(launchWeek(state), 1)),
  }
}
/** 評価は、一番低い板の高さ。桶の水は、そこまでしかたまらない。 */
export const rating = (state) => Math.min(...Object.values(boards(state)))

function nextWeek(state) {
  if (state.week === CONFIG.rounds) state.step = 'end'
  else { state.step = 'week'; state.week += 1 }
  return state
}
export function applyAction(previous, action) {
  const state = structuredClone(previous)
  if (state.step === 'end') return { error: 'もう公開しました。' }
  if (action.type === 'PLACE') {
    if (!current(state).includes(action.id)) return { error: 'いまは選べない要望です。' }
    const cells = cellsAt(state, action.id, action.start)
    if (!cells) return { error: 'そこには入りません。' }
    for (const cell of cells) state.cells[cell] = action.id
    if (state.step === 'week') state.declined.push(...current(state).filter((id) => id !== action.id))
    state.placed.push(action.id)
    return state.step === 'week' || state.placed.length === CONFIG.promise ? nextWeek(state) : state
  }
  if (action.type === 'DECLINE') {
    if (state.step !== 'week') return { error: `初めに、${CONFIG.promise}つ約束してください。` }
    state.declined.push(...current(state))
    return nextWeek(state)
  }
  return { error: '知らない操作です。' }
}
export function result(state) {
  if (state.step !== 'end') return null
  return {
    rating: rating(state),
    wishes: Object.fromEntries(Object.entries(WISHES).map(([role, options]) => [role, options[state.wishes[role]].done(state)])),
  }
}
