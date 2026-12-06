import {
  backGoesHome,
  createGameClock,
  GameShell,
  getAudioContext,
  goHome,
  ScoreResult,
  StartOverlay,
  unlockAudio,
  useGameSession,
  useHaptics,
  type GameClock,
} from '@minigames/engine';
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from 'react';
import { ropeProgress } from './motion.ts';
import { headlineOf, metadataOf, ResultStats, type RoundResult } from './ResultStats.tsx';
import {
  applyElapsed,
  applyTap,
  idealTapMs,
  MAX_JUMPS,
  multiplierOf,
  startRound,
  type Judgement,
  type RoundState,
} from './rules.ts';
import { createSceneElements, drawScene, Scene } from './Scene.tsx';
import { playJump, playTrip } from './sounds.ts';

const SLUG = 'jumprope';
const TITLE = '줄넘기';
/** 끝나는 연출(줄에 걸려 휘청임) 시간(ms). 끝나고 결과 화면으로 넘어간다 */
const FINALE_MS = 900;
/** 가장 좋은 탭 시각 앞뒤로 이 시간(ms) 안에서 바닥 선이 점점 진해진다 */
const NEARNESS_MS = 400;
/** 시작 화면에서 줄이 멈춰 있는 진행도(몸 뒤 위쪽). 시작 카드가 위쪽에 있어 카드 밑에 둔다 */
const IDLE_ROPE_PROGRESS = 0.3;
const JUMP_VIBRATION: Record<Judgement, number> = { PERFECT: 25, GOOD: 12 };
const MISS_VIBRATION = [60, 40, 120];
/** 키보드로 칠 때 쓰는 키. 꾹 누를 때의 자동 반복은 무시한다 */
const TAP_KEYS = new Set([' ', 'Enter']);
const AWAY_NOTICE = '다른 화면으로 나가서 판을 멈췄어요. 다시 시작해 주세요.';

/** 판정 문구와 연속 표시. key가 바뀌면 문구가 다시 튄다 */
interface Shown {
  judgement: Judgement | null;
  jumps: number;
  key: number;
}
const NO_SHOWN: Shown = { judgement: null, jumps: 0, key: 0 };

