export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error";
  const message = error.message.split("\nparams:")[0] ?? "";
  const cause = error.cause instanceof Error ? ` (${describeError(error.cause)})` : "";
  return `${message}${cause}`;
}
