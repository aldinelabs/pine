<script setup lang="ts">
import { FolderOpenIcon, MessageCircleIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import ProjectFolderPicker from "@/components/project/ProjectFolderPicker.vue";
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
import { Spinner } from "@/components/ui/spinner";
import type { ProjectFolderInput } from "@/shared/projects";

/** Where the first conversation begins: in a folder, or without one. */
defineProps<{ isOpening: boolean }>();
const emit = defineEmits<{ folder: [folder: ProjectFolderInput]; chat: [] }>();

const { t } = useI18n();

function picked([folder]: ProjectFolderInput[]): void {
  if (folder) emit("folder", folder);
}
</script>

<template>
  <ItemGroup class="gap-3">
    <Item variant="outline">
      <ItemMedia variant="icon">
        <FolderOpenIcon aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{{ t("onboarding.start.folderTitle") }}</ItemTitle>
        <ItemDescription class="line-clamp-none">
          {{ t("onboarding.start.folderDescription") }}
        </ItemDescription>
      </ItemContent>
      <ItemActions class="max-sm:basis-full max-sm:justify-end">
        <ProjectFolderPicker mode="default" @picked="picked">
          <Button
            data-testid="onboarding-folder"
            type="button"
            variant="outline"
            :disabled="isOpening"
          >
            <Spinner v-if="isOpening" data-icon="inline-start" />
            {{ t("onboarding.start.folderAction") }}
          </Button>
        </ProjectFolderPicker>
      </ItemActions>
    </Item>
    <Item variant="outline">
      <ItemMedia variant="icon">
        <MessageCircleIcon aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{{ t("onboarding.start.chatTitle") }}</ItemTitle>
        <ItemDescription class="line-clamp-none">
          {{ t("onboarding.start.chatDescription") }}
        </ItemDescription>
      </ItemContent>
      <ItemActions class="max-sm:basis-full max-sm:justify-end">
        <Button
          data-testid="onboarding-chat"
          type="button"
          variant="outline"
          :disabled="isOpening"
          @click="emit('chat')"
        >
          {{ t("onboarding.start.chatAction") }}
        </Button>
      </ItemActions>
    </Item>
  </ItemGroup>
</template>