function isMotionReduced(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function JumpropeGame() {
  const session = useGameSession({ durationMs: null });
  const { vibrate } = useHaptics();
  const [shown, setShown] = useState<Shown>(NO_SHOWN);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [isEnding, setIsEnding] = useState(false);
  const [notice, setNotice] = useState('');
  // 아래 값은 한 판 동안만 유효하다. 프레임마다 바뀌므로 ref에 둔다
  const clock = useRef<GameClock | null>(null);
  const round = useRef<RoundState>(startRound());
  const lastJumpMs = useRef<number | null>(null);
  /** 끝난 순간의 시각. 끝난 뒤에는 줄이 발밑에 멈춘다 */
  const endedAt = useRef<number | null>(null);
  const sceneElements = useRef(createSceneElements());
  const { phase, end } = session;

  /** 시작 화면·카운트다운에서는 줄이 멈춘 장면만 보여준다 */
  useEffect(() => {
    if (phase !== 'idle' && phase !== 'countdown') return;
    drawScene(sceneElements.current, {
      ropeProgress: IDLE_ROPE_PROGRESS,
      sinceJumpMs: null,
      nearness: 0,
      isTripped: false,
      isMotionReduced: true,
    });
  }, [phase]);

  /** 한 프레임: 걸림 검사, 줄·몸 그리기 */
  const tick = useEffectEvent((): void => {
    const gameClock = clock.current;
    if (!gameClock) return;
    const elapsedMs = gameClock.elapsedMs();
    if (!round.current.isOver) {
      const next = applyElapsed(round.current, elapsedMs);
      if (next.isOver) finishRound(next, elapsedMs);
    }
    const ended = endedAt.current !== null;
    const state = round.current;
    const distanceMs = Math.abs(elapsedMs - idealTapMs(state.jumps));
    drawScene(sceneElements.current, {
      // 걸리면 줄이 발밑(진행도 0)에 멈춘다
      ropeProgress: ended ? 0 : ropeProgress({ elapsedMs, index: state.jumps }),
      sinceJumpMs: lastJumpMs.current === null ? null : elapsedMs - lastJumpMs.current,
      nearness: ended ? 0 : Math.max(0, 1 - distanceMs / NEARNESS_MS),
      isTripped: ended && round.current.reason !== 'cleared',
      isMotionReduced: isMotionReduced(),
    });
  });

  useEffect(() => {
    if (phase !== 'playing') return;
    clock.current = createGameClock(getAudioContext());
    round.current = startRound();
    lastJumpMs.current = null;
    endedAt.current = null;
    let frame = requestAnimationFrame(function draw() {
      tick();
      frame = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(frame);
      clock.current = null;
    };
  }, [phase]);

  // 줄에 걸리는 연출이 끝나면 결과 화면으로 넘어간다
  useEffect(() => {
    if (!isEnding || phase !== 'playing') return;
    const id = setTimeout(end, FINALE_MS);
    return () => clearTimeout(id);
  }, [isEnding, phase, end]);

  /** 판이 끝났다: 상태를 굳히고 걸리는 연출·소리·진동을 시작한다 */
  const finishRound = (state: RoundState, elapsedMs: number) => {
    round.current = state;
    endedAt.current = elapsedMs;
    if (state.reason === null) return;
    setResult({ jumps: state.jumps, perfects: state.perfects, reason: state.reason });
    setIsEnding(true);
    if (state.reason !== 'cleared') {
      playTrip();
      vibrate(MISS_VIBRATION);
    }
  };

  const handleTap = () => {
    const gameClock = clock.current;
    const before = round.current;
    if (!gameClock || before.isOver) return;
    const elapsedMs = gameClock.elapsedMs();
    const next = applyTap(before, elapsedMs);
    if (next.jumps > before.jumps) {
      const judgement: Judgement = next.perfects > before.perfects ? 'PERFECT' : 'GOOD';
      session.addScore(next.score - before.score);
      lastJumpMs.current = elapsedMs;
      playJump(judgement);
      vibrate(JUMP_VIBRATION[judgement]);
      setShown((current) => ({ judgement, jumps: next.jumps, key: current.key + 1 }));
    }
    if (next.isOver) finishRound(next, elapsedMs);
    else round.current = next;
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!TAP_KEYS.has(event.key) || event.repeat) return;
    event.preventDefault();
    handleTap();
  };

  const clearRound = () => {
    round.current = startRound();
    lastJumpMs.current = null;
    endedAt.current = null;
    setShown(NO_SHOWN);
    setResult(null);
    setIsEnding(false);
  };

  const backToStart = () => {
    clearRound();
    session.reset();
  };

  // 플레이 중 다른 화면으로 나가면 그동안 뛸 수 없는데 줄은 계속 돈다. 판을 멈추고 시작 화면으로 돌린다
  const handleHidden = useEffectEvent(() => {
    setNotice(AWAY_NOTICE);
    backToStart();
  });
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'countdown') return;
    const handleVisibilityChange = () => {
      if (document.hidden) handleHidden();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [phase]);

  const handleStart = () => {
    unlockAudio(); // 사용자 제스처 안에서 호출해야 iOS에서 소리가 난다
    clearRound();
    setNotice('');
    session.start();
  };

  const handleBack = backGoesHome(phase) ? goHome : backToStart;
  const multiplier = multiplierOf(shown.jumps);

  return (
    <GameShell
      title={TITLE}
      onBack={handleBack}
      score={phase === 'playing' ? session.score : undefined}
    >
      {(phase === 'idle' || phase === 'countdown') && (
        <div className="jg-field">
          <Scene elementsRef={sceneElements} />
          <StartOverlay
            isCounting={phase === 'countdown'}
            notice={notice}
            align="top"
            onStart={handleStart}
          >
            <p className="mg-start-guide">
              줄이 내려와 발에 닿기 직전에 탭해서 뛰어요!
              <br />
              일찍 뛰거나 걸리면 바로 끝나요. 최대 {MAX_JUMPS}번
            </p>
          </StartOverlay>
        </div>
      )}
      {phase === 'playing' && (
        <button
          type="button"
          className="jg-field jg-field-playing"
          aria-label="뛰기 (스페이스, 엔터)"
          onPointerDown={handleTap}
          onKeyDown={handleKeyDown}
          // 플레이가 시작되면 바로 키보드로 칠 수 있게 한다
          autoFocus
        >
          <Scene elementsRef={sceneElements} />
          <span className="jg-hud">
            <span className="jg-count">
              {shown.jumps}번 <b>×{multiplier}</b>
            </span>
            {shown.judgement && !isEnding && (
              <span key={shown.key} className={`jg-judge jg-judge-${shown.judgement}`}>
                {shown.judgement}
              </span>
            )}
          </span>
        </button>
      )}
      {phase === 'result' && result && (
        <ScoreResult
          slug={SLUG}
          title={TITLE}
          score={session.score}
          headline={headlineOf(result)}
          details={<ResultStats result={result} />}
          metadata={metadataOf(result)}
          onRestart={handleStart}
        />
      )}
    </GameShell>
  );
}
