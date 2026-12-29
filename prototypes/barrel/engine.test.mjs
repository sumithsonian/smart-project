/* global structuredClone */
import test from 'node:test'
import assert from 'node:assert/strict'
import { CARDS, CASES, CONFIG, HAPPY_MAX, applyAction, boards, cardOf, createGame, current, holes, launchWeek, links, passed, rating, result, starts, upcoming } from './engine.js'

const play = (state, ...steps) => steps.reduce((s, [id, start]) => {
  const next = applyAction(s, id ? { type: 'PLACE', id, start: start - 1 } : { type: 'DECLINE' })
  assert.equal(next.error, undefined)
  return next
}, state)
/** 札を決めた状態から始める。 */
const table = (offers, queue = []) => ({ ...createGame({ seed: 1 }), offers, queue: [...queue, [], [], [], []].slice(0, CONFIG.rounds) })
const options = (s) => [...(s.step === 'week' ? [{ type: 'DECLINE' }] : []), ...current(s).flatMap((id) => starts(s, id).map((start) => ({ type: 'PLACE', id, start })))]

test('同じ種なら同じ案件になり、元の状態は変わらない', () => {
  const a = createGame({ seed: 3 })
  const copy = structuredClone(a)
  assert.deepEqual(a, createGame({ seed: 3 }))
  applyAction(a, { type: 'PLACE', id: a.offers[0], start: 0 })
  assert.deepEqual(a, copy)
})
test('形は3行で、一番早い仕事は始まりの週に置かれる', () => {
  for (const { shape } of CARDS) {
    assert.equal(shape.length, 3)
    assert.equal(Math.min(...shape.filter(Boolean).map(([at]) => at)), 0)
  }
})
test('評価は、一番低い板の高さになる', () => {
  const s = play(table(['booking', 'seats', 'photo']), ['booking', 1])
  assert.deepEqual(boards(s), { quality: CONFIG.quality, money: CONFIG.money - 6, time: CONFIG.deadline - 3 })
  assert.equal(rating(s), CONFIG.quality)
})
test('同じ色の別の要望がとなり合うと、1組につき1つ品質がのびる', () => {
  // ネット予約: デ1、エ2-3。お持ち帰り: デ4、エ4-5。エの3週と4週がとなり合う。
  const s = play(table(['booking', 'takeout', 'story']), ['booking', 1], ['takeout', 4])
  assert.equal(links(s).length, 1)
  assert.equal(boards(s).quality, CONFIG.quality + 1)
})
test('公開までの空きはお金を減らし、うめると戻る', () => {
  const s = play(table(['allphoto', 'line', 'story']), ['allphoto', 1])
  assert.equal(holes(s).length, 6)
  assert.equal(holes(play(s, ['line', 1])).length, 3)
  assert.equal(launchWeek(s), 3)
})
test('重なる所、期間の外、過ぎた週には置けない', () => {
  const s = play(table(['allphoto', 'line', 'photo']), ['allphoto', 1])
  assert.ok(applyAction(s, { type: 'PLACE', id: 'photo', start: 2 }).error)
  assert.ok(applyAction(s, { type: 'PLACE', id: 'line', start: CONFIG.weeks - 2 }).error)
  const later = play(createGame({ seed: CASES[0] }), ...firstThree(CASES[0]), [], [])
  assert.equal(passed(later), 2)
  for (const id of current(later)) assert.ok(applyAction(later, { type: 'PLACE', id, start: 1 }).error)
})
function firstThree(seed) {
  let s = createGame({ seed })
  const out = []
  while (s.step === 'promise') {
    const id = current(s)[0]
    const start = starts(s, id)[0]
    out.push([id, start + 1])
    s = applyAction(s, { type: 'PLACE', id, start })
  }
  return out
}
test('約束の間は断れず、約束がそろうと週が始まり、最後の週のあとに公開する', () => {
  const start = createGame({ seed: CASES[0] })
  assert.ok(applyAction(start, { type: 'DECLINE' }).error)
  let s = play(start, ...firstThree(CASES[0]))
  for (let week = 1; week <= CONFIG.rounds; week++) {
    assert.deepEqual([s.step, s.week], ['week', week])
    const next = upcoming(s)
    s = applyAction(s, { type: 'DECLINE' })
    if (week < CONFIG.rounds) assert.deepEqual(current(s), next)
  }
  assert.equal(s.step, 'end')
  assert.ok(applyAction(s, { type: 'DECLINE' }).error)
})
test('1つ受けると、同じ週の残りはもう選べない', () => {
  const s = play(createGame({ seed: CASES[0] }), ...firstThree(CASES[0]))
  const [id, ...rest] = current(s)
  const next = applyAction(s, { type: 'PLACE', id, start: starts(s, id)[0] })
  assert.deepEqual(next.declined, rest)
  assert.ok(applyAction(next, { type: 'PLACE', id: rest[0], start: 5 }).error)
})
test('どの案件にも目標に届く道があり、その場で一番よい手だけでは届かない', () => {
  const soft = (s) => { const p = Object.values(boards(s)).sort((a, b) => a - b); return p[0] * 100 + p[1] * 10 + Math.min(p[2], 8) }
  CASES.forEach((seed, i) => {
    let near = createGame({ seed })
    while (near.step !== 'end') near = options(near).map((a) => applyAction(near, a)).reduce((a, b) => (soft(b) > soft(a) ? b : a))
    assert.ok(rating(near) < CONFIG.goal, `案件${i + 1}`)
    // もう取り返せない形だけを捨てて、全部の道を調べる
    const alive = (s) => launchWeek(s) <= CONFIG.deadline - CONFIG.goal && holes(s).filter((c) => c % CONFIG.weeks < passed(s)).length <= CONFIG.money - CONFIG.goal
    let all = [createGame({ seed })]
    while (all.length && all[0].step !== 'end') {
      const seen = new Map()
      for (const s of all) for (const a of options(s)) { const n = applyAction(s, a); if (alive(n)) seen.set(n.cells.join(), n) }
      all = [...seen.values()]
    }
    const wins = all.filter((s) => rating(s) >= CONFIG.goal)
    assert.ok(wins.length, `案件${i + 1}`)
    assert.equal(Math.max(...wins.map((s) => Object.values(result(s).wishes).filter(Boolean).length)), HAPPY_MAX[i], `案件${i + 1}`)
  })
})
test('札の名前と種類がそろっている', () => {
  assert.equal(new Set(CARDS.map((c) => c.name)).size, CARDS.length)
  assert.ok(CARDS.length >= CONFIG.offers + CONFIG.rounds * CONFIG.perRound)
  assert.equal(cardOf('photo').kind, 'food')
})
