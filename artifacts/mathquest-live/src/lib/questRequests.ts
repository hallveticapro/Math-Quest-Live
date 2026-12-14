export class QuestRequests {
  private controller = new AbortController();

  get cancelled() {
    return this.controller.signal.aborted;
  }

  cancel() {
    this.controller.abort();
  }

  async run<T>(request: (signal: AbortSignal) => Promise<T>, timeoutMs = 250_000): Promise<T> {
    const controller = new AbortController();
    const cancel = () => controller.abort(this.controller.signal.reason);
    this.controller.signal.throwIfAborted();
    this.controller.signal.addEventListener("abort", cancel, { once: true });
    const timer = window.setTimeout(() => controller.abort(new DOMException("Quest request timed out", "TimeoutError")), timeoutMs);
    try {
      return await request(controller.signal);
    } finally {
      window.clearTimeout(timer);
      this.controller.signal.removeEventListener("abort", cancel);
    }
  }
}
