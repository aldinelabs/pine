import { z } from "zod";
import {
  ANSWER_DEVICE_LINK_REQUEST_CHANNEL,
  GET_DEVICE_LINK_REQUESTS_CHANNEL,
  type DeviceLinkRequest,
} from "../../../shared/deviceLinks";
import type { PineCore } from "../pineCore";

const AnswerSchema = z.object({ id: z.uuid(), allow: z.boolean() });

/**
 * What a browser may do as well. Listing, removing and opening devices belong
 * to the desktop app; see `main/desktop/deviceLinks.ts`.
 */
export function registerDeviceLinkRequests(
  core: Pick<PineCore, "handle" | "remote">,
): void {
  core.handle(GET_DEVICE_LINK_REQUESTS_CHANNEL, (): DeviceLinkRequest[] =>
    core.remote.requests.list(),
  );
  core.handle(
    ANSWER_DEVICE_LINK_REQUEST_CHANNEL,
    (_context, request: unknown): void => {
      const { id, allow } = AnswerSchema.parse(request);
      core.remote.requests.answer(id, allow);
    },
  );
}
