export type MaybePromise<T> = T | Promise<T>;
export type ContextField<TContext> = undefined extends TContext ? { readonly context?: TContext } : { readonly context: TContext };
export type OptionsArgs<TContext, TOptions> = undefined extends TContext ? [options?: TOptions] : [options: TOptions];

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

export function parseInterceptorArgs<TContext, TSnapshot, TOptions extends PrioritizedInterceptor>(
  extractOrOptions: ((context: TContext) => TSnapshot | undefined) | TOptions | undefined,
  maybeOptions: TOptions | undefined,
  defaultExtract: (context: TContext) => TSnapshot | undefined,
): {
  readonly extract: (context: TContext) => TSnapshot | undefined;
  readonly priorityField: PrioritizedInterceptor;
} {
  const isFn = typeof extractOrOptions === "function";
  const extract = isFn ? extractOrOptions : defaultExtract;
  const options = isFn ? maybeOptions : extractOrOptions;
  if (options?.priority !== undefined) {
    assertValidPriority(options.priority);
    return { extract, priorityField: { priority: options.priority } };
  }
  return { extract, priorityField: {} };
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

export async function runTransform<TEvent, TInterceptor>(
  initial: TEvent,
  interceptors: readonly TInterceptor[],
  hook: (interceptor: TInterceptor, event: TEvent) => TEvent | void | Promise<TEvent | void>,
  isEvent: (value: unknown) => value is TEvent,
): Promise<TEvent> {
  let current = initial;
  for (const interceptor of interceptors) {
    const next = await hook(interceptor, current);
    if (isEvent(next)) current = next;
  }
  return current;
}

export async function runObservers<TEvent, TInterceptor>(
  event: TEvent,
  interceptors: readonly TInterceptor[],
  hook: (interceptor: TInterceptor, event: TEvent) => void | Promise<void>,
): Promise<void> {
  for (const interceptor of interceptors) {
    await hook(interceptor, event);
  }
}
