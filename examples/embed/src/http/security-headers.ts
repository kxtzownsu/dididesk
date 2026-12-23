import type { MiddlewareHandler } from "hono";

export function contentSecurityPolicy(openDeskOrigin: string): string {
  const signalingOrigin = openDeskOrigin.replace(/^http/, "ws");
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self' ${signalingOrigin}`,
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(openDeskOrigin: string): MiddlewareHandler {
  const headers = {
    "content-security-policy": contentSecurityPolicy(openDeskOrigin),
    "x-content-type-options": "nosniff",
    "referrer-policy": "same-origin",
    "cache-control": "no-store",
  };
  return async (context, next) => {
    await next();
    for (const [name, value] of Object.entries(headers)) context.header(name, value);
  };
}
