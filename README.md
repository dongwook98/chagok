<img src="assets/icon.svg" width="64" height="64" alt="">

# 차곡 (chagok)

소상공인을 위한 무료 매장 운영 관리 웹앱. 하루하루 매장 기록이 차곡차곡 쌓여요.

- 확정된 제품·디자인 결정: [docs/design/DECISIONS.md](docs/design/DECISIONS.md)
- 작업 규칙: [AGENTS.md](AGENTS.md) / 실행 계획: [docs/exec-plans/active/001-mvp.md](docs/exec-plans/active/001-mvp.md)

## 실행 방법

필요한 것: pnpm (Node 26은 `pnpm install` 때 pnpm이 받아요)

```bash
pnpm i        # 의존성 설치
pnpm dev      # http://localhost:3000
pnpm verify   # typecheck + lint + test
```
