export class UserFacingError extends Error {
  override name = "UserFacingError";
}

export function messageFor(cause: unknown): string {
  if (cause instanceof UserFacingError) return cause.message;
  console.error(cause);
  return "Something went wrong in this page. Reload it and try again.";
}
