import type { RefObject } from 'react';
import { jumpHeight } from './motion.ts';

// 줄넘기 장면(SVG): 운동장 바닥에 선 아이가 줄을 넘는다. 줄의 두 끝(손잡이)은 고정이고 줄 가운데가 돈다.
// 매 프레임 바뀌는 부분(줄·몸)은 state가 아니라 ref로 직접 갱신한다(CONVENTIONS.md §5).

/** 장면 크기. 화면에서는 폭에 맞춰 줄어든다 */
const VIEW = { width: 240, height: 340 };
const HAND_LEFT = { x: 66, y: 190 };
const HAND_RIGHT = { x: 174, y: 190 };
/** 바닥(발이 닿는 y) */
const GROUND_Y = 296;
/** 줄 가운데가 오르내리는 폭. 가장 아래에서 바닥, 가장 위에서 머리 위를 지난다 */
const ROPE_SWING = GROUND_Y - HAND_LEFT.y;

export interface SceneElements {
  body: SVGGElement | null;
  ropeFront: SVGPathElement | null;
  ropeBack: SVGPathElement | null;
  shadow: SVGEllipseElement | null;
  ground: SVGLineElement | null;
}

export function createSceneElements(): SceneElements {
  return { body: null, ropeFront: null, ropeBack: null, shadow: null, ground: null };
}

interface SceneFrame {
  /** 줄 진행도 0~1(0 = 발밑, 0.5 = 머리 위). motion.ts의 ropeProgress */
  ropeProgress: number;
  /** 마지막으로 뛴 뒤 지난 시간(ms). 안 뛰었으면 null */
  sinceJumpMs: number | null;
  /** 줄이 발밑에 가까울수록 1에 가까운 값(바닥 선 강조). 0~1 */
  nearness: number;
  /** 걸려서 끝났으면 휘청이는 몸 */
  isTripped: boolean;
  /** 동작 줄이기 설정이면 점프 높이를 줄인다 */
  isMotionReduced: boolean;
}

/** 줄 진행도를 줄 가운데의 y 변위(아래가 양수)로 바꾼다 */
function ropeSwingAt(progress: number): number {
  return Math.cos(2 * Math.PI * progress);
}

/** 줄·몸·그림자를 갱신한다. 줄은 아래쪽을 지날 때 몸 앞, 위쪽을 지날 때 몸 뒤로 그린다 */
export function drawScene(elements: SceneElements, frame: SceneFrame): void {
  const { ropeProgress, sinceJumpMs, nearness, isTripped, isMotionReduced } = frame;
  const swing = ropeSwingAt(ropeProgress);
  // 2차 곡선의 제어점은 가운데 높이의 두 배만큼 움직인다
  const midY = HAND_LEFT.y + ROPE_SWING * swing;
  const controlY = 2 * midY - HAND_LEFT.y;
  const d = `M${HAND_LEFT.x} ${HAND_LEFT.y} Q120 ${controlY} ${HAND_RIGHT.x} ${HAND_RIGHT.y}`;
  const front = swing >= 0;
  elements.ropeFront?.setAttribute('d', front ? d : '');
  elements.ropeBack?.setAttribute('d', front ? '' : d);

  const rise = jumpHeight(sinceJumpMs) * (isMotionReduced ? 0.4 : 1);
  const tilt = isTripped ? -10 : 0;
  elements.body?.setAttribute('transform', `translate(0 ${-rise}) rotate(${tilt} 120 ${GROUND_Y})`);
  elements.shadow?.setAttribute('rx', String(26 - 10 * (rise / 56)));
  elements.shadow?.setAttribute('opacity', String(0.3 - 0.14 * (rise / 56)));
  elements.ground?.setAttribute('opacity', String(0.25 + 0.6 * nearness));
}

interface SceneProps {
  /** 그리는 쪽(drawScene)이 읽는 요소 모음. 마운트되면 여기에 채워진다 */
  elementsRef: RefObject<SceneElements>;
}

export function Scene({ elementsRef }: SceneProps) {
  const ropeProps = {
    fill: 'none',
    stroke: '#e2574c',
    strokeWidth: 4,
    strokeLinecap: 'round' as const,
  };
  return (
    <svg
      className="jr-scene"
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      {/* 바닥 선: 줄이 발밑에 올 때가 가까워지면 진해진다 */}
      <line
        x1="40"
        y1={GROUND_Y}
        x2="200"
        y2={GROUND_Y}
        stroke="#e2574c"
        strokeWidth="3"
        strokeDasharray="6 6"
        opacity=".25"
        ref={(node) => {
          elementsRef.current.ground = node;
        }}
      />
      <ellipse
        cx="120"
        cy={GROUND_Y + 2}
        rx="26"
        ry="5"
        fill="#000"
        opacity=".3"
        ref={(node) => {
          elementsRef.current.shadow = node;
        }}
      />
      {/* 몸 뒤를 지나는 줄 */}
      <path
        {...ropeProps}
        ref={(node) => {
          elementsRef.current.ropeBack = node;
        }}
      />
      {/* 아이: 머리, 몸, 팔(손잡이까지), 다리 */}
      <g
        ref={(node) => {
          elementsRef.current.body = node;
        }}
      >
        <rect x="104" y="256" width="12" height="40" rx="5" fill="#3d5a99" />
        <rect x="124" y="256" width="12" height="40" rx="5" fill="#3d5a99" />
        <rect x="100" y="290" width="20" height="8" rx="4" fill="#fbf7ee" stroke="#c9bfa8" />
        <rect x="120" y="290" width="20" height="8" rx="4" fill="#fbf7ee" stroke="#c9bfa8" />
        <rect x="98" y="150" width="44" height="112" rx="16" fill="#f0c32a" />
        <line
          x1="102"
          y1="162"
          x2={HAND_LEFT.x}
          y2={HAND_LEFT.y}
          stroke="#f0c32a"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <line
          x1="138"
          y1="162"
          x2={HAND_RIGHT.x}
          y2={HAND_RIGHT.y}
          stroke="#f0c32a"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <circle cx={HAND_LEFT.x} cy={HAND_LEFT.y} r="7" fill="#f2c9a0" />
        <circle cx={HAND_RIGHT.x} cy={HAND_RIGHT.y} r="7" fill="#f2c9a0" />
        <circle cx="120" cy="124" r="22" fill="#f2c9a0" />
        <path
          d="M98 122c0-20 12-28 22-28s22 8 22 28c-8-10-14-14-22-14s-14 4-22 14z"
          fill="#3a2a22"
        />
        <circle cx="112" cy="128" r="2.4" fill="#3a2a22" />
        <circle cx="128" cy="128" r="2.4" fill="#3a2a22" />
      </g>
      {/* 몸 앞을 지나는 줄 */}
      <path
        {...ropeProps}
        ref={(node) => {
          elementsRef.current.ropeFront = node;
        }}
      />
    </svg>
  );
}
