export class QuestRequests {
  private controller = new AbortController();
  private ended = false;

  get cancelled() {
    return this.ended;
  }

  get usingBook() {
    return this.controller.signal.aborted && !this.ended;
  }

  useBook() {
    this.controller.abort();
  }

  cancel() {
    this.ended = true;
    this.controller.abort();
  }

  async run<T>(request: (signal: AbortSignal) => Promise<T>, timeoutMs = 250_000): Promise<T> {
    const controller = new AbortController();
    const cancel = () => controller.abort(this.controller.signal.reason);
    this.controller.signal.throwIfAborted();
    this.controller.signal.addEventListener("abort", cancel, { once: true });
    const timer = window.setTimeout(() => controller.abort(new DOMException("Quest request timed out", "TimeoutError")), timeoutMs);
    const aborted = new Promise<never>((_, reject) => {
      controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true });
    });
    try {
      return await Promise.race([request(controller.signal), aborted]);
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 429) this.useBook();
      throw error;
    } finally {
      window.clearTimeout(timer);
      this.controller.signal.removeEventListener("abort", cancel);
    }
  }

  async reveal<T>(
    prepared: () => Promise<T | null>,
    direct: (signal: AbortSignal) => Promise<T>,
    builtIn: () => T,
  ): Promise<T | null> {
    if (this.cancelled) return null;
    if (!this.usingBook) {
      const result = await prepared().catch(() => null);
      if (this.cancelled) return null;
      if (!this.usingBook && result) return result;
    }
    if (!this.usingBook) {
      try {
        return await this.run(direct);
      } catch {
        if (this.cancelled) return null;
        this.useBook();
      }
    }
    return builtIn();
  }
}
