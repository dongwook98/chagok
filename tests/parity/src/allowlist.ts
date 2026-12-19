import type { ErrorCode } from "@chagok/contracts";

/** 한 서버가 이 요청에서 보여야 하는 모습. `errorCode`를 적으면 오류 코드도 확인해요 */
export type Expectation = { status: number; errorCode?: ErrorCode };

/**
 * 의도된 차이. 조용히 무시하지 않고 **이유**와 **각 서버가 보여야 하는 모습**을 적어 둬요.
 * 테스트는 두 서버가 정확히 이 모습일 때만 통과해서, 어느 쪽이든 바뀌면 허용 목록을 다시 보게 돼요.
 */
export type AllowedDifference = {
  id: string;
  reason: string;
  expected: { mock: Expectation; api: Expectation };
};

const MOCK_AUTH_REASON =
  "목업은 M1 설계상 세션 쿠키 검사를 `GET /auth/me`에서만 해요 (API-SPEC 300줄: 쿠키 플래그로 로그인 상태만 표시, 화면 보호는 Next proxy가 해요). 실제 api는 API-SPEC 1절대로 로그인·가입·로그아웃·health 말고 모든 엔드포인트가 세션을 요구해서 전역 가드가 먼저 401을 줘요. 목업에 가드를 넣으면 목업이 로그인 없이도 화면이 뜨는 개발 흐름(`AUTH_REQUIRE_SESSION` 기본 꺼짐)과 스크린샷 시나리오가 깨져서 목업은 그대로 둬요.";

export const ALLOWED_DIFFERENCES = {
  /** 쿠키 없는 조회: 목업은 데이터를 줘요 */
  noSessionRead: {
    id: "mock-no-session-gate:read",
    reason: MOCK_AUTH_REASON,
    expected: {
      mock: { status: 200 },
      api: { status: 401, errorCode: "UNAUTHORIZED" },
    },
  },
  /** 쿠키 없는 쓰기(잘못된 본문): 목업은 검증부터 해서 400, api는 가드가 먼저라 401 */
  noSessionWrite: {
    id: "mock-no-session-gate:write",
    reason: `${MOCK_AUTH_REASON} (본문을 일부러 틀리게 보내서 목업이 데이터를 바꾸지 않게 해요)`,
    expected: {
      mock: { status: 400, errorCode: "VALIDATION_ERROR" },
      api: { status: 401, errorCode: "UNAUTHORIZED" },
    },
  },
  /** JSON으로는 유효하지만 객체가 아닌 본문(빈 문자열·null·숫자): 상태·오류 코드는 같고 details만 달라요 */
  bodyNotObject: {
    id: "body-parser-strict:non-object-json",
    reason:
      "api는 Express body-parser(strict)가 먼저 읽어요. 최상위가 객체·배열이 아닌 JSON(null·숫자)은 `깨진 JSON`으로 보고(목업과 같은 `expected object, received undefined`가 나가요), 빈 문자열은 빈 객체로 읽어서 필드별 검증 오류가 나가요. 목업은 `request.json()` 결과(`null`·숫자·`undefined`)를 그대로 스키마에 넣어서 사유 문구가 달라요. 둘 다 400 `VALIDATION_ERROR`이고, 웹 화면은 이런 본문을 보내지 않아서 body-parser를 바꾸는 비용(앱 전역 파서 교체)만큼의 가치가 없다고 보고 남겨요.",
    expected: {
      mock: { status: 400, errorCode: "VALIDATION_ERROR" },
      api: { status: 400, errorCode: "VALIDATION_ERROR" },
    },
  },
  /** 같은 쿼리 파라미터를 두 번 보냄(`?from=a&from=b`) */
  repeatedQueryParam: {
    id: "repeated-query-param",
    reason:
      "목업은 `Object.fromEntries(searchParams)`라서 마지막 값을 쓰고, api는 Express 쿼리 파서가 배열로 만들어서 스키마가 거절해요(400). 명세에 없는 입력이고 웹은 파라미터를 겹쳐 보내지 않아요. 모호한 입력을 조용히 받아주는 것보다 거절하는 쪽이 안전해서 api를 목업에 맞추지 않아요.",
    expected: {
      mock: { status: 200 },
      api: { status: 400, errorCode: "VALIDATION_ERROR" },
    },
  },
  /** 같은 이메일로 두 번 가입 */
  duplicateSignup: {
    id: "mock-signup-no-user-store",
    reason:
      "목업은 가입한 사용자를 저장하지 않고 형식만 맞으면 성공해요(API-SPEC 300줄, 중복 이메일은 `taken@example.com`으로만 재현). 실제 api는 이메일 유니크라서 두 번째 가입이 409 `CONFLICT`예요.",
    expected: {
      mock: { status: 201 },
      api: { status: 409, errorCode: "CONFLICT" },
    },
  },
} satisfies Record<string, AllowedDifference>;
