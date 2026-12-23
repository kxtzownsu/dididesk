export type LogEntry = {
  level: "error" | "warn";
  message: string;
  error?: string;
  route?: string;
  machineId?: string;
};
export type Log = (entry: LogEntry) => void;

export function withoutQueryParameters(message: string): string {
  return message.split("\nparams:")[0] ?? "";
}

function causeOf(error: Error): string {
  return error.cause instanceof Error ? ` (${describeError(error.cause)})` : "";
}

export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error";
  return `${error.name}: ${withoutQueryParameters(error.message)}${causeOf(error)}`;
}

export const jsonLog: Log = (entry) => {
  console[entry.level](JSON.stringify(entry));
};
