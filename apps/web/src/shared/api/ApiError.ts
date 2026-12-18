import type { ErrorCode } from "@chagok/contracts";

export type ApiErrorDetail = { path: (string | number)[]; message: string };

/** API 오류. 응답을 받지 못한 네트워크 오류는 `code: "NETWORK"`, `status: 0`이에요. */
export class ApiError extends Error {
  readonly code: ErrorCode | "NETWORK";
  readonly status: number;
  readonly details: ApiErrorDetail[] | undefined;

  constructor(params: {
    code: ErrorCode | "NETWORK";
    message: string;
    status: number;
    details?: ApiErrorDetail[];
  }) {
    super(params.message);
    this.name = "ApiError";
    this.code = params.code;
    this.status = params.status;
    this.details = params.details;
  }
}
