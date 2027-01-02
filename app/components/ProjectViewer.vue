<template>
  <div
    ref="root"
    class="fixed inset-0 z-50 flex h-[100dvh] flex-col overflow-hidden text-black select-none md:flex-row"
    role="dialog"
    aria-modal="true"
    :aria-label="info.title"
    @contextmenu.prevent
  >
    <div ref="backdrop" class="absolute inset-0 bg-white" />

    <button
      ref="closeBtn"
      type="button"
      class="group absolute right-4 top-4 z-30 flex items-center gap-3 text-[11px] uppercase tracking-[0.25em] outline-none md:right-8 md:top-7"
      aria-label="Fermer"
      @click="close"
    >
      <span class="hidden md:inline">Fermer</span>
      <span class="flex size-10 items-center justify-center rounded-full bg-black/5 transition-colors duration-300 group-hover:bg-black group-hover:text-white">
        <Icon name="lucide:x" class="size-4" />
      </span>
    </button>

    <!-- Photos -->
    <div class="relative z-10 h-[60dvh] shrink-0 px-4 pb-3 pt-16 md:h-full md:flex-1 md:py-10 md:pl-10 md:pr-4 lg:pl-16">
      <div
        ref="stage"
        class="relative h-full w-full touch-pan-y"
        @pointerdown="onPointerDown"
        @pointerup="onPointerUp"
        @pointercancel="pointerStart = null"
        @wheel.passive="onWheel"
        @click="onStageClick"
      >
        <div v-for="(photo, i) in photos" :key="photo.path" :ref="(el) => setSlide(el, i)" class="invisible absolute inset-0 overflow-hidden bg-white">
          <div class="relative h-full w-full will-change-transform">
            <template v-if="loaded.has(i)">
              <img
                :src="gridSrc(photo.url)"
                aria-hidden="true"
                draggable="false"
                decoding="async"
                class="pointer-events-none absolute inset-0 h-full w-full object-contain"
              >
              <img
                :src="previewSrc(photo.url)"
                :alt="`${info.title} — photo ${i + 1}`"
                draggable="false"
                decoding="async"
                :fetchpriority="i === index ? 'high' : 'low'"
                class="pointer-events-none relative h-full w-full object-contain transition-opacity duration-500"
                :class="ready.has(i) ? 'opacity-100' : 'opacity-0'"
                @load="ready.add(i)"
              >
            </template>
          </div>
        </div>
      </div>
    </div>

    <!-- Infos -->
    <aside class="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-6 md:w-[24rem] md:flex-none md:overflow-visible md:py-28 md:pl-6 md:pr-10 lg:w-[28rem]">
      <p data-reveal class="mb-3 hidden text-[9px] uppercase tracking-[0.3em] text-black/40 md:block">{{ categoryLabel }}</p>

      <h2 class="text-[1.3rem] leading-[1.15] md:text-[1.8rem] lg:text-[2.1rem]" style="font-family: 'Playfair Display', serif">
        <span v-for="(word, i) in titleWords" :key="`${word}-${i}`" class="mr-[0.25em] inline-block overflow-hidden pb-[0.12em] align-top">
          <span data-word class="inline-block">{{ word }}</span>
        </span>
      </h2>

      <dl v-if="info.location || info.architect" class="mt-4 flex flex-wrap gap-x-10 gap-y-3 text-xs md:mt-8 md:flex-col md:gap-5 md:text-[13px]">
        <div v-if="info.location" data-reveal>
          <dt class="text-[9px] uppercase tracking-[0.28em] text-black/40">Lieu</dt>
          <dd class="mt-1">{{ info.location }}</dd>
        </div>
        <div v-if="info.architect" data-reveal>
          <dt class="text-[9px] uppercase tracking-[0.28em] text-black/40">Architecte</dt>
          <dd class="mt-1">{{ info.architect }}</dd>
        </div>
      </dl>

      <div v-if="photos.length > 1" data-reveal class="mt-auto pt-6">
        <div class="mb-4 flex items-center justify-between">
          <span class="text-[11px] tabular-nums tracking-[0.2em]">
            {{ pad(index + 1) }}<span class="text-black/35"> / {{ pad(photos.length) }}</span>
          </span>
          <div class="flex gap-1">
            <button
              type="button"
              class="flex size-10 items-center justify-center rounded-full outline-none transition-colors duration-300 hover:bg-black hover:text-white"
              aria-label="Photo précédente"
              @click="go(-1)"
            >
              <Icon name="lucide:arrow-left" class="size-4" />
            </button>
            <button
              type="button"
              class="flex size-10 items-center justify-center rounded-full outline-none transition-colors duration-300 hover:bg-black hover:text-white"
              aria-label="Photo suivante"
              @click="go(1)"
            >
              <Icon name="lucide:arrow-right" class="size-4" />
            </button>
          </div>
        </div>

        <div class="relative mb-4 h-px w-full bg-black/10">
          <div ref="progressBar" class="absolute inset-0 origin-left bg-black" />
        </div>

        <div ref="thumbStrip" class="no-scrollbar relative flex gap-2 overflow-x-auto">
          <button
            v-for="(photo, i) in photos"
            :key="photo.path"
            type="button"
            class="h-14 shrink-0 outline-none transition-opacity duration-500"
            :class="i === index ? 'opacity-100' : 'opacity-30 hover:opacity-70'"
            :aria-label="`Voir la photo ${i + 1}`"
            @click="void goTo(i)"
          >
            <img :src="thumbSrc(photo.url)" alt="" draggable="false" loading="lazy" class="pointer-events-none h-full w-auto object-cover" >
          </button>
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, type ComponentPublicInstance } from 'vue';
import gsap from 'gsap';
import type { Project } from '~/composables/useProjects';

