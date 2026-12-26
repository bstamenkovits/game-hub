import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startGeneration, type GenerationMessage } from './startGeneration';

const MESSAGE: GenerationMessage = {
  request: { size: 6, starCount: 1, level: 'easy' },
  seed: 1,
};

/** jsdom has no Worker. This one records the calls and lets the test send events. */
function stubWorker() {
  const target = new EventTarget();
  const worker = Object.assign(target, {
    postMessage: vi.fn(),
    terminate: vi.fn(),
  });
  vi.stubGlobal(
    'Worker',
    vi.fn(function createWorker() {
      return worker;
    }),
  );
  return worker;
}

describe('startGeneration', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the request and returns the regions', () => {
    const worker = stubWorker();
    const callbacks = { onReady: vi.fn(), onError: vi.fn() };
    startGeneration(MESSAGE, callbacks);
    worker.dispatchEvent(new MessageEvent('message', { data: [0, 1] }));

    expect(worker.postMessage).toHaveBeenCalledWith(MESSAGE);
    expect(callbacks.onReady).toHaveBeenCalledWith([0, 1]);
    expect(callbacks.onError).not.toHaveBeenCalled();
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('reports a worker error', () => {
    const worker = stubWorker();
    const callbacks = { onReady: vi.fn(), onError: vi.fn() };
    startGeneration(MESSAGE, callbacks);
    worker.dispatchEvent(new Event('error'));

    expect(callbacks.onError).toHaveBeenCalledTimes(1);
    expect(callbacks.onReady).not.toHaveBeenCalled();
  });

  it('stops the worker on cancel', () => {
    const worker = stubWorker();
    const cancel = startGeneration(MESSAGE, {
      onReady: vi.fn(),
      onError: vi.fn(),
    });
    expect(worker.terminate).not.toHaveBeenCalled();
    cancel();

    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });
});
