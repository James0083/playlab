import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JUMP_HEIGHT, jumpHeight, ropeProgress } from './motion.ts';
import { JUMP_MS, passTimeMs } from './rules.ts';

test('줄 진행도: 줄이 지나는 순간 1, 다음 줄 구간이 시작되면 0', () => {
  assert.equal(ropeProgress({ elapsedMs: passTimeMs(0), index: 0 }), 1);
  assert.equal(ropeProgress({ elapsedMs: passTimeMs(2), index: 3 }), 0);
});

test('줄 진행도: 구간 가운데는 0.5', () => {
  const mid = (passTimeMs(2) + passTimeMs(3)) / 2;
  assert.equal(ropeProgress({ elapsedMs: mid, index: 3 }), 0.5);
});

test('줄 진행도: 0~1 밖으로 나가지 않는다', () => {
  assert.equal(ropeProgress({ elapsedMs: -100, index: 0 }), 0);
  assert.equal(ropeProgress({ elapsedMs: 99_999, index: 1 }), 1);
});

test('점프 높이: 뛰기 전과 내려온 뒤는 0, 가운데는 최대', () => {
  assert.equal(jumpHeight(null), 0);
  assert.equal(jumpHeight(JUMP_MS), 0);
  assert.equal(jumpHeight(JUMP_MS / 2), JUMP_HEIGHT);
});
