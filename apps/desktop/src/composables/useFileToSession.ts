import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { isWebClient } from "@/lib/clientRuntime";
import type { ProjectFilePreviewRequest } from "@/shared/projectFiles";
import type { AttachmentSelection, PineAttachment } from "@/shared/attachments";
import type { PineQuote } from "@/shared/quotes";
import type { PineSessionSummary } from "@/shared/sessions";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useProjectStore } from "@/stores/project";
import { useContentTabNavigation } from "./useContentTabNavigation";

/** Keeps an image Pine made where the project's attachments are. */
async function saveImage(
  projectId: string,
  image: Blob,
  name: string,
): Promise<PineAttachment> {
  if (isWebClient() && window.pine.uploadAttachments) {
    const { attachments } = await window.pine.uploadAttachments(
      [new File([image], name, { type: "image/png" })],
      projectId,
    );
    if (!attachments[0]) throw new Error("The image was not uploaded.");
    return attachments[0];
  }
  const { attachment } = await window.pine.savePastedAttachment({
    bytes: new Uint8Array(await image.arrayBuffer()),
    mimeType: "image/png",
    name,
    projectId,
  });
  return attachment;
}

export function useFileToSession() {
  const { t } = useI18n();
  const tabs = useContentTabsStore();
  const project = useProjectStore();
  const navigation = useContentTabNavigation();
  const pending = ref(0);
  const isSending = computed(() => pending.value > 0);

  /** The session tab a file's content goes to, opened or created as needed. */
  function targetTab(
    projectId: string,
    target: string | PineSessionSummary | null,
  ) {
    return target === null
      ? tabs.createSessionTab({ projectId, reuseDraft: false })
      : typeof target === "string"
        ? tabs.tabs.find(
            (tab) =>
              tab.id === target &&
              tab.kind === "session" &&
              tab.projectId === projectId,
          )
        : tabs.openSession(target, projectId);
  }

  async function sendFile(
    file: ProjectFilePreviewRequest,
    target: string | PineSessionSummary | null,
    selection?: AttachmentSelection,
  ): Promise<void> {
    if (!project.isOpen(file.projectId)) return;
    pending.value += 1;
    try {
      const result = await window.pine.inspectProjectAttachments([
        {
          folderId: file.folderId,
          projectId: file.projectId,
          relativePath: file.relativePath,
        },
      ]);
      // Do not deliver late results once the project has closed. A file only
      // goes to sessions of its own project, whose sandbox can read it.
      if (!project.isOpen(file.projectId)) return;
      const tab = targetTab(file.projectId, target);
      const attachments = selection
        ? result.attachments.map((attachment) => ({ ...attachment, selection }))
        : result.attachments;
      if (!tab || !tabs.addAttachments(tab.id, attachments)) return;
      navigation.activate(tab.id);
    } catch (error) {
      handleError(error, {
        id: "project.preview.send",
        title: t("project.preview.sendFailed"),
      });
    } finally {
      pending.value -= 1;
    }
  }

  function sendFileToNewSession(
    file: ProjectFilePreviewRequest,
    selection?: AttachmentSelection,
  ): Promise<void> {
    return sendFile(file, null, selection);
  }

  /**
   * Puts comments on a file into a session's composer and shows that
   * session. Each comment names its file, so the file is not attached too;
   * images made for the comments are. The quotes are built from the file as
   * it is on disk now, whose absolute path only the main process knows.
   * False when nothing could be delivered, so the caller keeps its comments.
   */
  async function sendQuotes(
    file: ProjectFilePreviewRequest,
    target: string | null,
    quotesFor: (
      file: PineAttachment,
      saveImage: (image: Blob, name: string) => Promise<PineAttachment>,
    ) => Promise<{ quotes: PineQuote[]; attachments: PineAttachment[] }>,
  ): Promise<boolean> {
    if (!project.isOpen(file.projectId)) return false;
    pending.value += 1;
    try {
      const result = await window.pine.inspectProjectAttachments([
        {
          folderId: file.folderId,
          projectId: file.projectId,
          relativePath: file.relativePath,
        },
      ]);
      const attachment = result.attachments[0];
      if (!attachment || !project.isOpen(file.projectId)) return false;
      const { quotes, attachments } = await quotesFor(
        attachment,
        (image, name) => saveImage(file.projectId, image, name),
      );
      if (!quotes.length || !project.isOpen(file.projectId)) return false;
      const tab = targetTab(file.projectId, target);
      if (!tab || !tabs.addQuotes(tab.id, quotes)) return false;
      if (attachments.length) tabs.addAttachments(tab.id, attachments);
      navigation.activate(tab.id);
      return true;
    } catch (error) {
      handleError(error, {
        id: "project.preview.send",
        title: t("project.preview.sendFailed"),
      });
      return false;
    } finally {
      pending.value -= 1;
    }
  }

  return { isSending, sendFile, sendFileToNewSession, sendQuotes };
}
