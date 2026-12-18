# Bejeweled

이웃한 보석을 바꿔 같은 보석 3개 이상을 한 줄로 만드는 매치-3 퍼즐 게임입니다. Palm OS 시절 Diamond Mine(2001)이 Bejeweled가 된 계보의 웹 버전으로, [sokoban-web](https://github.com/wall72/sokoban-web), [rushhour-web](https://github.com/wall72/rushhour-web), [lightsout-web](https://github.com/wall72/lightsout-web), [samegame-web](https://github.com/wall72/samegame-web), [fruitsnine-web](https://github.com/wall72/fruitsnine-web), [summing-web](https://github.com/wall72/summing-web)과 같은 인프라 위에 만들었습니다. 설치나 빌드 없이 정적 HTML/CSS/바닐라 JS로 동작합니다.

**플레이:** https://wall72.github.io/bejeweled-web/

## 게임 방법

- 8×8 보드에 보석이 가득 차 있습니다. 시작 버튼을 누르면 **60초** 타이머가 돌기 시작합니다.
- 이웃한 두 보석을 바꿉니다(탭-탭, 스와이프/드래그, 방향키+Enter). 같은 보석 3개 이상이 한 줄이 되면 사라지고, 위 보석이 떨어지며 새 보석이 채워집니다. 줄이 안 만들어지는 교환은 되돌아갑니다.
- **점수 공식:** `(사라진 보석 수 × 10점 + 매치 보너스) × 연쇄 단계`
  - 4개 매치 보너스 +40점, 5개 매치 보너스 +100점, 6개부터 하나당 +50점 추가
  - L/T자 모양에서 겹친 보석은 한 번만 세지만, 각 줄의 보너스는 따로 받습니다
  - 연쇄(캐스케이드)가 이어지면 그 단계 전체가 배가 됩니다: 2연쇄 ×2, 3연쇄 ×3 …
- 시간이 끝나면 결과 화면에서 이름을 입력해 기록을 저장합니다. "익명으로 저장"도 가능합니다.
- **모드:** 보통은 보석 7종, 어려움은 8종이라 매치가 더 드뭅니다. 둘 다 60초이고, 기록과 최고 기록은 모드별로 따로 저장됩니다. 진행 중에 모드를 바꾸면 현재 게임이 사라집니다(확인 대화상자).
- 힌트는 게임당 3회까지 쓸 수 있으며 가능한 교환 두 칸을 강조합니다. 만들 수 있는 매치가 없으면 보드가 자동으로 섞이고 안내가 뜹니다.
- 처음 배치는 매치가 미리 만들어져 있지 않고 가능한 수가 최소 하나 있도록 보장됩니다.

## 주요 기능

- 세로/가로 화면에 대응하는 반응형 레이아웃, 모바일 탭-탭·스와이프, 키보드 조작(방향키 커서 + Enter 선택)
- 순수 로직(`logic.js`) 분리: 보드 생성 보장, 교환 검증, 매치 탐지(4/5개 포함), 연쇄 해소, 점수 공식, 셔플 보장 — 단위 테스트가 모드별 보드 1,000개씩과 교환 1,000회 시뮬레이션으로 검증
- 보석마다 색과 모양을 다르게 해 색 구분이 어려워도 모양으로 구분 가능
- 게임 종료 시 사용자명 입력 (최대 12자, 다음 게임에 기억)
- 모드별로 최대 20개까지 저장되는 리더보드: 기본은 기기별 로컬 저장, `config.js`에 Google Apps Script URL을 설정하면 서버(Google 스프레드시트) 공유 리더보드 (GitHub Pages/로컬/자체 서버 어디서나 동일, 서버 장애 시 로컬로 대체. 설정 방법: `server/apps-script/README.md`. GitHub Pages 배포 시에는 레포 변수 `LEADERBOARD_API_URL`로 주입되며, 실제 URL은 커밋하지 않습니다)
- `localStorage` 키는 전부 `bejeweled.` 접두사 (같은 오리진의 다른 게임과 충돌 방지)
- English/한국어 UI (기본 English, 헤더의 EN|KO 토글로 전환)와 How to Play 팝업
- PWA: 홈 화면에 설치하고 오프라인에서도 실행. 실제 PNG `apple-touch-icon.png`(180×180)를 포함하고, 아이콘 링크에는 게임별 쿼리(`?v=bejeweled2`)를 붙여 Safari 즐겨찾기의 도메인 단위 아이콘 캐시를 피합니다
- 단위 테스트 + Playwright E2E 테스트, GitHub Pages 자동 배포

## 로컬 실행

`index.html`을 브라우저에서 바로 열어도 되지만, 로컬 서버로 여는 것을 권장합니다.

```bash
python3 -m http.server 8000
# 또는
npx http-server -p 8000
```

브라우저에서 `http://localhost:8000`을 엽니다.

## 테스트

```bash
npm test                 # 단위 테스트 (Node 내장 러너, Node 18 이상)
npm ci                   # E2E 준비: 의존성 설치
npx playwright install chromium
npm run test:e2e         # Playwright E2E (모바일/데스크톱)
```

- 단위 테스트: 보드 생성 보장(모드별 1,000개: 초기 매치 없음 + 가능한 수 존재), 매치 탐지(4/5개, L자), 교환 검증, 점수 공식, 연쇄 해소, 셔플 보장(같은 보석 구성 유지), 교환 1,000회 시뮬레이션, 리더보드 정렬(점수 내림차순·모드별 상위 20개), Apps Script 검증/정렬
- E2E 테스트(`e2e/game.spec.js`): 보드 배치와 셸 캐시 버전(`bejeweled-v1`), 시작·힌트·탭-탭 득점, 어려움 모드, 기록 화면, 언어 전환, 게임 방법 팝업

## 배포

`main` 브랜치에 푸시하면 `.github/workflows/pages.yml`이 단위·E2E 테스트를 실행하고, 모두 통과하면 GitHub Pages에 배포합니다. 처음 한 번은 레포 **Settings > Pages > Source를 GitHub Actions로** 설정해야 합니다. 리더보드 URL은 푸시 전에 레포 변수 `LEADERBOARD_API_URL`에 등록하는 것을 권장합니다(첫 배포부터 연결 상태가 되도록).

## 제한 사항

- 힌트 3회와 자동 셔플은 웹 버전에서 추가한 기능입니다. 효과음은 없습니다.
- 캐스케이드 운 비중이 있어 판마다 점수 분산이 큽니다. 리더보드는 점수 추격용입니다.
- 서버 리더보드는 선택 사항이며 URL을 설정해야 동작합니다. 기록은 서버에서 재현 검증하지 않습니다(모드와 점수 범위만 검사).

## 크레딧과 라이선스

- 원작 계보: Diamond Mine (Palm OS, 2001) → Bejeweled (PopCap). 보석은 이미지 없이 CSS 도형으로 그립니다.
- 코드: [MIT License](LICENSE)
