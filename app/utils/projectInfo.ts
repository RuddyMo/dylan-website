/**
 * Infos d'un projet de la galerie.
 *
 * Un projet = un dossier Supabase `gallerie/<catégorie>/<Nom-Ville-Pays-Architecte>`.
 * Les infos affichées viennent du nom du dossier, ou d'un fichier `.meta.json`
 * optionnel (créé depuis l'admin) qui permet d'avoir accents et découpage exact.
 */

export type ProjectMeta = {
  title: string;
  city?: string;
  country?: string;
  architect?: string;
};

export type ProjectInfo = {
  title: string;
  location: string;
  architect: string;
};

/** Pays reconnus dans les noms de dossiers (clé sans accent → libellé affiché). */
const COUNTRIES: Record<string, string> = {
  italie: 'Italie',
  france: 'France',
  espagne: 'Espagne',
  suisse: 'Suisse',
  japon: 'Japon',
  portugal: 'Portugal',
  allemagne: 'Allemagne',
  belgique: 'Belgique',
  autriche: 'Autriche',
  'pays-bas': 'Pays-Bas',
  danemark: 'Danemark',
  norvege: 'Norvège',
  suede: 'Suède',
  finlande: 'Finlande',
  islande: 'Islande',
  irlande: 'Irlande',
  ecosse: 'Écosse',
  angleterre: 'Angleterre',
  'royaume-uni': 'Royaume-Uni',
  luxembourg: 'Luxembourg',
  grece: 'Grèce',
  turquie: 'Turquie',
  maroc: 'Maroc',
  chine: 'Chine',
  coree: 'Corée',
  inde: 'Inde',
  australie: 'Australie',
  canada: 'Canada',
  'etats-unis': 'États-Unis',
  usa: 'États-Unis',
  mexique: 'Mexique',
  bresil: 'Brésil',
  chili: 'Chili',
  argentine: 'Argentine'
};

export const COUNTRY_SUGGESTIONS = [...new Set(Object.values(COUNTRIES))].sort((a, b) => a.localeCompare(b, 'fr'));

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** « Musee d art » → « Musee d'art », « St Mary s » → « St Mary's ». */
const humanize = (tokens: string[]): string =>
  tokens
    .join(' ')
    .replace(/\b([dlDL]) (?=\p{L})/gu, "$1'")
    .replace(/(\p{L}) s\b/gu, "$1's")
    .trim();

/** Découpe « Titre-…-Pays-Architecte » : tout ce qui précède le pays est le titre. */
export const parseFolderName = (folder: string): ProjectMeta => {
  const tokens = folder.split('-').filter(Boolean);

  for (let i = tokens.length - 1; i >= 0; i--) {
    const pair = i + 1 < tokens.length ? normalize(`${tokens[i]}-${tokens[i + 1]}`) : '';
    const single = normalize(tokens[i] ?? '');
    const key = pair && COUNTRIES[pair] ? pair : COUNTRIES[single] ? single : null;
    if (!key || i === 0) continue;

    const span = key === pair ? 2 : 1;
    return {
      title: humanize(tokens.slice(0, i)),
      country: COUNTRIES[key],
      architect: humanize(tokens.slice(i + span))
    };
  }

  return { title: humanize(tokens) };
};

export const buildProjectInfo = (folder: string, meta?: ProjectMeta | null): ProjectInfo => {
  const parsed = parseFolderName(folder);
  if (meta?.title) {
    return {
      title: meta.title,
      location: [meta.city, meta.country].filter(Boolean).join(', '),
      architect: meta.architect ?? ''
    };
  }
  return { title: parsed.title, location: parsed.country ?? '', architect: parsed.architect ?? '' };
};

/** Nom de dossier généré à partir des infos : « Banque-Scarpa-Verone-Italie-Carlo-Scarpa ». */
export const projectFolderName = (meta: ProjectMeta): string =>
  [meta.title, meta.city, meta.country, meta.architect]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const naturalCollator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
export const naturalCompare = (a: string, b: string): number => naturalCollator.compare(a, b);
