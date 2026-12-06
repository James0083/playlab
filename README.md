# playlab

james-playlab.com 미니게임 모노레포. 계획과 결정 사항은 [minigames-dev-plan.md](minigames-dev-plan.md)에 있습니다.

| 폴더 | 내용 | 배포 |
|---|---|---|
| `minigames-engine/` | `@minigames/engine`: 훅, 공통 컴포넌트, Supabase 래퍼, `supabase/migrations` | 배포 안 함 (`workspace:*`) |
| `minigames-home/` | 홈(정적) + 라우터 Worker. 게임 목록 단일 소스는 `lib/games.ts` | wrangler |
| `game-tteokchigi/` | 떡치기 (Vite + React). 판정 규칙은 `src/rules.ts` | Cloudflare Pages |
| `game-dalgona/` | 달고나 뽑기. 모양은 `src/shapes.ts`, 따라 그리기 판정은 `src/trace.ts` | Cloudflare Pages |
| `game-bubble-tea/` | 버블티 흔들기. 흔들기 규칙은 `src/rules.ts`, 컵 그림은 `src/Cup.tsx` | Cloudflare Pages |
| `game-jjajang/` | 짜장면 비비기. 회전·뭉침 규칙은 `src/rules.ts`, 그릇 그림은 `src/Bowl.tsx` | Cloudflare Pages |
| `game-paengi/` | 팽이 돌리기. 돌리기·균형 규칙은 `src/rules.ts`, 판과 팽이 그림은 `src/Dish.tsx` | Cloudflare Pages |
| `game-jegi/` | 제기차기. 킥 시각·판정·점수는 `src/rules.ts`, 제기 높이는 `src/motion.ts`, 장면 그림은 `src/Scene.tsx` | Cloudflare Pages |
| `game-jumprope/` | 줄넘기. 줄 시각·판정·점수는 `src/rules.ts`, 줄·점프 위치는 `src/motion.ts`, 장면 그림은 `src/Scene.tsx` | Cloudflare Pages |
| `templates/game/` | 새 게임 템플릿(10초 탭 세기 예시). `pnpm new-game`이 복사한다 | 배포 안 함 |

요구 사항: Node 24, pnpm 12.15.0 (`packageManager` 필드에 고정)

```sh
pnpm install
pnpm dev          # http://localhost:5173 — 홈(/)과 모든 게임(/games/<slug>/)을 배포와 같은 경로로 띄운다
pnpm test         # 엔진·홈·Worker·게임 규칙 테스트
pnpm typecheck
pnpm build        # 엔진 → 홈/게임 순서로 빌드
pnpm build:pages  # GitHub Pages용 사이트를 pages-dist/에 만든다(경로 앞부분 /playlab/)
pnpm check        # 커밋 전: 포맷 검사 → lint → 타입 검사 → 테스트
```

코딩 규칙은 [CONVENTIONS.md](CONVENTIONS.md)를 따릅니다.

Supabase 없이도 동작합니다(로컬 최고기록만 사용). 연결하려면 `game-tteokchigi/.env.example`을 `.env`로 복사해 값을 채우고
`minigames-engine/supabase/migrations/0001_init.sql`을 적용하세요.

## 패키지 버전 규칙

안정적이고 사용량이 일정 이상인 버전 중 최신을 쓰고, 정확한 버전으로 고정합니다.

- 정식 릴리스만 쓴다
- 게시 후 14일 이상 지난 버전만 쓴다. `pnpm-workspace.yaml`의 `minimumReleaseAge`로 강제된다
- 해당 버전의 주간 다운로드가 100만 이상이어야 한다
- 새 메이저 버전은 출시 후 60일이 지나야 쓴다

## 임시 배포 (GitHub Pages)

Cloudflare 배포 전까지 https://james0083.github.io/playlab/ 에 홈과 모든 게임을 올립니다. `main`에 push하면 GitHub Actions가 검사 → 빌드 → 배포합니다. 처음 한 번은 저장소 Settings → Pages → Source를 **GitHub Actions**로 바꿔야 합니다. 자세한 내용은 [minigames-dev-plan.md](minigames-dev-plan.md#github-pages-임시-배포-cloudflare-전까지)에 있습니다.

## 새 게임 추가

```sh
pnpm new-game --slug bubble-tea --name BubbleTea --prefix bt --title "버블티 흔들기"
pnpm install
```

템플릿(`templates/game`)을 `game-<slug>`로 복사하고 이름·경로·CSS 접두사를 바꿉니다. 이후 단계(홈 목록 추가, Pages 프로젝트, Supabase `games` 행, 배포)는 [minigames-dev-plan.md의 새 게임 추가 체크리스트](minigames-dev-plan.md#새-게임-추가-체크리스트)를 따릅니다.
