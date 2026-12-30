import {
  defineTool,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { PineApprovalMode } from "../shared/agent";
import {
  MAX_REQUESTED_FOLDERS,
  REQUEST_FOLDER_ACCESS_TOOL_NAME,
  answeredFolders,
  type FolderAccessRequest,
  type FolderAccessState,
  type FolderGrant,
} from "../shared/folderAccess";
import {
  coversFolder,
  distinctFolders,
  folderProblem,
  isRefused,
  resolveFolder,
  type FolderAccessPlaces,
  type FolderProblem,
} from "./folderAccess";
import type { GateDecision } from "./protocol";

export interface PineFolderAccessContext {
  places: FolderAccessPlaces;
  /** False in a conversation without a project. */
  canAddToProject: boolean;
  getState(): FolderAccessState;
  getLocale(): "en-US" | "zh-CN";
  /** Shows the user the card; the runtime records what they decide. */
  request(input: {
    toolCallId: string;
    subject: string;
    description: string;
    folderAccess: FolderAccessRequest;
    signal?: AbortSignal;
  }): Promise<GateDecision>;
}

const PROBLEMS: Record<FolderProblem, string> = {
  disk: "a whole disk cannot be opened",
  home: "the whole home folder, or a folder around it, cannot be opened",
  "pine-data": "it is, contains or lies in Pine's own data",
  keys: "it is, contains or lies in a place that holds keys or sign-ins",
  "unsupported-name":
    "its path has characters that Pine's sandbox cannot express",
};

/** The folders as the user reads them where the card shows only text. */
function folderList(
  folders: readonly FolderGrant[],
  locale: "en-US" | "zh-CN",
): string {
  return folders
    .map(({ access, path }) =>
      locale === "zh-CN"
        ? `${path}（${access === "read-only" ? "只读" : "可读写"}）`
        : `${path} (${access})`,
    )
    .join("\n");
}

function lines(folders: readonly FolderGrant[]): string {
  return folders
    .map(({ access, path }) => `- ${JSON.stringify(path)} (${access})`)
    .join("\n");
}

/**
 * `request_folder_access`: opens folders outside the project to this
 * conversation's ordinary tools. Only the user can agree to it, never the
 * automatic reviewer. The definition is the same in every approval mode, so
 * switching modes keeps the cached prompt prefix.
 */
export function createFolderAccessToolDefinition(
  context: PineFolderAccessContext,
  {
    cwd,
    getApprovalMode,
    openFolders,
    privilegedShellName,
  }: {
    cwd: string;
    getApprovalMode: () => PineApprovalMode;
    /** Every folder the ordinary tools can use now. */
    openFolders: () => Promise<readonly FolderGrant[]>;
    privilegedShellName: string;
  },
): ToolDefinition {
  const answer = (text: string, granted: readonly FolderGrant[] = []) => ({
    content: [{ type: "text" as const, text }],
    details: { granted: [...granted] },
  });
  return defineTool({
    name: REQUEST_FOLDER_ACCESS_TOOL_NAME,
    label: "Request Folder Access",
    description: `Ask the user to open one or more folders outside the project to this conversation, so that file tools and the ordinary shell work in them as in the project, instead of each access needing its own approval to leave it. Use it when the task needs repeated reads or writes in the same outside folder; for a single access, use ${privilegedShellName}, which asks for that call alone. Request the narrowest folders and the least access that cover the work, all in one call, because each request interrupts the user. The user decides on every request, can leave out folders or lower the access, and can take a folder back later; the result says what was opened. A whole disk, the whole home folder, places that hold keys or sign-ins, and Pine's own data cannot be requested. In YOLO and Autonomous Work no request is shown, and the result says how to go on.`,
    promptSnippet: `Use ${REQUEST_FOLDER_ACCESS_TOOL_NAME} to ask the user for lasting access to outside folders the task needs repeatedly`,
    parameters: Type.Object({
      reason: Type.String({
        minLength: 1,
        maxLength: 1_000,
        description:
          "What the folders are needed for, in one or two sentences. The user reads it when deciding, so write it in the language the user is using and for the reader the user profile describes.",
      }),
      folders: Type.Array(
        Type.Object({
          path: Type.String({
            minLength: 1,
            description:
              "Absolute path of an existing folder; ~/ stands for the home folder. Everything below it is included.",
          }),
          access: Type.Union(
            [Type.Literal("read-only"), Type.Literal("read-write")],
            {
              description:
                "read-only to read and list; read-write to also create, change and delete.",
            },
          ),
        }),
        { minItems: 1, maxItems: MAX_REQUESTED_FOLDERS },
      ),
    }),
    execute: async (toolCallId, params, signal) => {
      const mode = getApprovalMode();
      const yolo = `YOLO mode is active, so these folders are already accessible and no request was shown. Go on with file tools and ${privilegedShellName}.`;
      if (mode === "YOLO") return answer(yolo);
      if (mode === "autonomous")
        return answer(
          `No request was shown, because Autonomous Work runs without waiting for the user. Go on call by call: use file tools or ${privilegedShellName} for each access outside the project, and the automatic review decides on each one.`,
        );

      const requested: FolderGrant[] = [];
      const problems: string[] = [];
      const open = await openFolders();
      for (const { access, path } of params.folders) {
        const folder = resolveFolder(path, cwd, context.places.home);
        if (!folder) {
          problems.push(`- ${JSON.stringify(path)}: no folder is there`);
          continue;
        }
        // The project's own folders may lie where no request could reach.
        if (coversFolder(open, { access, path: folder })) {
          requested.push({ access, path: folder });
          continue;
        }
        const problem = folderProblem(folder, context.places);
        if (problem)
          problems.push(`- ${JSON.stringify(path)}: ${PROBLEMS[problem]}`);
        else requested.push({ access, path: folder });
      }
      if (problems.length > 0)
        throw new Error(
          `The user was not asked, because these folders cannot be requested:\n${problems.join("\n")}\nRequest a narrower folder that avoids this, or use ${privilegedShellName} for the single access that needs it.`,
        );

      const missing = distinctFolders(requested).filter(
        (folder) => !coversFolder(open, folder),
      );
      if (missing.length === 0)
        return answer(
          "These folders are already open to this conversation with that access, so no request was shown. Use file tools and the ordinary shell there.",
        );
      const { refused } = context.getState();
      const declined = missing.filter((folder) => isRefused(refused, folder));
      if (declined.length > 0)
        throw new Error(
          `The user was not asked, because they already declined this access in this conversation or took it back:\n${lines(declined)}\nDo not request it again here. Work without it, or tell the user what cannot be done.`,
        );

      const decision = await context.request({
        toolCallId,
        subject: folderList(missing, context.getLocale()),
        description: params.reason.trim(),
        folderAccess: {
          folders: missing,
          canAddToProject: context.canAddToProject,
        },
        ...(signal ? { signal } : {}),
      });
      if (decision.kind === "deny")
        throw new Error(
          `${decision.reason ?? "The user declined the request."} The folders stay closed; do not request them again in this conversation.`,
        );
      // The mode became YOLO before the card could be shown.
      if (!decision.folderAccess) return answer(yolo);
      const granted = answeredFolders(missing, decision.folderAccess.folders);
      const withheld = missing.filter(
        (folder) => !coversFolder(granted, folder),
      );
      return answer(
        [
          `The user opened these folders for this conversation:\n${lines(granted)}\nFile tools and the ordinary shell work in them now; use absolute paths.`,
          ...(withheld.length > 0
            ? [
                `They did not allow this access; do not request it again in this conversation:\n${lines(withheld)}`,
              ]
            : []),
          ...(decision.folderAccess.addToProject
            ? [
                "They also chose to add the folders to the project, which happens once this reply ends.",
              ]
            : []),
        ].join("\n"),
        granted,
      );
    },
  });
}
