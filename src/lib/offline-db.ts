import Dexie, { type Table } from "dexie";

export interface OfflineSyncItem {
  clientUuid: string;
  kind: "QC" | "CFA";
  payload: unknown;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

class TbsQmsOfflineDb extends Dexie {
  queue!: Table<OfflineSyncItem, string>;

  constructor() {
    super("tbs_qms_offline_v1");
    this.version(1).stores({
      queue: "clientUuid, kind, createdAt",
    });
  }
}

let dbInstance: TbsQmsOfflineDb | null = null;

export function getOfflineDb(): TbsQmsOfflineDb | null {
  if (typeof window === "undefined") return null;
  if (!dbInstance) {
    dbInstance = new TbsQmsOfflineDb();
  }
  return dbInstance;
}

export async function enqueueOfflineInspection(kind: "QC" | "CFA", clientUuid: string, payload: unknown) {
  const db = getOfflineDb();
  if (!db) return;
  await db.queue.put({
    clientUuid,
    kind,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  });
}

export async function listOfflineQueue(): Promise<OfflineSyncItem[]> {
  const db = getOfflineDb();
  if (!db) return [];
  return db.queue.orderBy("createdAt").toArray();
}

export async function removeOfflineItem(clientUuid: string) {
  const db = getOfflineDb();
  if (!db) return;
  await db.queue.delete(clientUuid);
}
