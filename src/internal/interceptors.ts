export interface PrioritizedInterceptor {
  readonly priority?: number;
}

interface RegisteredEntry<TInterceptor> {
  readonly interceptor: TInterceptor;
  readonly priority: number;
  readonly order: number;
}

function assertValidPriority(priority: number): void {
  if (!Number.isFinite(priority)) {
    throw new RangeError(`priority must be a finite number, received ${priority}`);
  }
}

function createEntry<TInterceptor extends PrioritizedInterceptor>(
  interceptor: TInterceptor,
  order: number,
): RegisteredEntry<TInterceptor> {
  const priority = interceptor.priority ?? 0;
  assertValidPriority(priority);
  return { interceptor, priority, order };
}

function compareEntries<TInterceptor>(
  left: RegisteredEntry<TInterceptor>,
  right: RegisteredEntry<TInterceptor>,
): number {
  if (right.priority !== left.priority) {
    return right.priority - left.priority;
  }
  return left.order - right.order;
}

export class InterceptorRegistry<TInterceptor extends PrioritizedInterceptor> {
  readonly #entries: RegisteredEntry<TInterceptor>[] = [];
  #nextOrder = 0;

  register(interceptor: TInterceptor): () => void {
    const entry = createEntry(interceptor, this.#nextOrder++);
    this.#entries.push(entry);
    return () => {
      const idx = this.#entries.indexOf(entry);
      if (idx !== -1) this.#entries.splice(idx, 1);
    };
  }

  snapshot(perCall?: readonly TInterceptor[]): readonly TInterceptor[] {
    const combined: RegisteredEntry<TInterceptor>[] = [...this.#entries];
    if (perCall !== undefined) {
      let order = this.#nextOrder;
      for (const interceptor of perCall) {
        combined.push(createEntry(interceptor, order++));
      }
    }
    combined.sort(compareEntries);
    return combined.map((entry) => entry.interceptor);
  }
}
