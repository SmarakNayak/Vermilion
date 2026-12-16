// Spreads screenshot decoding and diffing across worker threads, so renders aren't limited
// by the main thread. A render's frames all go to the same worker, which keeps its state.
import type { DiffRequest, DiffResponse } from './screenshotDiffWorker';

const WORKER_COUNT = Number(process.env.SCREENSHOT_DIFF_WORKERS ?? 16);

type Pending = { resolve: (diff: { original: number; recent: number } | null) => void; reject: (err: Error) => void };

const workers: Worker[] = [];
const sessionsPerWorker = new Map<Worker, number>();
const sessionWorker = new Map<string, Worker>();
const pending = new Map<number, Pending>();
let nextId = 0;

function startWorkers() {
  for (let i = 0; i < WORKER_COUNT; i++) {
    const worker = new Worker(new URL('./screenshotDiffWorker.ts', import.meta.url).href);
    worker.onmessage = (event: MessageEvent<DiffResponse>) => {
      const response = event.data;
      const waiting = pending.get(response.id);
      if (waiting === undefined) return;
      pending.delete(response.id);
      if ('error' in response) waiting.reject(new Error(`Screenshot diff failed: ${response.error}`));
      else waiting.resolve(response.diff);
    };
    workers.push(worker);
    sessionsPerWorker.set(worker, 0);
  }
}

function workerFor(session: string): Worker {
  const assigned = sessionWorker.get(session);
  if (assigned !== undefined) return assigned;
  if (workers.length === 0) startWorkers();
  let least = workers[0]!;
  for (const worker of workers) {
    if (sessionsPerWorker.get(worker)! < sessionsPerWorker.get(least)!) least = worker;
  }
  sessionWorker.set(session, least);
  sessionsPerWorker.set(least, sessionsPerWorker.get(least)! + 1);
  return least;
}

/** Add a screenshot to a render's session. Returns its diff against the session's first and
 * previous frames, or null for the first frame. */
export function addFrame(session: string, png: Uint8Array, threshold: number): Promise<{ original: number; recent: number } | null> {
  const worker = workerFor(session);
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ type: 'frame', id, session, png, threshold } satisfies DiffRequest);
  });
}

/** Free a render's session once it is finished. */
export function endSession(session: string) {
  const worker = sessionWorker.get(session);
  if (worker === undefined) return;
  sessionWorker.delete(session);
  sessionsPerWorker.set(worker, sessionsPerWorker.get(worker)! - 1);
  worker.postMessage({ type: 'end', session } satisfies DiffRequest);
}
