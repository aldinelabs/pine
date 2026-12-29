<script setup lang="ts">
import { withoutRelayPrefix } from "@/shared/sessions";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import type { PineSessionSummary } from "@/shared/sessions";
import { PINE_CLOUD_ID } from "@/shared/pineCloud";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import { useSessionStore } from "@/stores/session";

const props = withDefaults(
  defineProps<{
    session: PineSessionSummary | null;
    /** Sub-sessions that are deleted together with it. */
    subSessionIds?: string[];
    /**
     * The session is the Assistant's conversation. Deleting it clears the
     * Assistant, so the dialog says what clearing does.
     */
    assistant?: boolean;
  }>(),
  { subSessionIds: () => [], assistant: false },
);
const open = defineModel<boolean>("open", { required: true });

const { t } = useI18n();
const sessionStore = useSessionStore();
const tabNavigation = useContentTabNavigation();
const isDeleting = ref(false);

const sessionTitle = computed(
  () =>
    props.session?.name ||
    (props.session?.preview && withoutRelayPrefix(props.session.preview)) ||
    t("sessions.newSession"),
);

const accountSync = useAccountSyncStore();
const sessionMoves = useSessionMovesStore();
/** What happens on the other devices, where they have it too. */
const elsewhere = computed(() => {
  const id = props.session?.id;
  if (!id || props.assistant || !sessionMoves.syncsConversations)
    return undefined;
  const projectId = sessionStore.allRecentSessions.find(
    (session) => session.id === id,
  )?.projectId;
  if (!projectId || !accountSync.projectStatus(projectId)) return undefined;
  const move = sessionMoves.stateOf(projectId, id);
  if (move?.phase !== "away") return t("sessions.deleteEverywhere");
  return t("sessions.deleteOnlyHere", {
    device:
      move.device.id === PINE_CLOUD_ID
        ? t("environments.cloud")
        : move.device.name || t("environments.anotherDevice"),
  });
});

async function deleteSession(): Promise<void> {
  const target = props.session;
  if (!target || isDeleting.value) return;

  isDeleting.value = true;
  try {
    const subSessionIds = [...props.subSessionIds];
    await sessionStore.deleteSession(target.id);
    tabNavigation.removeSession(target.id);
    for (const id of subSessionIds) tabNavigation.removeSession(id);
    open.value = false;
  } catch (error) {
    handleError(error, {
      id: "sessions.dialog.delete",
      title: t("errors.sessionDelete.title"),
      description: t("errors.sessionDelete.description"),
    });
  } finally {
    isDeleting.value = false;
  }
}
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{
          assistant ? t("assistant.clear.title") : t("sessions.deleteTitle")
        }}</AlertDialogTitle>
        <AlertDialogDescription v-if="assistant">
          {{ t("assistant.clear.description") }}
        </AlertDialogDescription>
        <AlertDialogDescription v-else>
          {{ t("sessions.deleteDescription", { name: sessionTitle }) }}
          <template v-if="subSessionIds.length">
            {{
              t("sessions.deleteSubSessions", { count: subSessionIds.length })
            }}
          </template>
          {{ elsewhere }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="isDeleting">
          {{ t("common.cancel") }}
        </AlertDialogCancel>
        <AlertDialogAction
          variant="destructive"
          :disabled="isDeleting"
          @click="deleteSession"
        >
          {{ assistant ? t("assistant.clear.confirm") : t("common.delete") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
