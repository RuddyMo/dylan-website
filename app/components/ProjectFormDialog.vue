<template>
  <UiDialog :open="open" @update:open="(value) => emit('update:open', value)">
    <UiDialogContent class="max-w-lg" @interact-outside="(event) => loading && event.preventDefault()">
      <form class="flex flex-col gap-5" @submit.prevent="submit">
        <div class="flex flex-col gap-1.5">
          <UiDialogTitle>{{ mode === 'create' ? 'Nouveau projet' : 'Modifier les infos' }}</UiDialogTitle>
          <UiDialogDescription>
            {{
              mode === 'create'
                ? 'Renseignez les infos du projet. Vous pourrez ensuite y ajouter les photos.'
                : 'Ces infos sont affichées quand on ouvre le projet dans la galerie.'
            }}
          </UiDialogDescription>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5 sm:col-span-2">
            <UiLabel for="project-title">Titre *</UiLabel>
            <UiInput id="project-title" v-model="form.title" placeholder="Banque Scarpa" required autofocus />
          </div>
          <div class="flex flex-col gap-1.5">
            <UiLabel for="project-city">Ville</UiLabel>
            <UiInput id="project-city" v-model="form.city" placeholder="Vérone" />
          </div>
          <div class="flex flex-col gap-1.5">
            <UiLabel for="project-country">Pays</UiLabel>
            <input
              id="project-country"
              v-model="form.country"
              list="project-countries"
              placeholder="Italie"
              class="border-input placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-ring/50 flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
            >
            <datalist id="project-countries">
              <option v-for="country in COUNTRY_SUGGESTIONS" :key="country" :value="country" />
            </datalist>
          </div>
          <div class="flex flex-col gap-1.5 sm:col-span-2">
            <UiLabel for="project-architect">Architecte</UiLabel>
            <UiInput id="project-architect" v-model="form.architect" placeholder="Carlo Scarpa" />
          </div>
        </div>

        <div class="rounded-lg bg-gray-50 px-4 py-3">
          <p class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Aperçu</p>
          <p class="mt-1 text-lg leading-tight" style="font-family: 'Playfair Display', serif">{{ form.title || 'Titre du projet' }}</p>
          <p class="mt-1 text-xs text-gray-600">
            {{ [[form.city, form.country].filter(Boolean).join(', '), form.architect].filter(Boolean).join(' · ') || '—' }}
          </p>
          <p v-if="mode === 'create' && folderName" class="mt-2 truncate font-mono text-[11px] text-gray-400" :title="folderName">Dossier : {{ folderName }}</p>
        </div>

        <p v-if="error" class="text-destructive text-xs">{{ error }}</p>

        <div class="flex items-center justify-end gap-2">
          <UiButton type="button" variant="outline" size="sm" :disabled="loading" @click="emit('update:open', false)">Annuler</UiButton>
          <UiButton type="submit" size="sm" :loading="loading" :disabled="!form.title.trim() || loading">
            {{ mode === 'create' ? 'Créer le projet' : 'Enregistrer' }}
          </UiButton>
        </div>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>

<script lang="ts" setup>
import { COUNTRY_SUGGESTIONS, projectFolderName } from '~/utils/projectInfo';
import type { ProjectMeta } from '~/utils/projectInfo';

const props = defineProps<{
  open: boolean;
  mode: 'create' | 'edit';
  initial?: ProjectMeta | null;
  loading?: boolean;
  error?: string | null;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  submit: [meta: ProjectMeta];
}>();

const empty = (): Required<ProjectMeta> => ({ title: '', city: '', country: '', architect: '' });
const form = reactive(empty());

const folderName = computed(() => projectFolderName(form));

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) Object.assign(form, empty(), props.initial ?? {});
  },
  { immediate: true }
);

const submit = (): void => {
  if (!form.title.trim() || props.loading) return;
  emit('submit', { ...form });
};
</script>
