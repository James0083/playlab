import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyElapsed,
  applyTap,
  GOOD_WINDOW_MS,
  idealTapMs,
  judgeTap,
  LEAD_MS,
  MAX_JUMPS,
  MAX_SCORE,
  MIN_PERIOD_MS,
  multiplierOf,
  passTimeMs,
  periodMs,
  PERFECT_WINDOW_MS,
  scoreJump,
  startRound,
  START_PERIOD_MS,
  FIRST_PASS_MS,
  type RoundState,
} from './rules.ts';

/** index번째 줄에 offset만큼 어긋나게 탭한 시각으로 판 전체를 진행한다 */
function play(offsets: number[]): RoundState {
  let state = startRound();
  offsets.forEach((offset, index) => {
    state = applyTap(state, idealTapMs(index) + offset);
  });
  return state;
}

test('줄 시각: 첫 줄은 FIRST_PASS_MS, 이후 주기만큼 더한다', () => {
  assert.equal(passTimeMs(0), FIRST_PASS_MS);
  assert.equal(passTimeMs(1), FIRST_PASS_MS + START_PERIOD_MS);
});

test('줄 시각: 주기는 줄어들다 최소에서 멈춘다', () => {
  assert.ok(periodMs(1) < periodMs(0));
  assert.equal(periodMs(1_000), MIN_PERIOD_MS);
});

test('줄 시각: 가장 좋은 탭은 통과 시각보다 점프 절반만큼 앞이다', () => {
  assert.equal(idealTapMs(3), passTimeMs(3) - LEAD_MS);
});

test('줄 시각: 인정 범위가 가장 짧은 주기의 절반보다 작아 이웃 줄과 겹치지 않는다', () => {
  assert.ok(GOOD_WINDOW_MS * 2 < MIN_PERIOD_MS);
});

test('판정: 정확히 맞으면 PERFECT', () => {
  const outcome = judgeTap({ tapMs: idealTapMs(0), index: 0 });
  assert.deepEqual(outcome, { kind: 'hit', judgement: 'PERFECT', points: 2, offsetMs: 0 });
});

test('판정: 경계값: PERFECT 50ms, GOOD 130ms까지, 넘으면 실패', () => {
  const kind = (offsetMs: number) => judgeTap({ tapMs: idealTapMs(0) + offsetMs, index: 0 });
  const judgementOf = (offsetMs: number) => {
    const outcome = kind(offsetMs);
    return outcome.kind === 'hit' ? outcome.judgement : null;
  };
  assert.equal(judgementOf(PERFECT_WINDOW_MS), 'PERFECT');
  assert.equal(judgementOf(PERFECT_WINDOW_MS + 1), 'GOOD');
  assert.equal(kind(-GOOD_WINDOW_MS).kind, 'hit');
  assert.deepEqual(kind(-GOOD_WINDOW_MS - 1), { kind: 'miss', reason: 'early' });
  assert.deepEqual(kind(GOOD_WINDOW_MS + 1), { kind: 'miss', reason: 'late' });
});

test('판정: 배율은 10번마다 오른다', () => {
  assert.equal(multiplierOf(9), 1);
  assert.equal(multiplierOf(10), 2);
  assert.equal(scoreJump('GOOD', 20), 3);
});

test('한 판: 모두 PERFECT로 넘으면 완주하고 최고 점수', () => {
  const state = play(Array.from({ length: MAX_JUMPS }, () => 0));
  assert.equal(state.reason, 'cleared');
  assert.equal(state.score, MAX_SCORE);
  assert.equal(state.perfects, MAX_JUMPS);
});

test('한 판: GOOD이면 점수가 낮다', () => {
  const state = play([100, 100]);
  assert.equal(state.score, 2);
  assert.equal(state.perfects, 0);
  assert.equal(state.isOver, false);
});

test('한 판: 일찍 뛰면 early로 끝난다', () => {
  const state = play([0, -200]);
  assert.equal(state.isOver, true);
  assert.equal(state.reason, 'early');
  assert.equal(state.jumps, 1);
});

test('한 판: 연타하면 두 번째 탭에서 끝난다', () => {
  let state = applyTap(startRound(), idealTapMs(0));
  state = applyTap(state, idealTapMs(0) + 40);
  assert.equal(state.reason, 'early');
  assert.equal(state.jumps, 1);
});

test('한 판: 탭 없이 범위가 지나면 late로 끝난다', () => {
  const before = startRound();
  assert.equal(applyElapsed(before, idealTapMs(0) + GOOD_WINDOW_MS), before);
  const after = applyElapsed(before, idealTapMs(0) + GOOD_WINDOW_MS + 1);
  assert.equal(after.reason, 'late');
});

test('한 판: 늦게 도착한 탭은 late', () => {
  assert.equal(applyTap(startRound(), idealTapMs(0) + 500).reason, 'late');
});

test('한 판: 끝난 판은 바뀌지 않는다', () => {
  const over = applyTap(startRound(), 0);
  assert.equal(applyTap(over, idealTapMs(0)), over);
  assert.equal(applyElapsed(over, 99_999), over);
});

test('한 판: 매크로: 일정 간격 연타는 첫 줄도 못 넘긴다', () => {
  let state = startRound();
  for (let tapMs = 0; tapMs < 5_000; tapMs += 100) state = applyTap(state, tapMs);
  assert.equal(state.score, 0);
  assert.equal(state.isOver, true);
});
