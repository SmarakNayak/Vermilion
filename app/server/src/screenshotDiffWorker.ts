// Decodes screenshots and diffs them off the main thread. Each render is a session: the
// worker keeps its first and previous frames decoded, so every new frame is decoded once.
import { Jimp, diff } from 'jimp';

declare const self: Worker;

type Frame = Awaited<ReturnType<typeof Jimp.read>>;
type Session = { first: Frame; previous: Frame };

export type DiffRequest =
  | { type: 'frame'; id: number; session: string; png: Uint8Array; threshold: number }
  | { type: 'end'; session: string };

export type DiffResponse =
  | { id: number; diff: { original: number; recent: number } | null }
  | { id: number; error: string };

const sessions = new Map<string, Session>();

self.onmessage = async (event: MessageEvent<DiffRequest>) => {
  const request = event.data;
  if (request.type === 'end') {
    sessions.delete(request.session);
    return;
  }
  try {
    const frame = await Jimp.read(Buffer.from(request.png));
    const session = sessions.get(request.session);
    if (session === undefined) {
      sessions.set(request.session, { first: frame, previous: frame });
      self.postMessage({ id: request.id, diff: null } satisfies DiffResponse);
      return;
    }
    const original = diff(frame, session.first, request.threshold).percent;
    const recent = diff(frame, session.previous, request.threshold).percent;
    session.previous = frame;
    self.postMessage({ id: request.id, diff: { original, recent } } satisfies DiffResponse);
  } catch (err) {
    self.postMessage({ id: request.id, error: String(err) } satisfies DiffResponse);
  }
};
