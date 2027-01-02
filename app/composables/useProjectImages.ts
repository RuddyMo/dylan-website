/**
 * URLs d'images partagées entre la grille et la visionneuse : mêmes paramètres
 * = mêmes URLs = réutilisation du cache navigateur.
 */
export const useProjectImages = () => {
  const img = useImage();

  const gridSrc = (url: string): string => img(url, { width: 600, quality: 70, format: 'webp' });
  const previewSrc = (url: string): string => img(url, { width: 1600, quality: 80, format: 'webp' });
  const thumbSrc = (url: string): string => img(url, { height: 112, quality: 60, format: 'webp' });

  /** Télécharge et décode une image en arrière-plan (résout même en cas d'erreur). */
  const preload = (src: string): Promise<void> =>
    new Promise((resolve) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        image.decode().then(resolve, resolve);
      };
      image.onerror = () => resolve();
      image.src = src;
    });

  return { gridSrc, previewSrc, thumbSrc, preload };
};
