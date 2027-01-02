import { useImageOrder } from '~/composables/useImageOrder';
import { buildProjectInfo, naturalCompare, projectFolderName } from '~/utils/projectInfo';
import type { ProjectInfo, ProjectMeta } from '~/utils/projectInfo';

const BUCKET = 'Photos';
const META_FILE = '.meta.json';
const ORDER_FILE = '.order.json';
const IMAGE_EXT = /\.(webp|jpe?g|png|avif|gif)$/i;

export type ProjectPhoto = {
  name: string;
  path: string;
  url: string;
};

export type Project = {
  /** Nom du dossier (ex: Banque-Scarpa-Verone-Italie-Carlo-Scarpa). */
  folder: string;
  /** Chemin complet dans le bucket (ex: gallerie/archi/Banque-…). */
  path: string;
  info: ProjectInfo;
  meta: ProjectMeta | null;
  /** Photos dans l'ordre d'affichage : la première est la couverture. */
  photos: ProjectPhoto[];
};

type StorageEntry = { name: string; id: string | null; updated_at?: string | null };

export const categoryFolder = (category: string): string => `gallerie/${category}`;

export const useProjects = () => {
  const supabase = tryUseNuxtApp()?.$supabase;
  const { fetchOrder, saveOrder, applyOrder } = useImageOrder();

  const listEntries = async (folder: string): Promise<StorageEntry[]> => {
    if (!supabase) return [];
    const entries: StorageEntry[] = [];
    const pageSize = 100;
    let offset = 0;

    while (true) {
      const { data, error } = await supabase.storage.from(BUCKET).list(folder, {
        limit: pageSize,
        offset,
        sortBy: { column: 'name', order: 'asc' }
      });
      if (error || !data?.length) break;
      entries.push(...data.filter((entry: StorageEntry) => !!entry.name));
      if (data.length < pageSize) break;
      offset += pageSize;
    }
    return entries;
  };

  const publicUrl = (path: string): string => supabase?.storage.from(BUCKET).getPublicUrl(path).data?.publicUrl ?? '';

  const fetchMeta = async (projectPath: string): Promise<ProjectMeta | null> => {
    if (!supabase) return null;
    try {
      const { data, error } = await supabase.storage.from(BUCKET).download(`${projectPath}/${META_FILE}`);
      if (error || !data) return null;
      const parsed = JSON.parse(await data.text());
      return parsed && typeof parsed.title === 'string' ? (parsed as ProjectMeta) : null;
    } catch {
      return null;
    }
  };

  /** Dossiers-projets d'une catégorie, dans l'ordre défini depuis l'admin. */
  const listProjectFolders = async (category: string): Promise<{ folders: string[]; looseFiles: number }> => {
    const base = categoryFolder(category);
    const entries = await listEntries(base);
    const folders = entries.filter((entry) => entry.id === null && !entry.name.startsWith('.')).map((entry) => ({ name: entry.name }));
    const looseFiles = entries.filter((entry) => entry.id !== null && IMAGE_EXT.test(entry.name)).length;
    const order = entries.some((entry) => entry.name === ORDER_FILE) ? await fetchOrder(base) : [];
    return { folders: applyOrder(folders, order).map((entry) => entry.name), looseFiles };
  };

  const loadProject = async (category: string, folder: string): Promise<Project> => {
    const path = `${categoryFolder(category)}/${folder}`;
    const entries = await listEntries(path);
    const names = new Set(entries.map((entry) => entry.name));

    const [order, meta] = await Promise.all([
      names.has(ORDER_FILE) ? fetchOrder(path) : Promise.resolve([]),
      names.has(META_FILE) ? fetchMeta(path) : Promise.resolve(null)
    ]);

    const files = entries
      .filter((entry) => entry.id !== null && IMAGE_EXT.test(entry.name))
      .map((entry) => ({ name: entry.name, updatedAt: entry.updated_at }))
      .sort((a, b) => naturalCompare(a.name, b.name));

    const photos = applyOrder(files, order).map(({ name, updatedAt }) => ({
      name,
      path: `${path}/${name}`,
      url: versionedUrl(publicUrl(`${path}/${name}`), updatedAt)
    }));

    return { folder, path, meta, info: buildProjectInfo(folder, meta), photos };
  };

  const saveMeta = async (projectPath: string, meta: ProjectMeta): Promise<{ success: boolean; error?: unknown }> => {
    if (!supabase) return { success: false };
    try {
      const clean: ProjectMeta = {
        title: meta.title.trim(),
        city: meta.city?.trim() || undefined,
        country: meta.country?.trim() || undefined,
        architect: meta.architect?.trim() || undefined
      };
      const blob = new Blob([JSON.stringify(clean)], { type: 'application/json' });
      const { error } = await supabase.storage.from(BUCKET).upload(`${projectPath}/${META_FILE}`, blob, {
        upsert: true,
        cacheControl: '0',
        contentType: 'application/json'
      });
      return error ? { success: false, error } : { success: true };
    } catch (e) {
      return { success: false, error: e };
    }
  };

  /** Crée le dossier (via son .meta.json) et le place en tête de la galerie. */
  const createProject = async (
    category: string,
    meta: ProjectMeta
  ): Promise<{ success: boolean; folder?: string; error?: string }> => {
    const folder = projectFolderName(meta);
    if (!folder) return { success: false, error: 'Le titre est obligatoire.' };

    const { folders } = await listProjectFolders(category);
    if (folders.some((name) => name.toLowerCase() === folder.toLowerCase())) {
      return { success: false, error: 'Un projet avec ces informations existe déjà.' };
    }

    const result = await saveMeta(`${categoryFolder(category)}/${folder}`, meta);
    if (!result.success) return { success: false, error: (result.error as Error)?.message ?? 'Création impossible.' };

    await saveOrder(categoryFolder(category), [folder, ...folders]);
    return { success: true, folder };
  };

  const deleteProject = async (category: string, folder: string): Promise<{ success: boolean; error?: unknown }> => {
    if (!supabase) return { success: false };
    const path = `${categoryFolder(category)}/${folder}`;
    const entries = await listEntries(path);
    const paths = entries.filter((entry) => entry.id !== null).map((entry) => `${path}/${entry.name}`);

    if (paths.length) {
      const { data, error } = await supabase.storage.from(BUCKET).remove(paths);
      if (error) return { success: false, error };
      if (!data?.length) return { success: false, error: new Error('Aucun fichier supprimé (policy RLS DELETE manquante ?)') };
    }

    const { folders } = await listProjectFolders(category);
    await saveOrder(categoryFolder(category), folders.filter((name) => name !== folder));
    return { success: true };
  };

  const saveProjectOrder = (category: string, folders: string[]) => saveOrder(categoryFolder(category), folders);
  const savePhotoOrder = (projectPath: string, names: string[]) => saveOrder(projectPath, names);

  return { listProjectFolders, loadProject, saveMeta, createProject, deleteProject, saveProjectOrder, savePhotoOrder };
};
