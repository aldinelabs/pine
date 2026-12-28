<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useModelNotices } from "@/composables/useModelNotices";
import { useOctavoSetupStore } from "@/stores/octavoSetup";

/** Each kind of work with the model that Octavo's setup gives it. */
const { t } = useI18n();
const store = useOctavoSetupStore();
const modelNotices = useModelNotices();

const rows = computed(() => {
  const setup = store.setup;
  return [
    { label: t("models.current"), model: setup?.chat },
    { label: t("preferences.utilityModel"), model: setup?.title },
    { label: t("preferences.approvalModel"), model: setup?.approval },
    { label: t("preferences.promptRewriteModel"), model: setup?.prompt },
    { label: t("preferences.liveTranslationModel"), model: setup?.translation },
    { label: t("preferences.imageModel"), model: setup?.image },
    { label: t("preferences.decisionsModel"), model: setup?.decisions },
  ].flatMap(({ label, model }) =>
    model
      ? [
          {
            label,
            name: model.name,
            notices: modelNotices(model),
          },
        ]
      : [],
  );
});
</script>

<template>
  <dl class="flex flex-col gap-2.5 text-sm">
    <div v-for="row in rows" :key="row.label" data-testid="octavo-setup-row">
      <div class="flex items-baseline justify-between gap-4">
        <dt class="text-muted-foreground">{{ row.label }}</dt>
        <dd class="max-w-1/2 shrink-0 text-end font-medium">
          {{ row.name }}
        </dd>
      </div>
      <dd
        v-for="notice in row.notices"
        :key="notice"
        class="text-end text-xs text-balance text-muted-foreground"
      >
        {{ notice }}
      </dd>
    </div>
  </dl>
</template>
