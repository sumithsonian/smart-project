import test from 'node:test'
import assert from 'node:assert/strict'
import { CASES, CONFIG, KINDS, applyAction, cardOf, createGame, forecast, joy, joyParts, overflow, planned, result, weeksLeft } from './engine.js'

const act = (state, type, rest = {}) => {
  const next = applyAction(state, { type, ...rest })
  assert.equal(next.error, undefined)
  return next
}
/** 指定した札が初めの要望にそろう案件を探して、約束まで進める。 */
const seedFor = (ids) => { for (let seed = 1; ; seed++) if (ids.every((id) => createGame({ seed }).first.includes(id))) return seed }
const promised = (ids, seed = seedFor(ids)) => act(ids.reduce((s, id) => act(s, 'TOGGLE_FIRST', { id }), createGame({ seed })), 'PROMISE')
const week = (state) => act(state.request && !state.answer ? act(state, 'DECLINE') : state, 'NEXT_WEEK')

test('同じ種なら同じ流れになり、元の状態は変わらない', () => {
  const first = createGame({ seed: 9 })
  const before = JSON.stringify(first)
  let a = promised(createGame({ seed: 9 }).first.slice(0, 2), 9)
  let b = promised(createGame({ seed: 9 }).first.slice(0, 2), 9)
  while (a.step !== 'end') { a = week(a); b = week(b) }
  assert.deepEqual(a, b)
  act(first, 'TOGGLE_FIRST', { id: first.first[0] })
  assert.equal(JSON.stringify(first), before)
})
test('はみ出したままでは約束できない', () => {
  let state = createGame({ seed: 5 })
  for (const id of state.first) state = act(state, 'TOGGLE_FIRST', { id })
  assert.ok(overflow(state).some((n) => n > 0))
  assert.ok(applyAction(state, { type: 'PROMISE' }).error)
})
test('返事をするまで週を進められない', () => {
  const state = promised(['booking'])
  assert.ok(state.request)
  assert.ok(applyAction(state, { type: 'NEXT_WEEK' }).error)
})
test('予定に収まれば、6週で必ず全部完成する', () => {
  let state = promised(['booking', 'photo', 'story'])
  while (state.step !== 'end') state = week(state)
  assert.equal(planned(state).length, 0)
  assert.equal(joyParts(state).broken, 0)
  assert.ok(state.done.every((row) => row.length === CONFIG.weeks))
})
test('約束を外すと喜びが減り、使った週がむだになる', () => {
  const state = act(week(promised(['booking', 'photo'])), 'DROP', { id: 'booking' })
  assert.equal(state.broken, 1)
  assert.equal(joyParts(state).broken, CONFIG.brokenPromise)
  assert.ok(state.wasted.flat().includes('booking'))
})
test('外注はコイン1枚、粗さは喜びで、それぞれ1週短くする。1つの仕事に1回だけ', () => {
  const start = promised(['booking', 'photo'])
  const coin = act(start, 'SHORTEN', { id: 'booking', way: 'coin', role: 1 })
  assert.equal(coin.coins, CONFIG.coins - 1)
  assert.deepEqual(coin.cards.booking.left, [1, 2, 0])
  assert.equal(joy(coin), joy(start))
  assert.ok(applyAction(coin, { type: 'SHORTEN', id: 'booking', way: 'rough', role: 1 }).error)
  assert.ok(applyAction(start, { type: 'SHORTEN', id: 'booking', way: 'rough', role: 0 }).error)
  assert.equal(joy(act(start, 'SHORTEN', { id: 'booking', way: 'rough', role: 1 })), joy(start) + CONFIG.rough[1])
})
test('追加の要望は残り週数に収まり、同じ種類は2つまで', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let state = promised(createGame({ seed }).first.slice(0, 1), seed)
    assert.equal(state.queue.length, CONFIG.weeks - 1)
    for (const kind of Object.keys(KINDS)) assert.ok(state.queue.filter((id) => cardOf(id).kind === kind).length <= 2)
    while (state.step !== 'end') {
      if (state.request) assert.ok(Math.max(...cardOf(state.request).parts) <= weeksLeft(state))
      state = week(state)
    }
  }
})
test('予告は、2週先まで中身が、それより先は種類だけが分かる', () => {
  const state = promised(['booking'])
  assert.deepEqual(forecast(state).map((item) => item.id), [state.queue[1], state.queue[2], null, null])
  assert.deepEqual(forecast(state).map((item) => item.kind), state.queue.slice(1).map((id) => cardOf(id).kind))
})
test('同じ種類が3つそろうと、喜びが加わる', () => {
  let seed = 1
  let state = null
  while (!state) {
    const game = createGame({ seed })
    const { kind } = cardOf(game.queue[0])
    if (kind === 'food') state = promised(game.first.filter((id) => cardOf(id).kind === kind), seed)
    seed += 1
  }
  assert.equal(joyParts(state).sets, 0)
  const full = act(state, 'ACCEPT')
  assert.equal(joyParts(full).sets, CONFIG.setJoy)
  assert.equal(joy(full), joy(state) + CONFIG.setJoy + cardOf(state.request).joy)
})
test('案件は、種類ごとに2つの要望から始まる', () => {
  for (const seed of CASES) for (const kind of Object.keys(KINDS)) assert.equal(createGame({ seed }).first.filter((id) => cardOf(id).kind === kind).length, 2)
})
test('個人の目標は、チームが届かなければかなわない', () => {
  let state = promised(['story'])
  while (state.step !== 'end') state = week(state)
  assert.equal(result(state).team, false)
  assert.ok(Object.values(result(state).wishes).every((wish) => !wish.done))
})
