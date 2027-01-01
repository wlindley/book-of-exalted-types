import { describe, expect, it } from "vitest";
import {
  InterceptorRegistry,
  parseInterceptorArgs,
  runObservers,
  runTransform,
  type PrioritizedInterceptor,
} from "./interceptors.js";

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

describe("runTransform and runObservers", () => {
  it("chains matching async transforms and ignores void returns", async () => {
    const result = await runTransform(
      1,
      [(n: number) => Promise.resolve(n + 2), () => undefined, (n: number) => n * 3],
      (fn, val) => fn(val),
      (val): val is number => typeof val === "number",
    );
    expect(result).toBe(9);
  });

  it("ignores non-undefined return values rejected by isEvent", async () => {
    const result = await runTransform(
      5,
      [() => -1, (n: number) => n + 1],
      (fn, val) => fn(val),
      (val): val is number => typeof val === "number" && val > 0,
    );
    expect(result).toBe(6);
  });

  it("invokes async observers sequentially in order", async () => {
    const seen: string[] = [];
    await runObservers(
      "evt",
      [async (e: string) => { seen.push(`1:${e}`); }, (e: string) => { seen.push(`2:${e}`); }],
      (fn, event) => fn(event),
    );
    expect(seen).toEqual(["1:evt", "2:evt"]);
  });
});

describe("parseInterceptorArgs", () => {
  it("uses the default extractor when options are omitted", () => {
    const defaultExtract = (ctx: string) => ctx;
    const parsed = parseInterceptorArgs(undefined, undefined, defaultExtract);
    expect(parsed.extract).toBe(defaultExtract);
  });

  it("omits priority when options omit priority", () => {
    const parsed = parseInterceptorArgs({}, undefined, (ctx: string) => ctx);
    expect(parsed.priorityField).toEqual({});
  });

  it("reads priority from options-only first argument", () => {
    const parsed = parseInterceptorArgs({ priority: 5 }, undefined, (ctx: string) => ctx);
    expect(parsed.priorityField).toEqual({ priority: 5 });
  });

  it("uses a custom extractor when the first argument is a function", () => {
    const custom = (ctx: { readonly v: number }) => ctx.v;
    const parsed = parseInterceptorArgs(custom, undefined, () => undefined);
    expect(parsed.extract).toBe(custom);
  });

  it("reads priority from the second argument alongside a custom extractor", () => {
    const parsed = parseInterceptorArgs((ctx: number) => ctx, { priority: -2 }, () => undefined);
    expect(parsed.priorityField).toEqual({ priority: -2 });
  });

  it("rejects non-finite priority eagerly", () => {
    expect(() =>
      parseInterceptorArgs({ priority: Number.NaN }, undefined, (ctx: string) => ctx),
    ).toThrow(RangeError);
  });
});
