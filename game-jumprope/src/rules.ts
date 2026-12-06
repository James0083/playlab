// 줄넘기 판정·점수 규칙. React 없이 테스트할 수 있는 순수 함수로 둔다.
// 서버 재판정(Supabase Edge Function)에서도 이 파일을 그대로 불러 쓴다.
//
// 흐름: 줄이 발밑을 지나는 시각(통과 시각)마다 뛰어서 넘는다. 탭하면 점프해 JUMP_MS 동안 떠 있고,
// 줄이 점프의 가운데(가장 높은 곳)에 오도록 탭하는 것이 가장 좋다. 너무 일찍 뛰면 줄이 오기 전에
// 내려와 걸리고(early), 너무 늦게 뛰거나 안 뛰면 줄에 걸린다(late). 걸리면 즉시 끝난다.
// 시계는 플레이가 시작된 순간이 0이다. 더블더치 모드는 아직 없다(계획 6-1절).

/** 첫 번째 줄이 발밑을 지나는 시각(ms). 시작 준비 시간이라 이후 주기보다 길다 */
export const FIRST_PASS_MS = 2_000;
/** 첫 주기(ms). 플랜에 값이 없어 임시로 정했다. 플레이테스트 후 조정한다 */
export const START_PERIOD_MS = 1_000;
/** 넘을 때마다 주기가 줄어드는 양(ms) */
export const PERIOD_STEP_MS = 12;
/** 가장 짧은 주기(ms). 사람이 안정적으로 뛸 수 있는 한계로 보고 고정한다 */
export const MIN_PERIOD_MS = 460;
/** 한 번 뛰어 떠 있는 시간(ms) */
export const JUMP_MS = 400;
/** 줄이 점프의 가운데에 오게 하려면 통과 시각보다 이만큼 앞서 탭한다(ms) */
export const LEAD_MS = JUMP_MS / 2;
/** PERFECT로 보는 범위: 가장 좋은 탭 시각 ±ms */
export const PERFECT_WINDOW_MS = 50;
/** 성공(GOOD)으로 보는 범위: 가장 좋은 탭 시각 ±ms. 가장 짧은 주기의 절반보다 작아 이웃 줄의 범위가 겹치지 않는다 */
export const GOOD_WINDOW_MS = 130;
/** 이만큼 넘으면 "완주!"로 끝낸다. 이론상 최고 점수를 정하기 위한 상한 */
export const MAX_JUMPS = 120;
/** 점수 배율이 한 단계 오르는 횟수 */
export const COMBO_STEP = 10;

export type Judgement = 'PERFECT' | 'GOOD';
export type MissReason = 'early' | 'late';
/** 끝난 이유: 일찍 뜀(내려와서 걸림), 걸림, 완주 */
export type EndReason = MissReason | 'cleared';

/** 판정별 기본 점수 */
const BASE_POINTS: Record<Judgement, number> = { PERFECT: 2, GOOD: 1 };

/** index번째(0부터) 줄에서 다음 줄까지의 주기(ms) */
export function periodMs(index: number): number {
  return Math.max(MIN_PERIOD_MS, START_PERIOD_MS - PERIOD_STEP_MS * index);
}

/** index번째(0부터) 줄이 발밑을 지나는 시각(ms) */
export function passTimeMs(index: number): number {
  let timeMs = FIRST_PASS_MS;
  for (let step = 0; step < index; step++) timeMs += periodMs(step);
  return timeMs;
}

/** index번째 줄을 넘기 위한 가장 좋은 탭 시각(ms) */
export function idealTapMs(index: number): number {
  return passTimeMs(index) - LEAD_MS;
}

/** 점수 배율. 10번마다 1씩 오른다 */
export function multiplierOf(index: number): number {
  return 1 + Math.floor(index / COMBO_STEP);
}

/** 한 번 넘은 점수 */
export function scoreJump(judgement: Judgement, index: number): number {
  return BASE_POINTS[judgement] * multiplierOf(index);
}

/** 이론상 최고 점수(모두 PERFECT). Supabase games.max_score와 같아야 한다 */
export const MAX_SCORE = Array.from({ length: MAX_JUMPS }, (_, index) =>
  scoreJump('PERFECT', index),
).reduce((sum, points) => sum + points, 0);

export type TapOutcome =
  | { kind: 'hit'; judgement: Judgement; points: number; offsetMs: number }
  | { kind: 'miss'; reason: MissReason };

/**
 * 탭 하나를 다음 줄(index)과 비교한다.
 * 범위 안이면 성공. 범위보다 일찍 뛰면 줄이 오기 전에 내려와 걸리고(early), 늦으면 줄에 걸린다(late).
 * 한 줄에 한 번만 인정하므로 연타하면 두 번째 탭은 다음 줄보다 일찍 눌린 것이 되어 끝난다.
 * @param tapMs 플레이 시작부터 탭까지 걸린 시간
 */
export function judgeTap({ tapMs, index }: { tapMs: number; index: number }): TapOutcome {
  const offsetMs = tapMs - idealTapMs(index);
  const distanceMs = Math.abs(offsetMs);
  if (distanceMs > GOOD_WINDOW_MS) return { kind: 'miss', reason: offsetMs < 0 ? 'early' : 'late' };
  const judgement: Judgement = distanceMs <= PERFECT_WINDOW_MS ? 'PERFECT' : 'GOOD';
  return { kind: 'hit', judgement, points: scoreJump(judgement, index), offsetMs };
}

/** 탭이 없는 채로 줄(index)의 범위가 지났는지. 지났으면 줄에 걸린 것이다 */
export function isMissed({ elapsedMs, index }: { elapsedMs: number; index: number }): boolean {
  return elapsedMs > idealTapMs(index) + GOOD_WINDOW_MS;
}

/** 한 판의 진행 상태 */
export interface RoundState {
  /** 다음에 넘어야 하는 줄 번호(= 지금까지 넘은 횟수) */
  jumps: number;
  score: number;
  perfects: number;
  isOver: boolean;
  reason: EndReason | null;
}

export function startRound(): RoundState {
  return { jumps: 0, score: 0, perfects: 0, isOver: false, reason: null };
}

/** 탭을 반영한 새 상태. 이미 끝났으면 그대로 */
export function applyTap(state: RoundState, tapMs: number): RoundState {
  if (state.isOver) return state;
  // 범위를 넘겨 늦게 도착한 탭(프레임 지연으로 놓침 검사보다 먼저 들어온 경우)은 걸린 것이다
  if (isMissed({ elapsedMs: tapMs, index: state.jumps })) return finish(state, 'late');
  const outcome = judgeTap({ tapMs, index: state.jumps });
  if (outcome.kind === 'miss') return finish(state, outcome.reason);
  const jumps = state.jumps + 1;
  const next = {
    ...state,
    jumps,
    score: state.score + outcome.points,
    perfects: state.perfects + (outcome.judgement === 'PERFECT' ? 1 : 0),
  };
  return jumps >= MAX_JUMPS ? finish(next, 'cleared') : next;
}

/** 시간 경과를 반영한 새 상태. 다음 줄의 범위를 지났으면 걸린 것으로 끝난다 */
export function applyElapsed(state: RoundState, elapsedMs: number): RoundState {
  if (state.isOver || !isMissed({ elapsedMs, index: state.jumps })) return state;
  return finish(state, 'late');
}

function finish(state: RoundState, reason: EndReason): RoundState {
  return { ...state, isOver: true, reason };
}
