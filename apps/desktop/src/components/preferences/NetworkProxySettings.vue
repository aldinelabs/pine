<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  DEFAULT_NETWORK_PROXY_SETTINGS,
  MAX_NETWORK_PROXY_BYPASS_LENGTH,
  MAX_NETWORK_PROXY_URL_LENGTH,
  parseNetworkProxyAddress,
  parseNetworkProxyBypass,
  type PineNetworkProxySettings,
} from "@/shared/networkProxy";

/**
 * The proxy for Pine's own requests. Turning it on reveals the address;
 * without a saved one, nothing changes until Save.
 */
const PROBLEM_KEYS = {
  invalid: "preferences.networkProxy.addressInvalid",
  protocol: "preferences.networkProxy.addressProtocol",
  credentials: "preferences.networkProxy.addressCredentials",
} as const;

const { t } = useI18n();
const saved = ref<PineNetworkProxySettings>({
  ...DEFAULT_NETWORK_PROXY_SETTINGS,
});
const enabled = ref(false);
const address = ref("");
const bypass = ref("");
const addressError = ref("");
const bypassError = ref("");
const isLoading = ref(true);
const isSaving = ref(false);

const isDirty = computed(
  () =>
    enabled.value !== saved.value.enabled ||
    address.value.trim() !== saved.value.url ||
    bypass.value.trim() !== saved.value.bypass.join(", "),
);

function show(settings: PineNetworkProxySettings): void {
  saved.value = settings;
  enabled.value = settings.enabled;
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

async function store(next: PineNetworkProxySettings): Promise<void> {
  isSaving.value = true;
  try {
    show(await window.pine.setNetworkProxy(next));
  } catch (error) {
    enabled.value = saved.value.enabled;
    handleError(error, {
      id: "preferences.networkProxy.save",
      title: t("preferences.networkProxy.saveFailed"),
    });
  } finally {
    isSaving.value = false;
  }
}

async function toggle(next: boolean): Promise<void> {
  if (isLoading.value || isSaving.value || next === enabled.value) return;
  enabled.value = next;
  if (next ? saved.value.url : saved.value.enabled)
    await store({ ...saved.value, enabled: next });
}

async function save(): Promise<void> {
  if (isLoading.value || isSaving.value || !isDirty.value) return;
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
  await store({ enabled: true, url, bypass: hosts });
}
</script>

<template>
  <Field orientation="horizontal">
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <FieldTitle id="pine-network-proxy-setting">
        {{ t("preferences.networkProxy.title") }}
      </FieldTitle>
      <FieldDescription id="pine-network-proxy-description">
        {{ t("preferences.networkProxy.description") }}
      </FieldDescription>
    </div>
    <Switch
      data-testid="pine-network-proxy-toggle"
      :model-value="enabled"
      :disabled="isLoading || isSaving"
      aria-labelledby="pine-network-proxy-setting"
      aria-describedby="pine-network-proxy-description"
      @update:model-value="(value: boolean) => void toggle(value)"
    />
  </Field>

  <form
    v-if="enabled"
    data-testid="pine-network-proxy-form"
    class="flex flex-col gap-4"
    novalidate
    @submit.prevent="save"
  >
    <Field :data-invalid="addressError ? true : undefined">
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
      <FieldError v-if="addressError" id="pine-network-proxy-address-note">
        {{ addressError }}
      </FieldError>
      <FieldDescription v-else id="pine-network-proxy-address-note">
        {{ t("preferences.networkProxy.addressDescription") }}
      </FieldDescription>
    </Field>

    <Field :data-invalid="bypassError ? true : undefined">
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

    <Button
      data-testid="pine-network-proxy-save"
      type="submit"
      size="sm"
      class="self-end"
      :disabled="isSaving || !isDirty || !address.trim()"
    >
      {{ t("common.save") }}
    </Button>
  </form>
</template>
