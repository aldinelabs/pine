<script setup lang="ts">
import { ArrowRightIcon, FolderOpenIcon, MessageCircleIcon } from "@lucide/vue";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import ProjectDialog from "@/components/project/ProjectDialog.vue";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
/** Where the first conversation begins: in a new project, or without one. */
defineProps<{ disabled: boolean }>();
const emit = defineEmits<{ project: [projectId: string]; chat: [] }>();

const { t } = useI18n();
const isCreateOpen = ref(false);
</script>

<template>
  <ItemGroup class="gap-3">
    <Item variant="outline">
      <ItemMedia variant="icon">
        <FolderOpenIcon aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{{ t("onboarding.start.projectTitle") }}</ItemTitle>
        <ItemDescription class="line-clamp-none text-pretty">
          {{ t("onboarding.start.projectDescription") }}
        </ItemDescription>
      </ItemContent>
      <ItemActions class="max-sm:basis-full max-sm:justify-end">
        <Button
          data-testid="onboarding-project"
          type="button"
          variant="outline"
          :disabled="disabled"
          @click="isCreateOpen = true"
        >
          {{ t("onboarding.start.projectAction") }}
        </Button>
      </ItemActions>
    </Item>
    <Item variant="outline">
      <ItemMedia variant="icon">
        <MessageCircleIcon aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{{ t("onboarding.start.chatTitle") }}</ItemTitle>
        <ItemDescription class="line-clamp-none text-pretty">
          {{ t("onboarding.start.chatDescription") }}
        </ItemDescription>
      </ItemContent>
      <ItemActions class="max-sm:basis-full max-sm:justify-end">
        <Button
          data-testid="onboarding-chat"
          type="button"
          :disabled="disabled"
          @click="emit('chat')"
        >
          {{ t("onboarding.start.chatAction") }}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </ItemActions>
    </Item>
  </ItemGroup>
  <ProjectDialog
    v-model:open="isCreateOpen"
    @saved="emit('project', $event.id)"
  />
</template>
