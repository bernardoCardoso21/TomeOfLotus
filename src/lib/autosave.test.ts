import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAutosaver, type SaveOutcome, type SaveState } from './autosave';

type Draft = { title: string; body: string };

function setup() {
  const saves: {
    patch: Partial<Draft>;
    finish: (outcome: SaveOutcome) => Promise<void>;
  }[] = [];
  const states: SaveState[] = [];
  const saver = createAutosaver<Draft>({
    save: (patch) =>
      new Promise((resolve) => {
        saves.push({
          patch,
          finish: async (outcome) => {
            resolve(outcome);
            await vi.advanceTimersByTimeAsync(0);
          },
        });
      }),
    onState: (state) => states.push(state),
    delayMs: 800,
    retryMs: 3000,
  });
  return { saver, saves, states };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('createAutosaver', () => {
  test('changes close together make one save with all of them', () => {
    const { saver, saves } = setup();
    saver.change({ title: 'A' });
    vi.advanceTimersByTime(500);
    saver.change({ body: 'one' });
    vi.advanceTimersByTime(500);
    saver.change({ body: 'two' });
    vi.advanceTimersByTime(799);
    expect(saves).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(saves).toMatchObject([{ patch: { title: 'A', body: 'two' } }]);
  });

  test('is saving from the first keystroke, then saved', async () => {
    const { saver, saves, states } = setup();
    saver.change({ body: 'x' });
    expect(states.at(-1)).toBe('saving');
    vi.advanceTimersByTime(800);
    await saves[0].finish('saved');
    expect(states.at(-1)).toBe('saved');
    expect(saver.unsaved()).toBeNull();
  });

  test('a change during a save waits for it, and is not shown as saved', async () => {
    const { saver, saves, states } = setup();
    saver.change({ body: 'one' });
    vi.advanceTimersByTime(800);
    saver.change({ body: 'two' });
    vi.advanceTimersByTime(5000);
    expect(saves).toHaveLength(1);

    await saves[0].finish('saved');
    await vi.advanceTimersByTimeAsync(800);
    expect(saves[1].patch).toEqual({ body: 'two' });
    expect(states).not.toContain('saved');
    await saves[1].finish('saved');
    expect(states.at(-1)).toBe('saved');
  });

  test('a failed save is kept and retried with newer changes on top', async () => {
    const { saver, saves, states } = setup();
    saver.change({ title: 'A', body: 'one' });
    vi.advanceTimersByTime(800);
    saver.change({ body: 'two' });
    await saves[0].finish('failed');
    expect(states.at(-1)).toBe('failed');
    expect(saver.unsaved()).toEqual({ title: 'A', body: 'two' });

    await vi.advanceTimersByTimeAsync(2999);
    expect(saves).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(saves[1].patch).toEqual({ title: 'A', body: 'two' });
  });

  test('a conflict stops saving and keeps the text', async () => {
    const { saver, saves, states } = setup();
    saver.change({ body: 'one' });
    vi.advanceTimersByTime(800);
    await saves[0].finish('conflict');
    saver.change({ body: 'two' });
    saver.flush();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(states.at(-1)).toBe('conflict');
    expect(saves).toHaveLength(1);
    expect(saver.unsaved()).toEqual({ body: 'two' });
  });

  test('flush saves at once and only once', async () => {
    const { saver, saves } = setup();
    saver.flush();
    expect(saves).toHaveLength(0);

    saver.change({ body: 'one' });
    saver.flush();
    expect(saves).toMatchObject([{ patch: { body: 'one' } }]);
    await saves[0].finish('saved');
    await vi.advanceTimersByTimeAsync(5000);
    expect(saves).toHaveLength(1);
  });

  test('a flush during a save goes out as soon as it ends', async () => {
    const { saver, saves } = setup();
    saver.change({ body: 'one' });
    saver.flush();
    saver.change({ body: 'two' });
    saver.flush();
    expect(saves).toHaveLength(1);
    await saves[0].finish('saved');
    expect(saves[1].patch).toEqual({ body: 'two' });
  });

  test('knows when a flush cannot rescue the text', async () => {
    const { saver, saves } = setup();
    expect(saver.canFlushNow()).toBe(true);
    saver.change({ body: 'one' });
    expect(saver.canFlushNow()).toBe(true);
    saver.flush();
    expect(saver.canFlushNow()).toBe(true);
    saver.change({ body: 'two' });
    expect(saver.canFlushNow()).toBe(false);
    await saves[0].finish('failed');
    expect(saver.canFlushNow()).toBe(false);
  });

  test('typing after a failure does not hide it or make leaving safe', async () => {
    const { saver, saves, states } = setup();
    saver.change({ body: 'one' });
    vi.advanceTimersByTime(800);
    await saves[0].finish('failed');
    saver.change({ body: 'two' });
    expect(states.at(-1)).toBe('failed');
    expect(saver.canFlushNow()).toBe(false);

    vi.advanceTimersByTime(800);
    expect(saves).toHaveLength(2);
    expect(saver.canFlushNow()).toBe(false);
    await saves[1].finish('saved');
    expect(states.at(-1)).toBe('saved');
    expect(saver.canFlushNow()).toBe(true);
  });

  test('keeps retrying while signed out', async () => {
    const { saver, saves, states } = setup();
    saver.change({ body: 'one' });
    vi.advanceTimersByTime(800);
    await saves[0].finish('signed-out');
    expect(states.at(-1)).toBe('signed-out');
    await vi.advanceTimersByTimeAsync(3000);
    expect(saves).toHaveLength(2);
  });

  test('refused text is only sent again once it changes', async () => {
    const { saver, saves, states } = setup();
    saver.change({ body: 'huge' });
    vi.advanceTimersByTime(800);
    await saves[0].finish('refused');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(states.at(-1)).toBe('refused');
    expect(saves).toHaveLength(1);
    saver.change({ body: 'small' });
    await vi.advanceTimersByTimeAsync(800);
    expect(saves[1].patch).toEqual({ body: 'small' });
  });

  test('a section deleted elsewhere stops saving and keeps the text', async () => {
    const { saver, saves, states } = setup();
    saver.change({ body: 'one' });
    vi.advanceTimersByTime(800);
    await saves[0].finish('deleted');
    saver.change({ body: 'two' });
    saver.flush();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(states.at(-1)).toBe('deleted');
    expect(saves).toHaveLength(1);
    expect(saver.unsaved()).toEqual({ body: 'two' });
  });

  test('after stop, a waiting change is never saved', async () => {
    const { saver, saves } = setup();
    saver.change({ body: 'one' });
    saver.stop();
    saver.change({ body: 'two' });
    saver.flush();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(saves).toHaveLength(0);
    expect(saver.unsaved()).toBeNull();
  });

  test('after stop, a save in flight that fails is not retried', async () => {
    const { saver, saves, states } = setup();
    saver.change({ body: 'one' });
    vi.advanceTimersByTime(800);
    saver.stop();
    await saves[0].finish('failed');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(saves).toHaveLength(1);
    expect(states).not.toContain('failed');
    expect(saver.unsaved()).toBeNull();
  });
});
