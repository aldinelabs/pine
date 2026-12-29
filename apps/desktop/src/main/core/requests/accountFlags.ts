import {
  GET_ACCOUNT_FLAGS_CHANNEL,
  type AccountFlagValues,
} from "../../../shared/accountFlags";
import type { PineCore } from "../pineCore";

export function registerAccountFlagRequests(
  core: Pick<PineCore, "handle" | "flags">,
): void {
  core.handle(GET_ACCOUNT_FLAGS_CHANNEL, (): AccountFlagValues => core.flags);
}
