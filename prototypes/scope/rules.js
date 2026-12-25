/** 「全部は作れない」盤面の試し版。数値と判定だけを置く（画面に依存しない）。 */
export const EXTRA = 2

/** kind は担当の分野。value=満足、cost=予算、days=日数。must は外せない要望。 */
export const REQUESTS = [
  { id: 'booking', name: 'ネット予約', kind: 'tech', value: 5, cost: 4, days: 4, must: true },
  { id: 'seats', name: '席の空き表示', kind: 'tech', value: 3, cost: 3, days: 2 },
  { id: 'review', name: '口コミの表示', kind: 'tech', value: 2, cost: 1, days: 2 },
  { id: 'lang', name: '英語のページ', kind: 'tech', value: 3, cost: 2, days: 3 },
  { id: 'mobile', name: 'スマホで見やすく', kind: 'look', value: 4, cost: 3, days: 3, must: true },
  { id: 'photo', name: '料理の写真', kind: 'look', value: 4, cost: 4, days: 1 },
  { id: 'movie', name: '店内の動画', kind: 'look', value: 4, cost: 4, days: 3 },
  { id: 'logo', name: '新しいロゴ', kind: 'look', value: 2, cost: 2, days: 2 },
  { id: 'menu', name: 'メニュー紹介', kind: 'text', value: 3, cost: 1, days: 3 },
  { id: 'story', name: 'シェフの物語', kind: 'text', value: 2, cost: 1, days: 2 },
  { id: 'faq', name: 'よくある質問', kind: 'text', value: 2, cost: 1, days: 1 },
  { id: 'news', name: '季節のお知らせ', kind: 'text', value: 2, cost: 1, days: 2 },
]

/** 作り方。速い・安い・良いのうち、1つをあきらめる。 */
export const WAYS = {
  slow: { label: '速さ', effect: `+${EXTRA}日`, cost: 0, days: EXTRA, rough: 0 },
  costly: { label: '安さ', effect: `予算+${EXTRA}`, cost: EXTRA, days: 0, rough: 0 },
  rough: { label: '良さ', effect: '満足−1、粗い', cost: 0, days: 0, rough: 1 },
}

export const CLIENTS = [
  { id: 'money', name: 'お金がない小料理屋', quote: 'これ以上は、1円も出せないんです', budget: 17, days: 30, rough: 2, goal: 21 },
  { id: 'time', name: '開店が迫るビストロ', quote: '開店の日は、もう動かせません', budget: 30, days: 18, rough: 2, goal: 22 },
  { id: 'quality', name: '老舗のレストラン', quote: '安っぽいものは、うちの看板に出せない', budget: 25, days: 25, rough: 0, goal: 21 },
]

export const PEOPLE = [
  { role: 'ディレクター', name: '青木', goal: '予算を2残して、次の提案に回したい', done: (t) => t.budgetLeft >= 2 },
  { role: 'デザイナー', name: '星野', goal: '見た目の要望を3つ、粗くせずに作りたい', done: (t) => t.fine.look >= 3 },
  { role: 'エンジニア', name: '工藤', goal: '機能の要望を3つ、粗くせずに作りたい', done: (t) => t.fine.tech >= 3 },
  { role: 'ライター', name: '森', goal: '読み物の要望を3つ載せたい', done: (t) => t.all.text >= 3 },
]

/** picks は { 要望id: 作り方 }。 */
export function total(client, picks) {
  const t = { value: 0, cost: 0, days: 0, rough: 0, fine: { tech: 0, look: 0, text: 0 }, all: { tech: 0, look: 0, text: 0 } }
  for (const request of REQUESTS) {
    const way = WAYS[picks[request.id]]
    if (!way) continue
    t.value += request.value - way.rough
    t.cost += request.cost + way.cost
    t.days += request.days + way.days
    t.rough += way.rough
    t.all[request.kind] += 1
    if (!way.rough) t.fine[request.kind] += 1
  }
  t.budgetLeft = client.budget - t.cost
  t.daysLeft = client.days - t.days
  t.missing = REQUESTS.filter((request) => request.must && !picks[request.id])
  t.fits = t.budgetLeft >= 0 && t.daysLeft >= 0 && t.rough <= client.rough
  t.team = t.fits && !t.missing.length && t.value >= client.goal
  t.people = PEOPLE.map((person) => t.team && person.done(t))
  return t
}
