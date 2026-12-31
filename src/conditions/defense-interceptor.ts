import { ALL_DAMAGE, type DefenseInterceptor } from "../defenses/index.js";
import { Condition } from "./condition-type.js";
import type { Conditions } from "./conditions.js";
import type { ConditionInterceptorOptions } from "./d20-interceptor.js";

export interface ConditionDefenseContext {
  readonly conditions?: Conditions;
}

export function conditionDefenseInterceptor<TContext extends ConditionDefenseContext>(
  options?: ConditionInterceptorOptions,
): DefenseInterceptor<TContext>;
export function conditionDefenseInterceptor<TContext>(
  extract: (context: TContext) => Conditions | undefined,
  options?: ConditionInterceptorOptions,
): DefenseInterceptor<TContext>;
export function conditionDefenseInterceptor<TContext>(
  extractOrOptions?: ((context: TContext) => Conditions | undefined) | ConditionInterceptorOptions,
  maybeOptions?: ConditionInterceptorOptions,
): DefenseInterceptor<TContext> {
  const extract =
    typeof extractOrOptions === "function"
      ? extractOrOptions
      : (context: TContext) => (context as unknown as ConditionDefenseContext).conditions;
  const options = typeof extractOrOptions === "function" ? maybeOptions : extractOrOptions;
  return {
    ...(options?.priority !== undefined ? { priority: options.priority } : {}),
    beforeDefenses(event) {
      const state = extract(event.context);
      if (state?.has(Condition.PETRIFIED)) {
        return event.withDefenses(event.defenses.withResistance(ALL_DAMAGE, { source: "Petrified" }));
      }
      return undefined;
    },
  };
}
