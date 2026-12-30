import { collection, type DocumentFile } from './document';
import { seal, unseal } from './vault';

// 保存基准版本，恢复时仍以首次编辑所依据的 SHA 判定冲突。
export async function localDrafts(repository: string, key: CryptoKey, salt: string) {
  const prefix = `site-editor:v1:${repository}:${salt}:draft:`;
  const files = new Map<string, DocumentFile>();
  const failed = new Set<string>();
  const pending = new Map<string, Promise<void>>();
  for (const slot of Object.keys(localStorage)) {
    if (!slot.startsWith(prefix)) continue;
    try {
      const data = await unseal(key, slot, JSON.parse(localStorage.getItem(slot)!));
      const file: DocumentFile = JSON.parse(data);
      collection(file.path);
      if (slot === prefix + file.path && typeof file.source === 'string' && typeof file.original === 'string')
        files.set(file.path, file);
    } catch { failed.add(slot); }
  }

  function remove(path: string) {
    const slot = prefix + path;
    files.delete(path);
    pending.delete(slot);
    try {
      localStorage.removeItem(slot);
      failed.delete(slot);
    } catch { failed.add(slot); }
  }

  function save(file: DocumentFile) {
    if (file.sha && file.source === file.original) return remove(file.path);
    files.set(file.path, file);
    const slot = prefix + file.path;
    // 加密异步完成。较旧的一次输入即使较晚返回，也不能覆盖新的内容。
    const operation = seal(key, slot, JSON.stringify(file)).then((box) => {
      if (pending.get(slot) !== operation) return;
      localStorage.setItem(slot, JSON.stringify(box));
      failed.delete(slot);
    }).catch(() => { failed.add(slot); }).finally(() => {
      if (pending.get(slot) === operation) pending.delete(slot);
    });
    pending.set(slot, operation);
  }
  async function flush() { await Promise.all(pending.values()); }
  return { files, save, remove, flush, get persistent() { return !failed.size && !pending.size; } };
}
