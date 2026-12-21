<script setup lang="ts">
import ProviderIcon from "@/components/models/ProviderIcon.vue";
import { isOctavoProvider } from "@/shared/octavo";

/** Aldine's logo beside a kind of work that uses one of Octavo's models. */
defineProps<{ model: { providerId: string } | undefined }>();
</script>

<template>
  <ProviderIcon
    v-if="model && isOctavoProvider(model.providerId)"
    data-testid="octavo-in-use"
    :provider-id="model.providerId"
  />
</template>
