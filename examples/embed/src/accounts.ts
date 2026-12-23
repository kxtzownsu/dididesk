export type Plan = "paid" | "free";
export type User = { id: string; plan: Plan };

const ACCOUNTS: (User & { password: string })[] = [
  { id: "ada", password: "ada-demo-password", plan: "paid" },
  { id: "grace", password: "grace-demo-password", plan: "free" },
];

export function findUser(id: string): User | null {
  const account = ACCOUNTS.find((candidate) => candidate.id === id);
  return account ? { id: account.id, plan: account.plan } : null;
}

export function checkPassword(id: string, password: string): User | null {
  const matches = ACCOUNTS.some((account) => account.id === id && account.password === password);
  return matches ? findUser(id) : null;
}
