import { randomUUID } from "node:crypto";
import { AccountError } from "@pine/tessera-client";
import type { AccessTokenReply, AgentWorkerMessage } from "./protocol";

/**
 * Asks the main process for the signed-in account's access token. The agent
 * never holds the refresh token and keeps no copy of the access token.
 */
export class AccessTokenRequests {
  private readonly pending = new Map<
    string,
    { resolve: (token: string) => void; reject: (error: Error) => void }
  >();

  constructor(private readonly post: (message: AgentWorkerMessage) => void) {}

  request(rejected?: string): Promise<string> {
    const requestId = randomUUID();
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      this.post({
        type: "access-token:request",
        requestId,
        ...(rejected === undefined ? {} : { rejected }),
      });
    });
  }

  resolve(requestId: string, reply: AccessTokenReply): void {
    const pending = this.pending.get(requestId);
    if (!pending) return;
    this.pending.delete(requestId);
    if (reply.ok) pending.resolve(reply.token);
    else pending.reject(new AccountError(reply.code, reply.message));
  }
}