const props = defineProps<{
  project: Project;
  /** Image cliquée dans la grille : point de départ / d'arrivée de l'animation. */
  origin: HTMLImageElement | null;
  categoryLabel: string;
}>();

const emit = defineEmits<{ closed: [] }>();

const { gridSrc, previewSrc, thumbSrc, preload } = useProjectImages();

const photos = computed(() => props.project.photos);
const info = computed(() => props.project.info);
const titleWords = computed(() => info.value.title.split(/\s+/).filter(Boolean));
const pad = (n: number): string => String(n).padStart(2, '0');

const root = ref<HTMLElement | null>(null);
const backdrop = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const closeBtn = ref<HTMLElement | null>(null);
const progressBar = ref<HTMLElement | null>(null);
const thumbStrip = ref<HTMLElement | null>(null);

const index = ref(0);
const loaded = reactive(new Set<number>());
const ready = reactive(new Set<number>());
const slides: HTMLElement[] = [];
const setSlide = (el: Element | ComponentPublicInstance | null, i: number): void => {
  if (el instanceof HTMLElement) slides[i] = el;
};

let animating = false;
let closing = false;

const wrap = (i: number): number => {
  const n = photos.value.length;
  return ((i % n) + n) % n;
};

const ensureLoaded = (i: number): void => {
  [i - 1, i, i + 1].forEach((j) => loaded.add(wrap(j)));
};

/** Précharge toutes les photos du projet en arrière-plan, en partant de la photo courante. */
let preloadStopped = false;
const preloadAll = async (): Promise<void> => {
  const total = photos.value.length;
  const order = Array.from({ length: total }, (_, k) => wrap(index.value + (k % 2 ? Math.ceil(k / 2) : -k / 2)));
  const queue = [...new Set(order)];
  const worker = async (): Promise<void> => {
    while (queue.length && !preloadStopped) {
      const i = queue.shift() as number;
      const photo = photos.value[i];
      if (!photo) continue;
      await preload(previewSrc(photo.url));
      if (!preloadStopped) loaded.add(i);
    }
  };
  await Promise.all([worker(), worker()]);
};

/** Attend que la photo HD soit décodée (max `timeout` ms) pour éviter un à-coup pendant l'animation. */
const waitForDecode = (i: number, timeout = 350): Promise<void> => {
  const image = slides[i]?.querySelector<HTMLImageElement>('img[alt]');
  if (!image) return Promise.resolve();
  const decoded = image.complete && image.naturalWidth ? image.decode().catch(() => undefined) : new Promise<void>((resolve) => image.addEventListener('load', () => resolve(), { once: true }));
  return Promise.race([decoded, new Promise<void>((resolve) => setTimeout(resolve, timeout))]);
};

