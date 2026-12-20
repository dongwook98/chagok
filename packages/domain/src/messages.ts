/**
 * 서버(목업·api)가 만드는 오류 문구. 같은 문구를 web이 `ERR`로 다시 내보내서,
 * 화면이 서버 message를 그대로 보여줄지 판단할 때 같은 값끼리 비교해요.
 */
export const ERROR_MESSAGES = {
  LOGIN_FAILED: "이메일 또는 비밀번호를 확인해 주세요",
  CONFLICT_EMAIL: "이미 가입된 이메일이에요",
  CONFLICT_CATEGORY_NAME: "이미 있는 카테고리예요",
  CONFLICT_LAST_CATEGORY: "카테고리는 하나 이상 있어야 해요",
  CONFLICT_ALREADY_CLOSED: "이미 마감한 날이에요",
  CONFLICT_NOT_CLOSED: "마감하지 않은 날이에요",
  DEMO_READ_ONLY: "둘러보기에서는 저장할 수 없어요. 가입하면 내 매장으로 쓸 수 있어요",
  ARCHIVED_CATEGORY: "삭제한 카테고리는 새 지출에 쓸 수 없어요",
} as const;
