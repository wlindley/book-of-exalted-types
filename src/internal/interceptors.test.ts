import { describe, expect, it } from "vitest";
import { InterceptorRegistry, type PrioritizedInterceptor } from "./interceptors.js";

interface NamedInterceptor extends PrioritizedInterceptor {
  readonly name: string;
}

describe("InterceptorRegistry", () => {
  it("orders registered interceptors by descending priority with default 0", () => {
    const registry = new InterceptorRegistry<NamedInterceptor>();
    registry.register({ name: "below-default", priority: -1 });
    registry.register({ name: "low", priority: 1 });
    registry.register({ name: "high", priority: 10 });
    registry.register({ name: "default" });

    expect(registry.snapshot().map((item) => item.name)).toEqual(["high", "low", "default", "below-default"]);
  });

  it("preserves registration order when priorities tie", () => {
    const registry = new InterceptorRegistry<NamedInterceptor>();
    registry.register({ name: "first", priority: 5 });
    registry.register({ name: "second", priority: 5 });

    expect(registry.snapshot().map((item) => item.name)).toEqual(["first", "second"]);
  });

  it("merges per-call interceptors after registered ties without retaining them", () => {
    const registry = new InterceptorRegistry<NamedInterceptor>();
    registry.register({ name: "registered", priority: 5 });

    const withPerCall = registry.snapshot([
      { name: "per-call-high", priority: 10 },
      { name: "per-call-tie", priority: 5 },
    ]);
    expect(withPerCall.map((item) => item.name)).toEqual(["per-call-high", "registered", "per-call-tie"]);
    expect(registry.snapshot().map((item) => item.name)).toEqual(["registered"]);
  });

  it("removes a registered interceptor when its unsubscribe function is called idempotently", () => {
    const registry = new InterceptorRegistry<NamedInterceptor>();
    const unsubscribe = registry.register({ name: "first" });
    registry.register({ name: "second" });

    unsubscribe();
    unsubscribe();
    expect(registry.snapshot().map((item) => item.name)).toEqual(["second"]);
  });

  it("rejects non-finite priority on register", () => {
    const registry = new InterceptorRegistry<NamedInterceptor>();
    expect(() => registry.register({ name: "bad", priority: Number.POSITIVE_INFINITY })).toThrow(RangeError);
  });

  it("rejects non-finite priority on per-call snapshot interceptors", () => {
    const registry = new InterceptorRegistry<NamedInterceptor>();
    expect(() => registry.snapshot([{ name: "bad", priority: Number.NaN }])).toThrow(RangeError);
  });
});
