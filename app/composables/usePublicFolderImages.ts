export const usePublicFolderImages = (folder: string) => {
  const { $supabase } = useNuxtApp();

  const images = ref<string[]>([]);
  const isLoading = ref<boolean>(true);

  onMounted(async () => {
    if (!$supabase) {
      isLoading.value = false;
      return;
    }

    const { data, error } = await $supabase.storage.from('Photos').list(folder, {
      limit: 100,
      sortBy: { column: 'name', order: 'asc' }
    });

    if (error || !data) {
      console.error(`Erreur chargement du dossier « ${folder} »`, error);
      isLoading.value = false;
      return;
    }

    images.value = data
      .filter((file) => !!file.name && !file.name.startsWith('.') && file.name.toLowerCase().endsWith('.webp'))
      .map((file) => {
        const { data: publicData } = $supabase.storage.from('Photos').getPublicUrl(`${folder}/${file.name}`);
        return versionedUrl(publicData.publicUrl, file.updated_at);
      });

    isLoading.value = false;
  });

  return { images, isLoading };
};
