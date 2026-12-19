# 차곡 문서 목차

| 영역      | 문서                                                                 | 설명                                                                                                                                   |
| --------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 제품      | [product/PRD.md](product/PRD.md)                                     | 문제, 사용자, 목표·비목표, 기능 요구사항(ID·인수 기준), 결정된 질문                                                                    |
| 아키텍처  | [architecture/ARCHITECTURE.md](architecture/ARCHITECTURE.md)         | 시스템 개요, 도메인 맵, 데이터 흐름, 상태 관리, MSW, 인증, 배포 후보                                                                   |
| 아키텍처  | [architecture/DATA-MODEL.md](architecture/DATA-MODEL.md)             | ERD, 엔티티별 필드·제약, 파생 값 규칙                                                                                                  |
| API       | [api/API-SPEC.md](api/API-SPEC.md)                                   | `/api/v1` 엔드포인트, 오류 envelope, 예시, M1 MSW 구현 메모                                                                            |
| 디자인    | [design/DECISIONS.md](design/DECISIONS.md)                           | 확정된 제품·디자인 결정 (기준 문서)                                                                                                    |
| 디자인    | [design/BRAND-GUIDE.md](design/BRAND-GUIDE.md)                       | 심볼·워드마크·로고 사용 규칙                                                                                                           |
| 디자인    | [design/DESIGN-SYSTEM.md](design/DESIGN-SYSTEM.md)                   | 디자인 시스템 개요                                                                                                                     |
| 디자인    | [design/COLOR-TYPOGRAPHY.md](design/COLOR-TYPOGRAPHY.md)             | 색·타이포 토큰                                                                                                                         |
| 디자인    | [design/COMPONENT-GUIDE.md](design/COMPONENT-GUIDE.md)               | 컴포넌트 가이드                                                                                                                        |
| 디자인    | [design/RESPONSIVE-GUIDE.md](design/RESPONSIVE-GUIDE.md)             | 반응형 규칙                                                                                                                            |
| 화면      | [screens/README.md](screens/README.md)                               | 화면별 설계서 (대시보드·매출·지출·재고·마감·설정·인증·＋입력 시트): 레이아웃, 데이터, 상태, 검증, 문구, 접근성                         |
| 흐름      | [USER-FLOWS.md](USER-FLOWS.md)                                       | 가입→첫 매출, ＋입력, 일일 마감, 재고 조정, 인증 가드 (mermaid)                                                                        |
| 문구      | [UX-WRITING.md](UX-WRITING.md)                                       | 톤 규칙, 숫자·날짜 표기, 오류·검증·빈 상태·토스트·확인 문구 (키 기반)                                                                  |
| 용어      | [GLOSSARY.md](GLOSSARY.md)                                           | 한글 용어 ↔ 코드 이름 (DATA-MODEL·API-SPEC과 일치)                                                                                     |
| 실행 계획 | [exec-plans/active/001-mvp.md](exec-plans/active/001-mvp.md)         | MVP(UI + MSW) 진행 순서와 완료 기준                                                                                                    |
| 실행 계획 | [exec-plans/active/002-backend.md](exec-plans/active/002-backend.md) | 백엔드(NestJS + PostgreSQL) 진행 순서와 완료 기준                                                                                      |
| 실행 계획 | [exec-plans/active/002-backend.md](exec-plans/active/002-backend.md) | M2 백엔드(NestJS + Prisma) 진행 순서와 결정                                                                                            |
| 컨벤션    | [conventions/README.md](conventions/README.md)                       | 주제별 코딩 결정 규칙(구조·컴포넌트·상태·훅·타입·TanStack Query·CSR/SSR·라이브러리), 도메인 정확성, 함정, 입력 UX, 에이전트 체크리스트 |
| 작업 흐름 | [CONTRIBUTING.md](CONTRIBUTING.md)                                   | 이슈 → 브랜치 → 커밋 → PR → CI → 리뷰 → 머지 규칙                                                                                      |

충돌하면 [DECISIONS.md](design/DECISIONS.md)가 우선해요.
