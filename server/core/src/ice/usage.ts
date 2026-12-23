export type RelayUsage = {
  isExhausted(userHash: string, at: Date): Promise<boolean>;
  record(userHash: string, seconds: number, at: Date): Promise<void>;
};