type Rect = { left: number; top: number; width: number; height: number };

/** Rectangle occupé par une image `object-contain` de ratio donné dans une boîte. */
const fitRect = (box: DOMRect, ratio: number): Rect => {
  const width = ratio > box.width / box.height ? box.width : box.height * ratio;
  const height = width / ratio;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
};

const toPx = (rect: Rect) => ({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });

/** Copie flottante de l'image, utilisée pour la transition grille ↔ visionneuse. */
const makeClone = (source: HTMLImageElement, rect: Rect): HTMLImageElement => {
  const clone = document.createElement('img');
  clone.src = source.currentSrc || source.src;
  clone.alt = '';
  clone.draggable = false;
  Object.assign(clone.style, {
    position: 'fixed',
    margin: '0',
    objectFit: 'cover',
    zIndex: '60',
    pointerEvents: 'none',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`
  });
  document.body.appendChild(clone);
  return clone;
};

/** Masque / réaffiche l'image d'origine dans la grille pendant la transition. */
const setOriginHidden = (hidden: boolean): void => {
  const origin = props.origin;
  if (origin) origin.style.visibility = hidden ? 'hidden' : '';
};

const canMorph = (): boolean => !!(props.origin && props.origin.naturalWidth && stage.value && props.origin.isConnected);

const targets = () => {
  const q = gsap.utils.selector(root.value);
  return { words: q('[data-word]'), reveals: q('[data-reveal]') };
};

const open = async (): Promise<void> => {
  document.body.style.overflow = 'hidden';
  ensureLoaded(0);
  await nextTick();

  const { words, reveals } = targets();
  const first = slides[0];
  const total = photos.value.length;

  animating = true;
  gsap.set(words, { yPercent: 115 });
  gsap.set(reveals, { autoAlpha: 0, y: 18 });
  gsap.set(closeBtn.value, { autoAlpha: 0 });
  if (progressBar.value) gsap.set(progressBar.value, { scaleX: 1 / total });

  const tl = gsap.timeline({ onComplete: () => (animating = false) });
  tl.fromTo(backdrop.value, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, 0);

  if (canMorph() && first) {
    const origin = props.origin as HTMLImageElement;
    const from = origin.getBoundingClientRect();
    const to = fitRect((stage.value as HTMLElement).getBoundingClientRect(), origin.naturalWidth / origin.naturalHeight);
    const clone = makeClone(origin, from);
    setOriginHidden(true);

    tl.to(clone, { ...toPx(to), duration: 1.15, ease: 'expo.inOut' }, 0)
      .set(first, { autoAlpha: 1 }, 1.15)
      .add(() => clone.remove(), 1.2);
  } else if (first) {
    tl.fromTo(first, { autoAlpha: 0, scale: 1.04 }, { autoAlpha: 1, scale: 1, duration: 1, ease: 'expo.out' }, 0.2);
  }

  void preloadAll();

  tl.to(words, { yPercent: 0, duration: 1.1, stagger: 0.05, ease: 'expo.out' }, 0.6)
    .to(reveals, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'expo.out' }, 0.85)
    .to(closeBtn.value, { autoAlpha: 1, duration: 0.6 }, 0.85);
};

const finish = (): void => {
  setOriginHidden(false);
  document.body.style.overflow = '';
  emit('closed');
};

const close = (): void => {
  if (closing || animating) return;
  closing = true;

  const { words, reveals } = targets();
  const slide = slides[index.value];
  const tl = gsap.timeline({ onComplete: finish });

  tl.to(words, { yPercent: -115, duration: 0.5, stagger: 0.03, ease: 'power3.in' }, 0).to([...reveals, closeBtn.value], { autoAlpha: 0, duration: 0.35 }, 0);

  if (index.value === 0 && canMorph() && slide) {
    const origin = props.origin as HTMLImageElement;
    const from = fitRect((stage.value as HTMLElement).getBoundingClientRect(), origin.naturalWidth / origin.naturalHeight);
    const clone = makeClone(origin, from);
    gsap.set(slide, { autoAlpha: 0 });

    tl.to(clone, { ...toPx(origin.getBoundingClientRect()), duration: 0.95, ease: 'expo.inOut' }, 0.15)
      .to(backdrop.value, { autoAlpha: 0, duration: 0.6, ease: 'power2.inOut' }, 0.4)
      .add(() => {
        setOriginHidden(false);
        clone.remove();
      });
  } else {
    setOriginHidden(false);
    tl.to(slide ?? [], { autoAlpha: 0, y: 40, duration: 0.6, ease: 'power3.in' }, 0).to(backdrop.value, { autoAlpha: 0, duration: 0.5, ease: 'power2.inOut' }, 0.35);
  }
};

const scrollThumbIntoView = (i: number): void => {
  const strip = thumbStrip.value;
  const thumb = strip?.children[i] as HTMLElement | undefined;
  if (!strip || !thumb) return;
  strip.scrollTo({ left: thumb.offsetLeft - strip.clientWidth / 2 + thumb.clientWidth / 2, behavior: 'smooth' });
};

const goTo = async (target: number, direction?: number): Promise<void> => {
  const total = photos.value.length;
  if (animating || closing || total < 2) return;

  const next = wrap(target);
  if (next === index.value) return;

  const dir = direction ?? (next > index.value ? 1 : -1);
  const current = slides[index.value];
  const incoming = slides[next];
  if (!current || !incoming) return;

  animating = true;
  ensureLoaded(next);
  index.value = next;
  scrollThumbIntoView(next);
  if (progressBar.value) gsap.to(progressBar.value, { scaleX: (next + 1) / total, duration: 0.9, ease: 'expo.out' });

  await nextTick();
  await waitForDecode(next);
  if (closing) return;

  const tl = gsap.timeline({
    defaults: { duration: 1, ease: 'expo.out' },
    onComplete: () => {
      gsap.set(current, { autoAlpha: 0, xPercent: 0, zIndex: 0 });
      animating = false;
    }
  });

  tl.set(incoming, {
    autoAlpha: 1,
    zIndex: 2,
    xPercent: 0,
    clipPath: dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)'
  })
    .set(current, { zIndex: 1 })
    .to(incoming, { clipPath: 'inset(0% 0% 0% 0%)' }, 0)
    .fromTo(incoming.firstElementChild, { scale: 1.2, xPercent: 10 * dir }, { scale: 1, xPercent: 0 }, 0)
    .to(current, { xPercent: -12 * dir }, 0);
};

const go = (dir: number): void => void goTo(index.value + dir, dir);

// Navigation : molette, glisser (mobile), clic gauche/droite sur la photo, clavier.
let wheelLockedUntil = 0;
const onWheel = (event: WheelEvent): void => {
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (Math.abs(delta) < 25 || Date.now() < wheelLockedUntil) return;
  wheelLockedUntil = Date.now() + 1000;
  go(delta > 0 ? 1 : -1);
};

const pointerStart = ref<{ x: number; y: number } | null>(null);
let swiped = false;

const onPointerDown = (event: PointerEvent): void => {
  pointerStart.value = { x: event.clientX, y: event.clientY };
  swiped = false;
};

const onPointerUp = (event: PointerEvent): void => {
  if (!pointerStart.value) return;
  const dx = event.clientX - pointerStart.value.x;
  const dy = event.clientY - pointerStart.value.y;
  pointerStart.value = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    swiped = true;
    go(dx < 0 ? 1 : -1);
  }
};

const onStageClick = (event: MouseEvent): void => {
  if (swiped) {
    swiped = false;
    return;
  }
  const rect = stage.value?.getBoundingClientRect();
  if (!rect) return;
  go(event.clientX < rect.left + rect.width / 2 ? -1 : 1);
};

const onKeyDown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape') close();
  else if (event.key === 'ArrowRight') go(1);
  else if (event.key === 'ArrowLeft') go(-1);
};

onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
  void open();
});

onBeforeUnmount(() => {
  preloadStopped = true;
  window.removeEventListener('keydown', onKeyDown);
  setOriginHidden(false);
  document.body.style.overflow = '';
});

defineExpose({ close });
</script>

<style scoped>
.no-scrollbar {
  scrollbar-width: none;
}
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
</style>
