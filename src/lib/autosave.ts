export type SaveOutcome =
  'saved' | 'failed' | 'signed-out' | 'refused' | 'conflict';
export type SaveState = 'idle' | 'saving' | SaveOutcome;

type AutosaverOptions<T> = {
  save: (patch: Partial<T>) => Promise<SaveOutcome>;
  onState: (state: SaveState) => void;
  unsent?: Partial<T>;
  delayMs?: number;
  retryMs?: number;
};

export function createAutosaver<T extends object>({
  save,
  onState,
  unsent,
  delayMs = 800,
  retryMs = 3000,
}: AutosaverOptions<T>) {
  let waiting: Partial<T> | null = unsent ?? null;
  let inFlight: Partial<T> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let flushNext = false;
  // Stays set until a save succeeds, so typing or retrying does not hide it.
  let problem: Exclude<SaveOutcome, 'saved'> | null = null;

  function schedule(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(send, ms);
  }

  async function send() {
    clearTimeout(timer);
    if (!waiting || inFlight || problem === 'conflict') return;
    inFlight = waiting;
    waiting = null;
    flushNext = false;
    onState(problem ?? 'saving');

    const outcome = await save(inFlight);
    const newer = waiting as Partial<T> | null;
    if (outcome === 'saved') {
      problem = null;
    } else {
      problem = outcome;
      waiting = { ...inFlight, ...newer };
    }
    inFlight = null;
    onState(problem ?? (waiting ? 'saving' : 'saved'));

    if (outcome === 'failed' || outcome === 'signed-out') schedule(retryMs);
    else if (newer && flushNext) void send();
    else if (newer) schedule(delayMs);
  }

  return {
    change(patch: Partial<T>) {
      waiting = { ...waiting, ...patch };
      onState(problem ?? 'saving');
      if (!inFlight && problem !== 'conflict') schedule(delayMs);
    },
    flush() {
      flushNext = true;
      void send();
    },
    unsaved(): Partial<T> | null {
      return waiting || inFlight ? { ...inFlight, ...waiting } : null;
    },
    /** False when closing the page now would lose text that a flush cannot send. */
    canFlushNow(): boolean {
      return !problem && !(inFlight && waiting);
    },
  };
}
