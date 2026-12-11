import type { ApiError, ErrorCode } from "./schemas";

const STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  UPSTREAM_UNAVAILABLE: 503,
};

export function apiError(code: ErrorCode, message: string, retryAfterS?: number): Response {
  const body: ApiError = { error: { code, message, retry_after_s: retryAfterS } };
  return Response.json(body, {
    status: STATUS[code],
    headers: retryAfterS ? { "Retry-After": String(retryAfterS) } : undefined,
  });
}
