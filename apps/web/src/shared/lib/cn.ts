import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * globals.css `@theme`의 타입 스케일(--text-*). tailwind-merge가 이 이름들을
 * 글자 색으로 오인하지 않도록 font-size 그룹에 등록해요. 스케일을 바꾸면 여기도 고쳐요.
 */
export const FONT_SIZE_TOKENS = [
  "display",
  "display-sm",
  "title-1",
  "title-2",
  "title-3",
  "body",
  "body-strong",
  "label",
  "caption",
  "micro",
] as const;

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: [...FONT_SIZE_TOKENS] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
