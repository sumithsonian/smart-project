import test from 'node:test'
import assert from 'node:assert/strict'
import { CONFIG, LATER, applyAction, createGame, joy, joyParts, overflow, planned, result, weeksLeft } from './engine.js'

const act = (state, type, rest = {}) => {
  const next = applyAction(state, { type, ...rest })
  assert.equal(next.error, undefined)
  return next
}
const promised = (ids, seed = 5) => act(ids.reduce((s, id) => act(s, 'TOGGLE_FIRST', { id }), createGame({ seed })), 'PROMISE')
const week = (state) => act(state.request && !state.answer ? act(state, 'DECLINE') : state, 'NEXT_WEEK')

test('同じ種なら同じ流れになり、元の状態は変わらない', () => {
  const first = createGame({ seed: 9 })
  const before = JSON.stringify(first)
  let a = promised(['booking', 'photo'], 9)
  let b = promised(['booking', 'photo'], 9)
  while (a.step !== 'end') { a = week(a); b = week(b) }
  assert.deepEqual(a, b)
  act(first, 'TOGGLE_FIRST', { id: 'story' })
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
  const coin = act(start, 'SHORTEN', { id: 'booking', way: 'coin' })
  assert.equal(coin.coins, CONFIG.coins - 1)
  assert.deepEqual(coin.cards.booking.left, [1, 2, 0])
  assert.equal(joy(coin), joy(start))
  assert.ok(applyAction(coin, { type: 'SHORTEN', id: 'booking', way: 'rough' }).error)
  assert.equal(joy(act(start, 'SHORTEN', { id: 'booking', way: 'rough' })), joy(start) + CONFIG.rough[1])
})
test('追加の要望は、残り週数に収まり、元の要望があるものだけが来る', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let state = promised(['photo'], seed)
    while (state.step !== 'end') {
      const card = LATER.find((item) => item.id === state.request)
      if (card) {
        assert.ok(Math.max(...card.parts) <= weeksLeft(state))
        assert.ok(!card.needs || state.cards[card.needs])
      }
      state = week(state)
    }
  }
})
test('元の要望を外すと、それを広げた要望も外れる', () => {
  let state = null
  for (let seed = 1; seed <= 200 && !state; seed++) {
    const s = promised(['booking'], seed)
    if (s.request === 'line') state = act(s, 'ACCEPT')
  }
  assert.equal(act(state, 'DROP', { id: 'booking' }).cards.line.status, 'dropped')
})
test('個人の目標は、チームが届かなければかなわない', () => {
  let state = promised(['story'])
  while (state.step !== 'end') state = week(state)
  assert.equal(result(state).team, false)
  assert.ok(Object.values(result(state).wishes).every((wish) => !wish.done))
})
