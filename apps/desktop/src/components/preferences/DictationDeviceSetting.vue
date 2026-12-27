<script setup lang="ts">
import type { AcceptableValue } from "reka-ui";
import { computed, onMounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldTitle,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ConnectedInputDevice,
  DictationInputDevice,
} from "@/shared/dictation";
import { useDictationStore } from "@/stores/dictation";

/** The microphone dictation listens to: the system's, or one of its own. */
const SYSTEM = "system";
const valueOf = (device: DictationInputDevice) => `device:${device.id}`;

const { t } = useI18n();
const store = useDictationStore();
/** Undefined until they were read once. */
const connected = shallowRef<ConnectedInputDevice[]>();

const systemDevice = computed(() =>
  connected.value?.find((device) => device.isDefault),
);
/** The chosen one stays in the list while it is not connected. */
const missing = computed(() => {
  const chosen = store.inputDevice;
  return chosen &&
    connected.value &&
    !connected.value.some(({ id }) => id === chosen.id)
    ? chosen
    : null;
});
const devices = computed<DictationInputDevice[]>(
  () => connected.value ?? (store.inputDevice ? [store.inputDevice] : []),
);
/** The menu names the system's; the button stays short. */
const chosenLabel = computed(() => {
  if (missing.value)
    return t("preferences.dictationDevice.notConnected", {
      name: missing.value.name,
    });
  return store.inputDevice?.name ?? t("preferences.dictationDevice.system");
});

async function refresh(): Promise<void> {
  try {
    connected.value = (await window.pine.dictation?.inputDevices()) ?? [];
  } catch (error) {
    handleError(error, {
      id: "preferences.dictationDevice.load",
      title: t("preferences.dictationDevice.loadFailed"),
    });
  }
}
onMounted(() => void refresh());

function choose(value: AcceptableValue): void {
  if (value === SYSTEM) {
    store.setInputDevice(null);
    return;
  }
  const device = devices.value.find((known) => valueOf(known) === value);
  if (device) store.setInputDevice(device);
}
</script>

<template>
  <Field orientation="responsive">
    <FieldContent>
      <FieldTitle id="pine-dictation-device-setting">
        {{ t("preferences.dictationDevice.title") }}
      </FieldTitle>
      <FieldDescription id="pine-dictation-device-description">
        {{ t("preferences.dictationDevice.description") }}
      </FieldDescription>
    </FieldContent>
    <!-- Devices come and go, so opening the list reads them again. -->
    <Select
      :model-value="store.inputDevice ? valueOf(store.inputDevice) : SYSTEM"
      @update:model-value="choose"
      @update:open="(open: boolean) => open && void refresh()"
    >
      <SelectTrigger
        data-testid="pine-dictation-device-select"
        class="w-fit max-w-64"
        aria-labelledby="pine-dictation-device-setting"
        aria-describedby="pine-dictation-device-description"
      >
        <!-- Its own text would be the one from when the list last closed. -->
        <SelectValue class="min-w-0">
          <span class="truncate">{{ chosenLabel }}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        <SelectGroup>
          <SelectItem :value="SYSTEM">
            {{
              systemDevice
                ? t("preferences.dictationDevice.systemNamed", {
                    name: systemDevice.name,
                  })
                : t("preferences.dictationDevice.system")
            }}
          </SelectItem>
          <SelectItem
            v-for="device in devices"
            :key="device.id"
            :value="valueOf(device)"
          >
            {{ device.name }}
          </SelectItem>
          <SelectItem v-if="missing" :value="valueOf(missing)">
            {{ chosenLabel }}
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  </Field>
</template>
