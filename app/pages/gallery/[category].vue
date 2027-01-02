<template>
  <div class="p-6">
    <!-- Liste des projets -->
    <template v-if="!currentFolder">
      <div class="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold">{{ title }}</h1>
          <p class="text-muted-foreground mt-1 text-sm">
            {{ projects.length }} projet(s) — glissez-déposez pour régler l'ordre de la galerie. Cliquez sur un projet pour gérer ses photos.
          </p>
        </div>
        <button
          type="button"
          class="inline-flex h-9 items-center gap-2 rounded-md bg-black px-3 text-sm font-medium text-white hover:bg-black/80"
          @click="openCreate"
        >
          <Icon name="lucide:folder-plus" class="size-4" />
          Nouveau projet
        </button>
      </div>

      <div class="relative mb-5 max-w-sm">
        <Icon name="lucide:search" class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <UiInput v-model="search" placeholder="Rechercher un projet, un architecte…" class="pl-9" />
      </div>

      <p v-if="looseFiles" class="mb-5 rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-800">
        {{ looseFiles }} photo(s) sont à la racine de « {{ title }} », hors d'un projet : elles ne sont pas affichées dans la galerie.
      </p>

      <ul v-if="loading" class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        <li v-for="n in 10" :key="n" class="aspect-[4/5] animate-pulse rounded-lg bg-gray-100" />
      </ul>

      <p v-else-if="!visibleProjects.length" class="text-muted-foreground py-16 text-center text-sm">
        {{ search ? 'Aucun projet ne correspond à la recherche.' : 'Aucun projet pour l’instant. Créez le premier !' }}
      </p>

      <ul v-else class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        <li
          v-for="(project, index) in visibleProjects"
          :key="project.folder"
          :draggable="canReorder"
          class="group relative overflow-hidden rounded-lg border border-gray-200 bg-white transition-shadow hover:shadow-md"
          :class="[dragIndex === index ? 'opacity-40 ring-2 ring-gray-900' : '', canReorder ? 'cursor-move' : 'cursor-pointer']"
          @dragstart="onDragStart(index, $event)"
          @dragover.prevent="onDragOver(index)"
          @dragend="onDragEnd"
          @drop.prevent="onDragEnd"
          @click="openProject(project.folder)"
        >
          <span class="absolute left-2 top-2 z-10 inline-flex size-6 items-center justify-center rounded-full bg-gray-900/80 text-xs font-semibold text-white">
            {{ index + 1 }}
          </span>
          <span
            v-if="!project.photos.length"
            class="absolute right-2 top-2 z-10 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
          >
            Masqué · aucune photo
          </span>

          <div class="aspect-[4/3] overflow-hidden bg-gray-100">
            <img
              v-if="project.photos[0]"
              :src="thumb(project.photos[0].url)"
              :alt="project.info.title"
              loading="lazy"
              draggable="false"
              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            >
            <div v-else class="flex h-full items-center justify-center text-gray-300">
              <Icon name="lucide:image-off" class="size-8" />
            </div>
          </div>

          <div class="px-3 py-2.5">
            <p class="line-clamp-2 text-sm font-medium leading-snug text-gray-900">{{ project.info.title }}</p>
            <p class="mt-1 truncate text-xs text-gray-500">{{ subtitle(project) || '—' }}</p>
            <p class="mt-1.5 text-[11px] text-gray-400">{{ project.photos.length }} photo(s)</p>
          </div>
        </li>
      </ul>
    </template>

    <!-- Détail d'un projet -->
    <template v-else>
      <button type="button" class="mb-4 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900" @click="closeProject">
        <Icon name="lucide:arrow-left" class="size-4" />
        Tous les projets
      </button>

      <div v-if="!current" class="py-16 text-center text-sm text-gray-500">Chargement…</div>

      <template v-else>
        <div class="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <h1 class="text-2xl font-bold">{{ current.info.title }}</h1>
            <p class="mt-1 text-sm text-gray-600">{{ subtitle(current) || 'Aucune info de lieu ou d’architecte' }}</p>
            <p class="mt-1 truncate font-mono text-[11px] text-gray-400" :title="current.path">{{ current.path }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <UiButton variant="outline" size="sm" @click="openEdit">
              <Icon name="lucide:pencil" class="size-4" />
              Modifier les infos
            </UiButton>
            <ImageUploader ref="uploader" :folder="current.path" @uploaded="reloadCurrent" />
            <UiButton variant="ghost" size="sm" class="text-red-600 hover:bg-red-50 hover:text-red-700" @click="deleteOpen = true">
              <Icon name="lucide:trash-2" class="size-4" />
              Supprimer le projet
            </UiButton>
          </div>
        </div>

        <p class="mb-4 text-sm text-gray-500">
          {{ photos.length }} photo(s) — glissez-déposez pour régler l'ordre. La première photo est la couverture affichée dans la galerie.
        </p>

        <button
          v-if="!photos.length"
          type="button"
          class="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 py-16 text-sm text-gray-500 hover:bg-gray-50"
          @click="uploader?.open()"
        >
          <Icon name="lucide:image-up" class="size-6 opacity-60" />
          Ajouter les premières photos du projet
        </button>

        <GallerySortableImageGrid
          v-else
          :items="photos"
          show-cover
          @reorder="onPhotosReorder"
          @preview="dialogs?.preview"
          @remove="dialogs?.requestDelete"
        />
      </template>
    </template>

    <GalleryActionDialogs ref="dialogs" :on-delete="removePhoto" />

    <ProjectFormDialog
      v-model:open="formOpen"
      :mode="formMode"
      :initial="formInitial"
      :loading="formLoading"
      :error="formError"
      @submit="onFormSubmit"
    />

    <UiConfirmDialog
      v-model:open="deleteOpen"
      title="Supprimer ce projet ?"
      :description="`Le projet « ${current?.info.title ?? ''} » et ses ${photos.length} photo(s) seront définitivement supprimés.`"
      confirm-label="Supprimer le projet"
      :loading="deleting"
      :error="deleteError"
      @confirm="onDeleteProject"
    />
  </div>
</template>

<script lang="ts" setup>
import { useStorageImages } from '~/composables/useStorageImages';
import type { ImageItem } from '~/composables/useStorageImages';
import { useImageOrder } from '~/composables/useImageOrder';
import { useProjects, type Project } from '~/composables/useProjects';
import { parseFolderName } from '~/utils/projectInfo';
import type { ProjectMeta } from '~/utils/projectInfo';

definePageMeta({
  layout: 'sidebar',
  middleware: 'auth-client'
});

const CATEGORY_TITLES: Record<string, string> = {
  archi: 'Architecture',
  art: 'Art',
  voyage: 'Voyage'
};

const route = useRoute();
const router = useRouter();
const { listProjectFolders, loadProject, saveMeta, createProject, deleteProject, saveProjectOrder, savePhotoOrder } = useProjects();
const { fetchImagesFromFolder, deleteImage } = useStorageImages();
const { fetchOrder, applyOrder } = useImageOrder();
const { success, error: toastError } = useToast();

const dialogs = useTemplateRef('dialogs');
const uploader = useTemplateRef<{ open: () => void }>('uploader');

const img = useImage();
const thumb = (url: string): string => img(url, { width: 480, height: 360, fit: 'cover', quality: 70, format: 'webp' });

const category = computed(() => String(route.params.category));
const title = computed(() => CATEGORY_TITLES[category.value] ?? 'Galerie');
const currentFolder = computed(() => (typeof route.query.projet === 'string' ? route.query.projet : null));

const subtitle = (project: Project): string => [project.info.location, project.info.architect].filter(Boolean).join(' · ');

// ── Liste ────────────────────────────────────────────────────────────────
const projects = ref<Project[]>([]);
const looseFiles = ref(0);
const loading = ref(true);
const search = ref('');

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const visibleProjects = computed(() => {
  const query = normalize(search.value.trim());
  if (!query) return projects.value;
  return projects.value.filter((project) => normalize(`${project.info.title} ${project.info.location} ${project.info.architect} ${project.folder}`).includes(query));
});

const canReorder = computed(() => !search.value.trim());

const loadProjects = async (): Promise<void> => {
  if (!CATEGORY_TITLES[category.value]) {
    projects.value = [];
    loading.value = false;
    return;
  }
  loading.value = true;
  const { folders, looseFiles: loose } = await listProjectFolders(category.value);
  projects.value = await Promise.all(folders.map((folder) => loadProject(category.value, folder)));
  looseFiles.value = loose;
  loading.value = false;
};

const dragIndex = ref<number | null>(null);

const onDragStart = (index: number, event: DragEvent): void => {
  if (!canReorder.value) return;
  dragIndex.value = index;
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
};

const onDragOver = (index: number): void => {
  if (dragIndex.value === null || dragIndex.value === index) return;
  const list = [...projects.value];
  const [moved] = list.splice(dragIndex.value, 1);
  if (!moved) return;
  list.splice(index, 0, moved);
  projects.value = list;
  dragIndex.value = index;
};

const onDragEnd = async (): Promise<void> => {
  if (dragIndex.value === null) return;
  dragIndex.value = null;
  const result = await saveProjectOrder(
    category.value,
    projects.value.map((project) => project.folder)
  );
  if (result.success) success('Ordre des projets enregistré');
  else toastError("L'enregistrement de l'ordre a échoué");
};

// ── Détail ───────────────────────────────────────────────────────────────
const current = ref<Project | null>(null);
const photos = ref<ImageItem[]>([]);

const openProject = (folder: string): void => {
  if (dragIndex.value !== null) return;
  router.push({ query: { projet: folder } });
};

const closeProject = (): void => {
  router.push({ query: {} });
};

const reloadCurrent = async (): Promise<void> => {
  const folder = currentFolder.value;
  if (!folder) return;
  const project = await loadProject(category.value, folder);
  const [items, order] = await Promise.all([fetchImagesFromFolder(project.path), fetchOrder(project.path)]);
  if (currentFolder.value !== folder) return;
  current.value = project;
  photos.value = applyOrder(items, order);
};

const onPhotosReorder = async (ordered: ImageItem[]): Promise<void> => {
  if (!current.value) return;
  photos.value = ordered;
  const result = await savePhotoOrder(
    current.value.path,
    ordered.map((photo) => photo.name)
  );
  if (result.success) success('Ordre enregistré');
  else toastError("L'enregistrement de l'ordre a échoué");
};

const removePhoto = async (path: string) => {
  const result = await deleteImage(path);
  if (result.success && current.value) {
    photos.value = photos.value.filter((photo) => photo.path !== path);
    await savePhotoOrder(
      current.value.path,
      photos.value.map((photo) => photo.name)
    );
  }
  return result;
};

// ── Création / édition ───────────────────────────────────────────────────
const formOpen = ref(false);
const formMode = ref<'create' | 'edit'>('create');
const formInitial = ref<ProjectMeta | null>(null);
const formLoading = ref(false);
const formError = ref<string | null>(null);

const openCreate = (): void => {
  formMode.value = 'create';
  formInitial.value = null;
  formError.value = null;
  formOpen.value = true;
};

const openEdit = (): void => {
  if (!current.value) return;
  formMode.value = 'edit';
  formInitial.value = current.value.meta ?? parseFolderName(current.value.folder);
  formError.value = null;
  formOpen.value = true;
};

const onFormSubmit = async (meta: ProjectMeta): Promise<void> => {
  formLoading.value = true;
  formError.value = null;

  if (formMode.value === 'create') {
    const result = await createProject(category.value, meta);
    formLoading.value = false;
    if (!result.success || !result.folder) {
      formError.value = result.error ?? 'Création impossible.';
      return;
    }
    formOpen.value = false;
    success('Projet créé — ajoutez maintenant ses photos');
    await router.push({ query: { projet: result.folder } });
    await nextTick();
    uploader.value?.open();
    return;
  }

  if (!current.value) return;
  const result = await saveMeta(current.value.path, meta);
  formLoading.value = false;
  if (!result.success) {
    formError.value = `L'enregistrement a échoué : ${(result.error as Error)?.message ?? 'erreur inconnue'}`;
    return;
  }
  formOpen.value = false;
  success('Infos enregistrées');
  await reloadCurrent();
};

// ── Suppression du projet ────────────────────────────────────────────────
const deleteOpen = ref(false);
const deleting = ref(false);
const deleteError = ref<string | null>(null);

const onDeleteProject = async (): Promise<void> => {
  if (!current.value) return;
  deleting.value = true;
  deleteError.value = null;
  const result = await deleteProject(category.value, current.value.folder);
  deleting.value = false;
  if (!result.success) {
    deleteError.value = `La suppression a échoué : ${(result.error as Error)?.message ?? 'erreur inconnue'}`;
    return;
  }
  deleteOpen.value = false;
  success('Projet supprimé');
  closeProject();
};

// ── Chargement selon l'URL ───────────────────────────────────────────────
// Le client Supabase n'existe que côté navigateur : on charge au montage.
const sync = async (categoryChanged: boolean): Promise<void> => {
  if (categoryChanged) search.value = '';
  current.value = null;
  photos.value = [];
  if (currentFolder.value) await reloadCurrent();
  else await loadProjects();
};

watch([category, currentFolder], ([newCategory], [oldCategory]) => sync(newCategory !== oldCategory));

onMounted(() => sync(true));
</script>
