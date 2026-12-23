export type ContractServer = {
  baseUrl: string;
  clientHeaders: (address: string) => Record<string, string>;
  stop: () => Promise<void>;
};
export type StartServer = (environment: Record<string, string>) => Promise<ContractServer>;

export type ContractRunner = {
  describe: (name: string, body: () => void) => void;
  test: (name: string, body: () => Promise<void>) => void;
  beforeAll: (body: () => Promise<void>) => void;
  afterAll: (body: () => Promise<void>) => void;
};
export type Section = (runner: ContractRunner, server: () => ContractServer) => void;

export const PUBLIC_ORIGIN = "https://opendesk.example";
export const COTURN_URLS = ["turn:turn.example:3478?transport=udp", "turns:turn.example:5349"];
export const COTURN_SECRET = "contract-coturn-secret";

export const contractEnvironment: Record<string, string> = {
  SERVER_NAME: "Contract Desk",
  PUBLIC_ORIGIN,
  AUTH_SECRET: "contract-auth-secret-0123456789abcdef",
  SIGNUP: "open",
  ROUTES: "cloudflare,coturn,direct",
  COTURN_URLS: COTURN_URLS.join(","),
  COTURN_SECRET,
};
