export interface RequestState<T> {
  /** What was asked for, e.g. a pull and a raider. Null until something is. */
  key: string | null;
  data: T | null;
  error: unknown;
  loading: boolean;
}

export type Outcome<T> = { data: T } | { error: unknown };

const IDLE: RequestState<never> = { key: null, data: null, error: null, loading: false };

/**
 * Holds the result of the most recent request and ignores every older one, so
 * a slow response for one raider can't replace the raider picked after them.
 * Asking for the same key again is a refresh: the data on screen stays put.
 */
export class LatestRequest<T> {
  private state: RequestState<T> = IDLE;
  private controller: AbortController | null = null;
  private listeners = new Set<() => void>();

  get = (): RequestState<T> => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  async load(
    key: string,
    fetcher: (signal: AbortSignal) => Promise<T>,
    onSettled?: (outcome: Outcome<T>) => void,
  ): Promise<void> {
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.set({ key, data: this.state.key === key ? this.state.data : null, error: null, loading: true });

    let outcome: Outcome<T>;
    try {
      outcome = { data: await fetcher(controller.signal) };
    } catch (error) {
      outcome = { error };
    }
    if (this.controller !== controller) return;

    this.controller = null;
    this.set({ ...this.state, ...outcome, loading: false });
    onSettled?.(outcome);
  }

  /** Stops a request in flight. A finished result stays. */
  cancel = (): void => {
    if (!this.controller) return;
    this.controller.abort();
    this.controller = null;
    this.set(this.state.data === null ? IDLE : { ...this.state, loading: false });
  };

  private set(state: RequestState<T>) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}
