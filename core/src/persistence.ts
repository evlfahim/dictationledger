/**
 * Persistence abstraction: a vault store for transcripts and tasks.
 * Pure TypeScript; the IndexedDB implementation lives in the app layer.
 */
import type { Task, Transcript } from './model';
import { serializeVault, parseVault, type VaultData } from './vault';

export interface VaultStore {
  load(): Promise<VaultData>;
  save(data: VaultData): Promise<void>;
}

/** In-memory vault store (tests, fallback). */
export class MemoryVaultStore implements VaultStore {
  private data: VaultData = { transcripts: [], tasks: [] };
  async load(): Promise<VaultData> {
    return {
      transcripts: this.data.transcripts.map((t) => ({ ...t, segments: t.segments.map((s) => ({ ...s })) })),
      tasks: this.data.tasks.map((t) => ({ ...t, provenance: { ...t.provenance } })),
    };
  }
  async save(data: VaultData): Promise<void> {
    this.data = {
      transcripts: data.transcripts.map((t) => ({ ...t, segments: t.segments.map((s) => ({ ...s })) })),
      tasks: data.tasks.map((t) => ({ ...t, provenance: { ...t.provenance } })),
    };
  }
}

/** Round-trip a vault through serialize/parse. */
export function vaultRoundTrip(data: VaultData): VaultData {
  return parseVault(serializeVault(data));
}
