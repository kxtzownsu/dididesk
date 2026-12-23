import { fromBase64Url, GrantClaims } from "@opendesk/grants";
import { Token } from "@opendesk/protocol";
import { is, parse } from "valibot";
import { OpenDeskError } from "../errors.ts";

const RENEWAL_MARGIN_SECONDS = 30;

export type GrantRequest = { viewerKey: string };
export type GetGrant = (request: GrantRequest) => Promise<string>;
export type Grant = { token: string; canControl: boolean };

function readClaims(token: string): GrantClaims {
  const payload = token.split(".")[1] ?? "";
  return parse(GrantClaims, JSON.parse(new TextDecoder().decode(fromBase64Url(payload))));
}

export class GrantSource {
  private current: { grant: Grant; renewAt: number } | null = null;

  constructor(
    private readonly getGrant: GetGrant,
    private readonly machineId: string,
    private readonly viewerKey: string,
  ) {}

  async get(): Promise<Grant> {
    if (this.current && Date.now() < this.current.renewAt) return this.current.grant;
    const token = await this.request();
    const claims = this.check(token);
    const lifetime = claims.exp - claims.iat;
    const usable = Math.max(lifetime - RENEWAL_MARGIN_SECONDS, lifetime / 2);
    const grant = { token, canControl: claims.perm.includes("control") };
    this.current = { grant, renewAt: Date.now() + usable * 1000 };
    return grant;
  }

  discard(): void {
    this.current = null;
  }

  private async request(): Promise<string> {
    try {
      return await this.getGrant({ viewerKey: this.viewerKey });
    } catch (cause) {
      throw new OpenDeskError("grant-failed", "getGrant did not return a grant", { cause });
    }
  }

  private check(token: string): GrantClaims {
    if (!is(Token, token)) {
      throw new OpenDeskError("grant-failed", "getGrant returned something that is not a token");
    }
    let claims: GrantClaims;
    try {
      claims = readClaims(token);
    } catch (cause) {
      throw new OpenDeskError("grant-failed", "The grant could not be read", { cause });
    }
    if (claims.vk !== this.viewerKey) {
      throw new OpenDeskError("grant-failed", "The grant names a different viewer key");
    }
    if (claims.aud !== this.machineId) {
      throw new OpenDeskError("grant-failed", "The grant names a different machine");
    }
    return claims;
  }
}
