// 줄과 점프의 화면 위치. 그리기용 순수 함수라 규칙(rules.ts)과 같은 시계를 쓰되 판정에는 관여하지 않는다.
import { FIRST_PASS_MS, JUMP_MS, passTimeMs } from './rules.ts';

/** 점프로 몸이 올라가는 최대 높이(화면 단위) */
export const JUMP_HEIGHT = 56;

/**
 * 줄이 도는 진행도. 0 = 발밑(바닥)을 지나는 순간, 0.5 = 머리 위를 지나는 순간. 한 바퀴가 지나면 1.
 * 다음에 지날 줄(index)과 직전 줄 사이에서 보간한다. 첫 줄 전에는 준비 시간 동안 천천히 올라온다.
 */
export function ropeProgress({ elapsedMs, index }: { elapsedMs: number; index: number }): number {
  const endMs = passTimeMs(index);
  const startMs = index === 0 ? endMs - FIRST_PASS_MS * 0.5 : passTimeMs(index - 1);
  return Math.min(1, Math.max(0, (elapsedMs - startMs) / (endMs - startMs)));
}

/** 마지막으로 뛴 뒤 sinceMs가 지났을 때 몸이 떠 있는 높이(0~JUMP_HEIGHT). 안 뛰었거나 내려왔으면 0 */
export function jumpHeight(sinceMs: number | null): number {
  if (sinceMs === null || sinceMs <= 0 || sinceMs >= JUMP_MS) return 0;
  const progress = sinceMs / JUMP_MS;
  return 4 * progress * (1 - progress) * JUMP_HEIGHT;
}
