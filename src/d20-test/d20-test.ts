interface D20TestInit<TContext> {
  readonly context: TContext;
}

export class D20Test<TContext = undefined> {
  readonly context: TContext;

  constructor(init: D20TestInit<TContext>) {
    this.context = init.context;
    Object.freeze(this);
  }

  withContext<U>(context: U): D20Test<U> {
    return new D20Test<U>({ context });
  }
}

export function d20Test(): D20Test<undefined>;
export function d20Test<TContext>(context: TContext): D20Test<TContext>;
export function d20Test<TContext = undefined>(context?: TContext): D20Test<TContext> {
  return new D20Test<TContext>({ context: context as TContext });
}
