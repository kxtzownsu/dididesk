export type RelayUsage = {
  reserve(accountHash: string, seconds: number, at: Date): Promise<boolean>;
  giveBack(accountHash: string, seconds: number, at: Date): Promise<void>;
};
