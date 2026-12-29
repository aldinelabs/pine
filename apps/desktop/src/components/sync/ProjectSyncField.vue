<script setup lang="ts">
import { CloudIcon } from "@lucide/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldTitle } from "@/components/ui/field";
import { useSyncFormat } from "@/composables/useSyncFormat";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/** A project's sync on its edit page: how it is doing, and the way in. */
const props = defineProps<{ projectId: string }>();
const emit = defineEmits<{ leave: [] }>();
const { t } = useI18n();
const { phase } = useSyncFormat();
const sync = useAccountSyncStore();
const account = useAldineAccountStore();
void sync.connect();
void account.connect();
const status = computed(() => sync.projectStatus(props.projectId));

function open(): void {
  if (account.isSignedIn || sync.isCloud)
    return sync.openProject(props.projectId);
  // Signing in is on the Sync page, which this dialog would cover.
  emit("leave");
  sync.openSettings();
}
</script>

<template>
  <Field
    v-if="sync.isAvailable"
    orientation="horizontal"
    data-testid="project-sync"
  >
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <FieldTitle>{{ t("sync.project.label") }}</FieldTitle>
      <FieldDescription>
        {{
          !status
            ? t("sync.project.off")
            : status.conflicts > 0
              ? t("sync.indicator.conflict", { count: status.conflicts })
              : phase(status)
        }}
      </FieldDescription>
    </div>
    <Button
      type="button"
      variant="outline"
      size="sm"
      class="shrink-0"
      data-testid="project-sync-open"
      @click="open"
    >
      <CloudIcon data-icon="inline-start" />
      {{ status ? t("sync.details.manage") : t("sync.project.setUp") }}
    </Button>
  </Field>
</template>
