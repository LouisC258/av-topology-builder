import type { AVProject } from '../types/av';
import { parseProjectJson } from '../exporters/legacyImporter';

/**
 * Browser File System Access API bridge for direct local hard-disk editing
 * (Chrome / Edge desktop). Falls back cleanly to standard file download/upload
 * when unavailable.
 */

interface FilePickerHandle {
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

interface FSWindow extends Window {
  showOpenFilePicker?: (opts?: unknown) => Promise<FilePickerHandle[]>;
  showSaveFilePicker?: (opts?: unknown) => Promise<FilePickerHandle>;
}

let activeFileHandle: FilePickerHandle | null = null;

export function supportsNativeDiskSave(): boolean {
  const w = window as unknown as FSWindow;
  return typeof w.showOpenFilePicker === 'function' && typeof w.showSaveFilePicker === 'function';
}

export function getLinkedDiskFileName(): string | null {
  return activeFileHandle?.name || null;
}

export function clearLinkedDiskFile(): void {
  activeFileHandle = null;
}

export async function openProjectFromLocalDisk(): Promise<{
  project: AVProject;
  fileName: string;
  sourceVersion: '6.0' | 'legacy_v5';
} | null> {
  const w = window as unknown as FSWindow;
  if (!w.showOpenFilePicker) return null;
  try {
    const [handle] = await w.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: 'AV- Topology Builder Project (.avproj.json / .json)',
          accept: { 'application/json': ['.json', '.avproj.json'] },
        },
      ],
    });
    if (!handle) return null;
    const file = await handle.getFile();
    const text = await file.text();
    const parsed = parseProjectJson(text);
    activeFileHandle = handle;
    return {
      project: parsed.project,
      fileName: handle.name,
      sourceVersion: parsed.sourceVersion,
    };
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') return null;
    throw err;
  }
}

export async function saveProjectToLocalDisk(
  project: AVProject,
  forceSaveAs = false
): Promise<{ fileName: string; mode: 'direct' | 'save_as' } | null> {
  const w = window as unknown as FSWindow;
  if (!w.showSaveFilePicker) return null;

  try {
    let handle = forceSaveAs ? null : activeFileHandle;
    let mode: 'direct' | 'save_as' = 'direct';
    if (!handle) {
      const safe = (project.metadata.dwg || 'AV-PROJECT').replace(/[^a-zA-Z0-9_-]/g, '_');
      handle = await w.showSaveFilePicker({
        suggestedName: `${safe}_${project.metadata.date || 'draft'}.avproj.json`,
        types: [
          {
            description: 'AV- Topology Builder Project (.avproj.json)',
            accept: { 'application/json': ['.avproj.json', '.json'] },
          },
        ],
      });
      activeFileHandle = handle;
      mode = 'save_as';
    }

    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(project, null, 2));
    await writable.close();
    return { fileName: handle.name, mode };
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') return null;
    throw err;
  }
}
