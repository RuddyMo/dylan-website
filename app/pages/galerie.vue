<template>
  <div class="bg-white pb-12" @contextmenu.prevent>
    <div class="max-w-[90%] mx-auto">
      <div class="flex justify-center gap-4 mb-2">
        <button
          v-for="(button, index) in buttons"
          :key="index"
          class="text-sm text-black relative cursor-none px-1 before:inline-block before:content-['.'] before:absolute before:left-0 before:opacity-0 before:translate-x-2 before:transition-all before:duration-300 hover:before:opacity-100 hover:before:translate-x-0"
          :class="{ 'font-bold': typeSelected === button.type }"
          @click="typeSelected = button.type"
        >
          {{ button.label }}
        </button>
      </div>

      <div v-if="isInitialLoading" class="grid w-full grid-cols-12 gap-4">
        <div class="animate-pulse col-start-2 col-span-2 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-span-2 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-span-2 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-span-4 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-start-2 col-span-4 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-span-2 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-span-2 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-span-2 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-start-2 col-span-2 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-span-4 h-80 w-full bg-gray-300" />
        <div class="animate-pulse col-span-4 h-80 w-full bg-gray-300" />
      </div>

      <div v-else ref="grid" class="grid-gallery">
        <div
          v-for="project in projects"
          :key="project.path"
          class="grid-item group relative overflow-hidden outline-none"
          role="button"
          tabindex="0"
          :aria-label="project.info.title"
          @pointerenter="warmProject(project)"
          @touchstart.passive="warmProject(project)"
          @click="openProject(project, $event)"
          @keydown.enter="openProject(project, $event)"
        >
          <img
            :src="gridSrc(coverUrl(project))"
            :alt="project.info.title"
            loading="lazy"
            decoding="async"
            class="block w-full h-[200px] min-h-0 object-cover select-none transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] md:h-[33vh] md:min-h-40 md:w-auto md:group-hover:scale-[1.04] pointer-events-none"
            draggable="false"
            style="-webkit-user-drag: none"
          >
          <div
            class="pointer-events-none absolute inset-x-0 bottom-0 hidden translate-y-2 bg-gradient-to-t from-black/55 to-transparent px-3 pb-2.5 pt-10 text-left text-white opacity-0 transition-all duration-500 md:block md:group-hover:translate-y-0 md:group-hover:opacity-100"
          >
            <p class="text-sm leading-tight" style="font-family: 'Playfair Display', serif">{{ project.info.title }}</p>
            <p v-if="project.info.location" class="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-white/75">{{ project.info.location }}</p>
          </div>
        </div>

        <p v-if="!projects.length && !isLoadingMore" class="col-span-12 mt-8 text-center text-sm text-gray-500">Aucun projet à afficher pour cette catégorie.</p>

        <div v-if="hasMore" ref="loadMoreTrigger" class="w-full py-6 mb-6 text-center text-sm text-gray-500">
          <span v-if="isLoadingMore">Chargement...</span>
          <span v-else>Scroll pour charger plus</span>
        </div>
      </div>
    </div>

    <ProjectViewer
      v-if="activeProject"
      :key="activeProject.path"
      :project="activeProject"
      :origin="originImage"
      :category-label="currentLabel"
      @closed="activeProject = null"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch, type Ref } from 'vue';
import gsap from 'gsap';
import type { ButtonItem, GalleryType } from '~/types/IGalerieImage';
import { useProjects, type Project } from '~/composables/useProjects';
import { parseFolderName } from '~/utils/projectInfo';

definePageMeta({
  layout: 'navbar'
});

const { listProjectFolders, loadProject } = useProjects();
const { gridSrc, previewSrc, preload } = useProjectImages();
const coverUrl = (project: Project): string => project.photos[0]?.url ?? '';

const buttons: ButtonItem[] = [
  { label: 'Architecture', type: 'archi' }
  // Onglets masqués temporairement
  // { label: 'Voyage', type: 'voyage' },
  // { label: 'Art', type: 'art' }
];

const typeSelected: Ref<GalleryType> = ref<GalleryType>('archi');
const currentLabel = computed(() => buttons.find((button) => button.type === typeSelected.value)?.label ?? '');

const projects: Ref<Project[]> = ref<Project[]>([]);
let folders: string[] = [];
let loadToken = 0;

/** Pays mis en avant en tête de galerie, dans un ordre mélangé à chaque visite. */
const FEATURED_COUNTRIES = new Set(['Italie', 'Espagne', 'Suisse']);

const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
};

