<script setup lang="ts">
import { Settings2Icon } from "@lucide/vue";
import type { AcceptableValue } from "reka-ui";
import { computed, onMounted, ref, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  DEFAULT_NETWORK_PROXY_SETTINGS,
  MAX_NETWORK_PROXY_BYPASS_LENGTH,
  MAX_NETWORK_PROXY_URL_LENGTH,
  NETWORK_PROXY_MODES,
  parseNetworkProxyAddress,
  parseNetworkProxyBypass,
  type PineNetworkProxyMode,
  type PineNetworkProxySettings,
} from "@/shared/networkProxy";

/**
 * The proxy for Pine's own requests, set in a dialog of its own. A choice
 * applies at once, except manual without a saved address, which waits for Save.
 */
const MODES = {
  system: {
    label: "preferences.networkProxy.modeSystem",
    description: "preferences.networkProxy.modeSystemDescription",
  },
  manual: {
    label: "preferences.networkProxy.modeManual",
    description: "preferences.networkProxy.modeManualDescription",
  },
  none: {
    label: "preferences.networkProxy.modeNone",
    description: "preferences.networkProxy.modeNoneDescription",
  },
} as const satisfies Record<PineNetworkProxyMode, unknown>;

const PROBLEM_KEYS = {
  invalid: "preferences.networkProxy.addressInvalid",
  protocol: "preferences.networkProxy.addressProtocol",
  credentials: "preferences.networkProxy.addressCredentials",
} as const;

const { t } = useI18n();
// Shallow: Electron cannot send a reactive list of hosts to the main process.
const saved = shallowRef<PineNetworkProxySettings>({
  ...DEFAULT_NETWORK_PROXY_SETTINGS,
});
const isOpen = ref(false);
const mode = ref<PineNetworkProxyMode>(DEFAULT_NETWORK_PROXY_SETTINGS.mode);
const address = ref("");
const bypass = ref("");
const addressError = ref("");
const bypassError = ref("");
const isLoading = ref(true);
const isSaving = ref(false);

const isDirty = computed(
  () =>
    mode.value !== saved.value.mode ||
    address.value.trim() !== saved.value.url ||
    bypass.value.trim() !== saved.value.bypass.join(", "),
);

function show(settings: PineNetworkProxySettings): void {
  saved.value = settings;
  mode.value = settings.mode;
  address.value = settings.url;
  bypass.value = settings.bypass.join(", ");
  addressError.value = "";
  bypassError.value = "";
}

onMounted(async () => {
  try {
    if (typeof window.pine?.getNetworkProxy !== "function") return;
    show(await window.pine.getNetworkProxy());
  } catch (error) {
    handleError(error, {
      id: "preferences.networkProxy.load",
      title: t("preferences.networkProxy.loadFailed"),
    });
  } finally {
    isLoading.value = false;
  }
});

/** Whatever was typed but not saved is gone the next time it opens. */
function setOpen(open: boolean): void {
  if (open) show(saved.value);
  isOpen.value = open;
}

/** Resolves to whether it was saved. */
async function store(next: PineNetworkProxySettings): Promise<boolean> {
  isSaving.value = true;
  try {
    show(await window.pine.setNetworkProxy(next));
    return true;
  } catch (error) {
    mode.value = saved.value.mode;
    handleError(error, {
      id: "preferences.networkProxy.save",
      title: t("preferences.networkProxy.saveFailed"),
    });
    return false;
  } finally {
    isSaving.value = false;
  }
}

async function choose(value: AcceptableValue): Promise<void> {
  const next = NETWORK_PROXY_MODES.find((known) => known === value);
  if (!next || isSaving.value || next === mode.value) return;
  mode.value = next;
  if (next === saved.value.mode || (next === "manual" && !saved.value.url))
    return;
  await store({ ...saved.value, mode: next });
}

async function save(): Promise<void> {
  if (mode.value !== "manual" || isSaving.value || !isDirty.value) return;
  const { url, problem } = parseNetworkProxyAddress(address.value);
  const { hosts, invalid } = parseNetworkProxyBypass(bypass.value);
  addressError.value = problem ? t(PROBLEM_KEYS[problem]) : "";
  bypassError.value =
    invalid.length > 0
      ? t("preferences.networkProxy.bypassInvalid", {
          hosts: invalid.join(", "),
        })
      : "";
  if (url === undefined || invalid.length > 0) return;
  if (await store({ mode: "manual", url, bypass: hosts })) isOpen.value = false;
}
</script>

