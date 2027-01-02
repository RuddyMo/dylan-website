/**
 * Ajoute la date de modification du fichier à son URL publique Supabase.
 * Remplacer une photo en gardant le même nom change ainsi l'URL : le navigateur
 * et le CDN (cache d'1 h) ne ressortent plus l'ancienne version.
 */
export const versionedUrl = (url: string, updatedAt?: string | null): string => {
  if (!url || !updatedAt) return url;
  const version = Date.parse(updatedAt);
  if (Number.isNaN(version)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}v=${version}`;
};
