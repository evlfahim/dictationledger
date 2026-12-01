/** Vault persistence: IndexedDB load/save + plain-text export/import. */
import { serializeVault, parseVault, type VaultData, type Task, type Transcript } from '@dictationledger/core';
import { IndexedDBVaultStore } from './idb';

const store = new IndexedDBVaultStore();

export async function loadVault(): Promise<VaultData> {
  try { return await store.load(); } catch { return { transcripts: [], tasks: [] }; }
}

export async function saveVault(data: VaultData): Promise<void> {
  try { await store.save(data); } catch { /* ignore */ }
}

export function downloadVault(data: VaultData): void {
  const blob = new Blob([serializeVault(data)], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `dictationledger-vault-${new Date().toISOString().slice(0, 10)}.txt`; a.click();
  URL.revokeObjectURL(url);
}

export function parseVaultText(text: string): VaultData { return parseVault(text); }

export type { VaultData, Task, Transcript };