<template>
  <Field orientation="horizontal">
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <FieldTitle id="pine-network-proxy-setting">
        {{ t("preferences.networkProxy.title") }}
      </FieldTitle>
      <FieldDescription
        id="pine-network-proxy-state"
        data-testid="pine-network-proxy-state"
        class="truncate"
      >
        {{ saved.mode === "manual" ? saved.url : t(MODES[saved.mode].label) }}
      </FieldDescription>
    </div>
    <Button
      id="pine-network-proxy-open"
      data-testid="pine-network-proxy-open"
      variant="outline"
      size="sm"
      class="shrink-0"
      aria-haspopup="dialog"
      aria-labelledby="pine-network-proxy-open pine-network-proxy-setting"
      aria-describedby="pine-network-proxy-state"
      :disabled="isLoading"
      @click="setOpen(true)"
    >
      <Settings2Icon data-icon="inline-start" />
      {{ t("preferences.networkProxy.open") }}
    </Button>
  </Field>

  <Dialog :open="isOpen" @update:open="setOpen">
    <DialogContent class="sm:max-w-lg">
      <form
        data-testid="pine-network-proxy-form"
        class="contents"
        novalidate
        @submit.prevent="save"
      >
        <DialogHeader>
          <DialogTitle>
            {{ t("preferences.networkProxy.dialogTitle") }}
          </DialogTitle>
          <DialogDescription>
            {{ t("preferences.networkProxy.description") }}
          </DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <RadioGroup
            :model-value="mode"
            :aria-label="t('preferences.networkProxy.title')"
            @update:model-value="(value) => void choose(value)"
          >
            <Field
              v-for="option in NETWORK_PROXY_MODES"
              :key="option"
              orientation="horizontal"
            >
              <RadioGroupItem
                :id="`pine-network-proxy-mode-${option}`"
                :data-testid="`pine-network-proxy-mode-${option}`"
                :value="option"
                :aria-describedby="`pine-network-proxy-mode-${option}-note`"
              />
              <FieldContent>
                <FieldLabel :for="`pine-network-proxy-mode-${option}`">
                  {{ t(MODES[option].label) }}
                </FieldLabel>
                <FieldDescription
                  :id="`pine-network-proxy-mode-${option}-note`"
                >
                  {{ t(MODES[option].description) }}
                </FieldDescription>
              </FieldContent>
            </Field>
          </RadioGroup>

          <Field
            v-if="mode === 'manual'"
            :data-invalid="addressError ? true : undefined"
          >
            <FieldLabel for="pine-network-proxy-address">
              {{ t("preferences.networkProxy.address") }}
            </FieldLabel>
            <Input
              id="pine-network-proxy-address"
              v-model="address"
              placeholder="http://127.0.0.1:7890"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              :maxlength="MAX_NETWORK_PROXY_URL_LENGTH"
              :disabled="isSaving"
              :aria-invalid="addressError ? true : undefined"
              aria-describedby="pine-network-proxy-address-note"
              @update:model-value="addressError = ''"
            />
            <FieldError
              v-if="addressError"
              id="pine-network-proxy-address-note"
            >
              {{ addressError }}
            </FieldError>
            <FieldDescription v-else id="pine-network-proxy-address-note">
              {{ t("preferences.networkProxy.addressDescription") }}
            </FieldDescription>
          </Field>

          <Field
            v-if="mode === 'manual'"
            :data-invalid="bypassError ? true : undefined"
          >
            <FieldLabel for="pine-network-proxy-bypass">
              {{ t("preferences.networkProxy.bypass") }}
            </FieldLabel>
            <Input
              id="pine-network-proxy-bypass"
              v-model="bypass"
              placeholder="example.com, 192.168.1.10"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              :maxlength="MAX_NETWORK_PROXY_BYPASS_LENGTH"
              :disabled="isSaving"
              :aria-invalid="bypassError ? true : undefined"
              aria-describedby="pine-network-proxy-bypass-note"
              @update:model-value="bypassError = ''"
            />
            <FieldError v-if="bypassError" id="pine-network-proxy-bypass-note">
              {{ bypassError }}
            </FieldError>
            <FieldDescription v-else id="pine-network-proxy-bypass-note">
              {{ t("preferences.networkProxy.bypassDescription") }}
            </FieldDescription>
          </Field>
        </FieldGroup>

        <DialogFooter v-if="mode === 'manual'">
          <Button
            data-testid="pine-network-proxy-save"
            type="submit"
            :disabled="isSaving || !isDirty || !address.trim()"
          >
            {{ t("common.save") }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
