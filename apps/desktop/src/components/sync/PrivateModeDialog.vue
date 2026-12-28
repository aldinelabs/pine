<script setup lang="ts">
import { CopyIcon } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useSyncRequest } from "@/composables/useSyncRequest";

/**
 * Turns private mode on: what it means, the recovery code, and the code typed
 * back, so nobody goes on without having kept it.
 */
const open = defineModel<boolean>("open", { default: false });
const { t } = useI18n();
const { isBusy, run } = useSyncRequest();
const step = ref<"intro" | "code" | "confirm">("intro");
const code = ref("");
const typed = ref("");
const isWrong = ref(false);

watch(open, (isOpen) => {
  if (isOpen) {
    step.value = "intro";
    isWrong.value = false;
  }
  // The code stays nowhere once the dialog is gone.
  code.value = "";
  typed.value = "";
});
watch(typed, () => (isWrong.value = false));

const title = computed(() =>
  t(
    `preferences.sync.${{ intro: "wizardTitle", code: "codeTitle", confirm: "confirmTitle" }[step.value]}`,
  ),
);
const description = computed(() =>
  t(
    `preferences.sync.${{ intro: "wizardIntro", code: "codeDescription", confirm: "confirmDescription" }[step.value]}`,
  ),
);

function updateOpen(next: boolean): void {
  // The new key is being put in place.
  if (!isBusy.value) open.value = next;
}

async function showCode(): Promise<void> {
  step.value = "code";
  try {
    code.value = (await window.pine?.accountSync?.newRecoveryCode()) ?? "";
  } catch {
    step.value = "intro";
    toast.error(t("sync.requestProblem.failed"));
  }
}

async function copy(): Promise<void> {
  await navigator.clipboard.writeText(code.value);
  toast.success(t("preferences.sync.copied"));
}

const plain = (text: string) => text.replace(/[^0-9a-z]/gi, "").toLowerCase();

async function finish(): Promise<void> {
  if (plain(typed.value) !== plain(code.value)) {
    isWrong.value = true;
    return;
  }
  if (!(await run((api) => api.makePrivate(typed.value)))) return;
  toast.success(t("preferences.sync.privateDone"));
  open.value = false;
}
</script>

<template>
  <Dialog :open="open" @update:open="updateOpen">
    <DialogContent
      class="sm:max-w-md"
      :show-close-button="!isBusy"
      data-testid="private-mode"
    >
      <DialogHeader>
        <DialogTitle>{{ title }}</DialogTitle>
        <DialogDescription>{{ description }}</DialogDescription>
      </DialogHeader>

      <div v-if="step === 'intro'" class="flex flex-col gap-3 text-sm">
        <p
          class="rounded-2xl bg-amber-500/10 px-4 py-3 text-amber-700 dark:text-amber-300"
        >
          {{ t("preferences.sync.wizardLoss") }}
        </p>
        <p class="text-muted-foreground">
          {{ t("preferences.sync.wizardCloudRun") }}
        </p>
      </div>

      <div v-else-if="step === 'code'" class="flex flex-col gap-3">
        <p
          v-if="code"
          class="flex min-h-20 items-center justify-center rounded-2xl bg-muted/50 px-4 py-3 text-center font-mono text-base leading-7 break-words select-all"
          data-testid="recovery-code"
        >
          {{ code }}
        </p>
        <Skeleton v-else class="h-20 rounded-2xl" />
        <Button
          type="button"
          variant="outline"
          class="self-start"
          :disabled="!code"
          @click="copy"
        >
          <CopyIcon data-icon="inline-start" />
          {{ t("preferences.sync.copyCode") }}
        </Button>
      </div>

      <form v-else id="private-mode-confirm" @submit.prevent="finish">
        <Field :data-invalid="isWrong || undefined">
          <FieldLabel for="private-mode-code">
            {{ t("preferences.sync.recoveryCode") }}
          </FieldLabel>
          <Input
            id="private-mode-code"
            v-model="typed"
            class="font-mono"
            autocomplete="off"
            spellcheck="false"
            :aria-invalid="isWrong"
            :disabled="isBusy"
          />
          <p v-if="isWrong" role="alert" class="text-sm text-destructive">
            {{ t("preferences.sync.wrongCode") }}
          </p>
          <p
            v-else-if="isBusy"
            role="status"
            class="text-sm text-muted-foreground"
          >
            {{ t("preferences.sync.reencrypting") }}
          </p>
        </Field>
      </form>

      <DialogFooter>
        <Button
          v-if="step === 'confirm'"
          type="button"
          variant="outline"
          :disabled="isBusy"
          @click="step = 'code'"
        >
          {{ t("common.back") }}
        </Button>
        <Button
          v-else
          type="button"
          variant="outline"
          @click="updateOpen(false)"
        >
          {{ t("common.cancel") }}
        </Button>
        <Button
          v-if="step === 'intro'"
          type="button"
          data-testid="private-mode-continue"
          @click="showCode"
        >
          {{ t("preferences.sync.wizardContinue") }}
        </Button>
        <Button
          v-else-if="step === 'code'"
          type="button"
          data-testid="private-mode-saved"
          :disabled="!code"
          @click="step = 'confirm'"
        >
          {{ t("preferences.sync.codeSaved") }}
        </Button>
        <Button
          v-else
          type="submit"
          form="private-mode-confirm"
          data-testid="private-mode-finish"
          :disabled="!typed.trim() || isBusy"
        >
          <Spinner v-if="isBusy" data-icon="inline-start" />
          {{ t("preferences.sync.privateTurnOn") }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
