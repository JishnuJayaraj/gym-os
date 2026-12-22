let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("gym-os", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("kv");
      request.result.createObjectStore("sessions", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

async function run<T>(store: string, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = action(tx.objectStore(store));
    tx.oncomplete = () => resolve(request?.result as T);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const idb = {
  get: <T>(key: string) => run<T>("kv", "readonly", (s) => s.get(key) as IDBRequest<T>),
  set: (key: string, value: unknown) => run("kv", "readwrite", (s) => void s.put(value, key)),
  sessions: <T>() => run<T[]>("sessions", "readonly", (s) => s.getAll() as IDBRequest<T[]>),
  putSession: (value: unknown) => run("sessions", "readwrite", (s) => void s.put(value)),
  deleteSession: (id: string) => run("sessions", "readwrite", (s) => void s.delete(id)),
  clear: async () => {
    await run("kv", "readwrite", (s) => void s.clear());
    await run("sessions", "readwrite", (s) => void s.clear());
  },
};
