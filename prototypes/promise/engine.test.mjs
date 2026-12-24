import test from 'node:test'
import assert from 'node:assert/strict'
import { CONFIG, applyAction, chance, createGame, redactFor, review } from './engine.js'

const act = (state, action) => {
  const next = applyAction(state, action)
  assert.equal(next.error, undefined)
  return next
}
const start = (options = {}) => createGame({ caseId: 'strict', human: 0, seed: 7, ...options })
const openJob = (state) => state.players[state.human].jobs.findIndex((job) => !job.delivered)
function finish(state) {
  while (state.step !== 'end') {
    if (state.step === 'plan') state = act(state, { type: 'DECLARE_PLAN', job: openJob(state) })
    else if (state.step === 'meet') state = act(state, { type: 'HOLD_MEETING', guests: [] })
    else if (state.step === 'work') state = act(state, { type: 'END_WORK' })
    else if (state.step === 'reply') state = act(state, { type: 'REPLY', job: null })
    else state = act(state, { type: 'NEXT_WEEK' })
  }
  return state
}

test('同じ種なら同じ結果になり、元の状態は変わらない', () => {
  const first = start()
  const before = JSON.stringify(first)
  assert.deepEqual(finish(first), finish(start()))
  assert.equal(JSON.stringify(first), before)
})

test('見せる情報に、知らない日数と本音が入らない', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const state = start({ seed, human: seed % 4 })
    const view = redactFor(state, state.human)
    const right = (state.human + 1) % 4
    view.players.forEach((player, id) => {
      assert.ok(player.jobs.every((job) => job.number === null && job.wanted === null))
      assert.equal(player.jobs.filter((job) => job.unwanted).length, id === right ? 1 : 0)
      for (const secret of ['clues', 'numbers', 'wanted']) assert.equal(secret in player, false)
    })
    assert.equal('rng' in view, false)
  }
})

test('ひと声は話した側だけ1日減り、相手は予定を変える', () => {
  let found = false
  for (let seed = 1; seed <= 40 && !found; seed++) {
    let state = act(start({ seed }), { type: 'DECLARE_PLAN', job: 0 })
    if (!state.players[0].clues[`1-${state.players[1].plan}`]) continue
    const old = state.players[1].plan
    state = act(state, { type: 'TELL', to: 1 })
    assert.equal(state.players[0].days, CONFIG.daysPerWeek - 1)
    assert.equal(state.players[1].days, CONFIG.daysPerWeek)
    assert.notEqual(state.players[1].plan, old)
    assert.ok(applyAction(state, { type: 'TELL', to: 1 }).error)
    found = true
  }
  assert.ok(found)
})

test('打ち合わせは参加者全員が1日使い、本音を共有する', () => {
  let state = act(start(), { type: 'DECLARE_PLAN', job: 0 })
  state = act(state, { type: 'HOLD_MEETING', guests: [1, 2, 3] })
  assert.ok(state.players.every((player) => player.days === 2 && Object.keys(player.clues).length === 4))
})

test('確かめると自分だけ日数が分かり、作業は戻せる', () => {
  let state = act(act(start(), { type: 'DECLARE_PLAN', job: 0 }), { type: 'HOLD_MEETING', guests: [] })
  const days = state.players[0].days
  state = act(state, { type: 'CHECK', job: 0 })
  assert.equal(redactFor(state, 0).players[0].jobs[0].number, state.players[0].jobs[0].actual)
  assert.equal(redactFor(state, 1).players[0].jobs[0].number, null)
  state = act(act(state, { type: 'MAKE', job: 0 }), { type: 'TAKE_BACK', job: 0 })
  assert.equal(state.players[0].days, days - 1)
})

test('約束は、進みが本当の日数に届けば守れ、足りなければ破る', () => {
  for (const [extra, kind, points] of [[0, 'kept', CONFIG.kept], [-1, 'broken', -6]]) {
    let state = act(act(start(), { type: 'DECLARE_PLAN', job: 0 }), { type: 'HOLD_MEETING', guests: [] })
    state = act(state, { type: 'END_WORK' })
    state.players[0].jobs[0].progress = state.players[0].jobs[0].actual + extra
    state = act(state, { type: 'REPLY', job: 0 })
    assert.deepEqual(state.players[0].result, { kind, points })
  }
})

test('間に合う割合', () => {
  assert.equal(chance(1), 0)
  assert.equal(chance(4), 5 / 8)
  assert.equal(chance(6), 1)
  assert.equal(chance(3, { number: 4 }), 0)
})

test('ふり返りは終了後だけ見られる', () => {
  assert.equal(review(start()), null)
  assert.ok(review(finish(start())).otherSilentDays >= 0)
})
