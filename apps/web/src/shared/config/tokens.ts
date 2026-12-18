/**
 * globals.css 토큰의 hex 미러. 디자인 미리보기(/design)와 대비 테스트에서 써요.
 * 값을 바꾸면 globals.css와 docs/design/COLOR-TYPOGRAPHY.md도 같이 고쳐요 (tokens.test.ts가 일치를 검사해요).
 */
export const LIGHT_TOKENS = {
  background: "#F3F4F2",
  surface: "#FFFFFF",
  "surface-sunken": "#ECEEEB",
  border: "#E3E6E2",
  text: "#191C1A",
  "text-sub": "#66706B",
  "text-disabled": "#A3ABA7",
  primary: "#0B7D56",
  "primary-hover": "#09704D",
  "primary-pressed": "#075E40",
  "primary-foreground": "#FFFFFF",
  "primary-tint": "#E1F4EC",
  "primary-on-dark": "#3CC48C",
  expense: "#5C6561",
  "expense-tint": "#ECEEEB",
  warning: "#B4471E",
  "warning-tint": "#FCEDE6",
  danger: "#C8372D",
  "danger-tint": "#FCEBEA",
} as const;

export const DARK_TOKENS = {
  background: "#121513",
  surface: "#1B1F1D",
  "surface-sunken": "#232825",
  border: "#2C322F",
  text: "#EEF1EF",
  "text-sub": "#9BA59F",
  "text-disabled": "#5E6762",
  primary: "#3CC48C",
  "primary-hover": "#52CF9C",
  "primary-pressed": "#2FA877",
  "primary-foreground": "#0B1F16",
  "primary-tint": "#16352A",
  "primary-on-dark": "#3CC48C",
  expense: "#A3ABA7",
  "expense-tint": "#232825",
  warning: "#F0875A",
  "warning-tint": "#3A2118",
  danger: "#F07068",
  "danger-tint": "#3A1C1A",
} as const;

export type TokenName = keyof typeof LIGHT_TOKENS;
