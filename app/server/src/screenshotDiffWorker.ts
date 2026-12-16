// Decodes screenshots and diffs them off the main thread, natively: sharp decodes and shrinks each
// frame, pixelmatch counts differing pixels. Each render is a session holding its first and
// previous frames, so every new frame is decoded once.
import sharp from 'sharp';
import pixelmatch from 'pixelmatch';

declare const self: Worker;

// Parallelism comes from the worker pool, so each worker's sharp uses one thread
sharp.concurrency(1);

// Stability only needs to be broadly right, so frames are compared at low resolution
const DIFF_SIDE = 160;

type Frame = { width: number; height: number; small: { data: Buffer; width: number; height: number } };
type Session = { first: Frame; previous: Frame };

export type DiffRequest =
  | { type: 'frame'; id: number; session: string; png: Uint8Array; threshold: number }
  | { type: 'end'; session: string };

export type DiffResponse =
  | { id: number; diff: { original: number; recent: number } | null }
  | { id: number; error: string };

const sessions = new Map<string, Session>();

async function decode(png: Uint8Array): Promise<Frame> {
  const image = sharp(png);
  const { width, height } = await image.metadata();
  const { data, info } = await image
    .resize(DIFF_SIDE, DIFF_SIDE, { fit: 'inside', kernel: 'nearest' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: width ?? 0, height: height ?? 0, small: { data, width: info.width, height: info.height } };
}

// Frames of different sizes count as fully different: against the blank first frame the page has
// changed, and against the previous frame its layout is still moving
function diff(a: Frame, b: Frame, threshold: number): number {
  if (a.width !== b.width || a.height !== b.height) return 1;
  const { width, height } = a.small;
  return pixelmatch(a.small.data, b.small.data, null, width, height, { threshold }) / (width * height);
}

self.onmessage = async (event: MessageEvent<DiffRequest>) => {
  const request = event.data;
  if (request.type === 'end') {
    sessions.delete(request.session);
    return;
  }
  try {
    const frame = await decode(request.png);
    const session = sessions.get(request.session);
    if (session === undefined) {
      sessions.set(request.session, { first: frame, previous: frame });
      self.postMessage({ id: request.id, diff: null } satisfies DiffResponse);
      return;
    }
    const original = diff(frame, session.first, request.threshold);
    const recent = diff(frame, session.previous, request.threshold);
    session.previous = frame;
    self.postMessage({ id: request.id, diff: { original, recent } } satisfies DiffResponse);
  } catch (err) {
    self.postMessage({ id: request.id, error: String(err) } satisfies DiffResponse);
  }
};
