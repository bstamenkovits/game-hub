import type { GenerationMessage } from './startGeneration';
import { generatePuzzle } from './logic/generate';

/** Web worker. Gets one request, answers with the region map. An exception fires `error` on the worker. */
self.addEventListener('message', (event: MessageEvent<GenerationMessage>) => {
  const { request, seed } = event.data;
  self.postMessage(generatePuzzle(request, seed).regions);
});