/** Projets des pays mis en avant d'abord (mélangés), puis les autres dans l'ordre de l'admin. */
const featuredFirst = (list: string[]): string[] => {
  const isFeatured = (folder: string): boolean => FEATURED_COUNTRIES.has(parseFolderName(folder).country ?? '');
  return [...shuffle(list.filter(isFeatured)), ...list.filter((folder) => !isFeatured(folder))];
};

const pageSize = 12;
const offset = ref(0);
const hasMore = ref(true);
const isInitialLoading = ref(true);
const isLoadingMore = ref(false);

const grid: Ref<HTMLElement | null> = ref(null);
const loadMoreTrigger: Ref<HTMLElement | null> = ref(null);
let observer: IntersectionObserver | null = null;

const preloadImage = (url: string): Promise<void> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = url;
  });

/** Fait apparaître en cascade les vignettes qui viennent d'être ajoutées. */
const revealNewItems = async (fromIndex: number): Promise<void> => {
  await nextTick();
  const items = Array.from(grid.value?.querySelectorAll<HTMLElement>('.grid-item') ?? []).slice(fromIndex);
  if (!items.length) return;
  gsap.fromTo(items, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.06, ease: 'expo.out', clearProps: 'transform' });
};

const fetchNextPage = async (): Promise<void> => {
  if (isLoadingMore.value || !hasMore.value) return;

  const token = loadToken;
  const isInitial = isInitialLoading.value;
  isLoadingMore.value = true;

  const batch = folders.slice(offset.value, offset.value + pageSize);
  offset.value += batch.length;

  const loaded = (await Promise.all(batch.map((folder) => loadProject(typeSelected.value, folder)))).filter((project) => project.photos.length > 0);
  if (token !== loadToken) return;

  if (isInitial) {
    await Promise.all(loaded.map((project) => preloadImage(gridSrc(coverUrl(project)))));
    if (token !== loadToken) return;
  }

  const start = projects.value.length;
  projects.value.push(...loaded);
  hasMore.value = offset.value < folders.length;
  isLoadingMore.value = false;
  isInitialLoading.value = false;

  await revealNewItems(start);

  // Relance l'observer : si le déclencheur est toujours visible, on charge la page suivante.
  if (observer && loadMoreTrigger.value) {
    observer.unobserve(loadMoreTrigger.value);
    observer.observe(loadMoreTrigger.value);
  }
};

const setupObserver = async (): Promise<void> => {
  observer?.disconnect();
  observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) void fetchNextPage();
  });

  await nextTick();
  if (loadMoreTrigger.value) observer.observe(loadMoreTrigger.value);
};

const loadCategory = async (): Promise<void> => {
  const token = ++loadToken;
  projects.value = [];
  offset.value = 0;
  hasMore.value = true;
  isInitialLoading.value = true;
  isLoadingMore.value = false;

  const result = await listProjectFolders(typeSelected.value);
  if (token !== loadToken) return;
  folders = featuredFirst(result.folders);

  await fetchNextPage();
  await setupObserver();
};

// Visionneuse
const activeProject: Ref<Project | null> = ref(null);
const originImage: Ref<HTMLImageElement | null> = ref(null);

/** Précharge les premières grandes photos dès le survol : l'ouverture est alors instantanée. */
const warmed = new Set<string>();
const warmProject = (project: Project): void => {
  if (warmed.has(project.path)) return;
  warmed.add(project.path);
  project.photos.slice(0, 2).forEach((photo) => void preload(previewSrc(photo.url)));
};

const openProject = (project: Project, event: Event): void => {
  if (activeProject.value) return;
  warmProject(project);
  originImage.value = (event.currentTarget as HTMLElement).querySelector('img');
  activeProject.value = project;
};

function preventImageDrag(e: Event): void {
  if (e.target instanceof HTMLImageElement) e.preventDefault();
}

watch(typeSelected, () => loadCategory());

onMounted(() => {
  document.addEventListener('dragstart', preventImageDrag);
  document.addEventListener('copy', preventImageDrag);
  void loadCategory();
});

onUnmounted(() => {
  document.removeEventListener('dragstart', preventImageDrag);
  document.removeEventListener('copy', preventImageDrag);
  observer?.disconnect();
  observer = null;
});
</script>

<style scoped>
.grid-gallery {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  padding: 0 5px;
}
.grid-item {
  -webkit-tap-highlight-color: transparent;
}
@media (min-width: 768px) {
  .grid-gallery {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: center;
    padding: 0;
  }
}
</style>
