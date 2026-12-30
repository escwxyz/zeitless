/**
 * Runs `work` one at a time. Calls made while it runs share one more run after it, so the last run
 * always begins after the last call. Resolves once that has finished.
 */
export function coalesce(work: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null;
  let isStale = false;

  async function run() {
    try {
      isStale = false;
      await work();
    } finally {
      running = null;
    }
  }

  return async function request(): Promise<void> {
    isStale = true;

    // Starts a moment later, as `run` clears `running` when it finishes
    running ??= Promise.resolve().then(run);

    await running;

    if (isStale) {
      await request();
    }
  };
}
