import { MAX_JUMPS, multiplierOf, type EndReason, type RoundState } from './rules.ts';

/** 끝난 판. 점수는 세션이 갖고 있어 상태에서 뺀다 */
export type RoundResult = Pick<RoundState, 'jumps' | 'perfects'> & { reason: EndReason };

const HEADLINES: Record<EndReason, string> = {
  early: '너무 일찍 뛰었어요!',
  late: '줄에 걸렸어요!',
  cleared: `완주! ${MAX_JUMPS}번 넘었어요`,
};

/** 다음 판에 고칠 점 한 줄 */
const ADVICE: Record<EndReason, string> = {
  early: '줄이 머리 위를 지나 내려올 때 뛰어요. 너무 일찍 뛰면 줄이 오기 전에 착지해요.',
  late: '줄이 발에 닿기 조금 전에 뛰어요. 줄이 내려오는 것을 보고 바로 탭!',
  cleared: '끝까지 완벽했어요!',
};

export function headlineOf(result: RoundResult): string {
  return HEADLINES[result.reason];
}

/** 점수와 함께 저장하는 기록(랭킹 검토용) */
export function metadataOf(result: RoundResult) {
  return { jumps: result.jumps, perfects: result.perfects, reason: result.reason };
}

/** 결과 화면 기록: 넘은 횟수, PERFECT 수, 마지막 배율, 다음 판 팁 */
export function ResultStats({ result }: { result: RoundResult }) {
  const items = [
    { label: '넘은 횟수', value: `${result.jumps}번` },
    { label: 'PERFECT', value: `${result.perfects}번` },
    { label: '마지막 배율', value: `×${multiplierOf(Math.max(0, result.jumps - 1))}` },
  ];
  return (
    <>
      <ul className="mg-stats" aria-label="줄넘기 기록">
        {items.map(({ label, value }) => (
          <li key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </li>
        ))}
      </ul>
      <p className="jr-advice">{ADVICE[result.reason]}</p>
    </>
  );
}
