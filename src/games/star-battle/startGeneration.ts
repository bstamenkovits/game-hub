import type { RegionMap } from './logic/board';
import type { PuzzleRequest } from './logic/levels';

export interface GenerationMessage {
  readonly request: PuzzleRequest;
  readonly seed: number;
}

export interface GenerationCallbacks {
  readonly onReady: (regions: RegionMap) => void;
  readonly onError: () => void;
}

/** Starts a generation. Returns a function that cancels it. */
export type StartGeneration = (
  message: GenerationMessage,
  callbacks: GenerationCallbacks,
) => () => void;

/** Generates a puzzle in a web worker, so the page stays responsive. */
export const startGeneration: StartGeneration = (
  message,
  { onReady, onError },
) => {
  const worker = new Worker(new URL('./generator.worker.ts', import.meta.url), {
    type: 'module',
  });
  worker.addEventListener('message', (event: MessageEvent<RegionMap>) => {
    onReady(event.data);
    worker.terminate();
  });
  worker.addEventListener('error', () => {
    onError();
    worker.terminate();
  });
  worker.postMessage(message);
  return () => {
    worker.terminate();
  };
};
