import { describe, expect, it } from "vitest";
import { D20TestResolver, d20Test } from "../d20-test/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import { Condition, type ConditionD20Snapshot, conditionD20Interceptor, conditions } from "./index.js";

async function resolveAttack(rolls: readonly number[], snapshot: Omit<ConditionD20Snapshot, "test">) {
  const resolver = new D20TestResolver<ConditionD20Snapshot>(sequenceRng(rolls));
  resolver.register(conditionD20Interceptor());
  return resolver.resolve(d20Test<ConditionD20Snapshot>({ test: { kind: "attack-roll" }, ...snapshot }));
}

describe("conditionD20Interceptor (attack rolls)", () => {
  it.each([Condition.POISONED, Condition.PRONE, Condition.RESTRAINED])(
    "applies Disadvantage to attack rolls when attacker is %s",
    async (cond) => {
      const result = await resolveAttack([17, 4], { actor: { conditions: conditions().withCondition(cond) } });
      expect(result.rawD20).toBe(4);
    },
  );

  it("applies Disadvantage to attack rolls when Frightened and fear origin is visible", async () => {
    const frightened = conditions().withCondition(Condition.FRIGHTENED, { originId: "dragon-1" });
    expect((await resolveAttack([17, 4], { actor: { conditions: frightened }, visibleOriginIds: ["dragon-1"] })).rawD20).toBe(4);
    expect((await resolveAttack([17, 4], { actor: { conditions: frightened }, visibleOriginIds: ["goblin-1"] })).rawD20).toBe(17);
  });

  it("applies Disadvantage to attack rolls when attacker is Blinded", async () => {
    expect((await resolveAttack([17, 4], { actor: { conditions: conditions().withCondition(Condition.BLINDED) } })).rawD20).toBe(4);
  });

  it("suppresses Blinded attacker Disadvantage when actorCanSeeTarget is true", async () => {
    expect((await resolveAttack([17, 4], { actor: { conditions: conditions().withCondition(Condition.BLINDED) }, actorCanSeeTarget: true })).rawD20).toBe(17);
  });

  it("grants Advantage against a Blinded target", async () => {
    expect((await resolveAttack([4, 17], { target: { conditions: conditions().withCondition(Condition.BLINDED) } })).rawD20).toBe(17);
  });

  it("suppresses Blinded target Advantage when targetCanSeeActor is true", async () => {
    expect((await resolveAttack([4, 17], { target: { conditions: conditions().withCondition(Condition.BLINDED) }, targetCanSeeActor: true })).rawD20).toBe(4);
  });

  it("grants Advantage to an Invisible attacker", async () => {
    expect((await resolveAttack([4, 17], { actor: { conditions: conditions().withCondition(Condition.INVISIBLE) } })).rawD20).toBe(17);
  });

  it("suppresses Invisible attacker Advantage when targetCanSeeActor is true", async () => {
    expect((await resolveAttack([4, 17], { actor: { conditions: conditions().withCondition(Condition.INVISIBLE) }, targetCanSeeActor: true })).rawD20).toBe(4);
  });

  it("applies Disadvantage against an Invisible target", async () => {
    expect((await resolveAttack([17, 4], { target: { conditions: conditions().withCondition(Condition.INVISIBLE) } })).rawD20).toBe(4);
  });

  it("suppresses Invisible target Disadvantage when actorCanSeeTarget is true", async () => {
    expect((await resolveAttack([17, 4], { target: { conditions: conditions().withCondition(Condition.INVISIBLE) }, actorCanSeeTarget: true })).rawD20).toBe(17);
  });

  it("does not apply Grappled Disadvantage when attacking the sole grappler", async () => {
    const grappled = conditions().withCondition(Condition.GRAPPLED, { originId: "ogre-1" });
    expect((await resolveAttack([17, 4], { actor: { conditions: grappled }, target: { id: "ogre-1", conditions: conditions() } })).rawD20).toBe(17);
  });

  it("applies Grappled Disadvantage when attacking a creature other than a grappler", async () => {
    const grappled = conditions().withCondition(Condition.GRAPPLED, { originId: "ogre-1" });
    expect((await resolveAttack([17, 4], { actor: { conditions: grappled }, target: { id: "goblin-1", conditions: conditions() } })).rawD20).toBe(4);
  });

  it("applies Grappled Disadvantage when grappled by two creatures and attacking only one", async () => {
    const grappled = conditions()
      .withCondition(Condition.GRAPPLED, { originId: "ogre-1" })
      .withCondition(Condition.GRAPPLED, { originId: "ogre-2" });
    expect((await resolveAttack([17, 4], { actor: { conditions: grappled }, target: { id: "ogre-1", conditions: conditions() } })).rawD20).toBe(4);
  });

  it.each([Condition.PARALYZED, Condition.PETRIFIED, Condition.RESTRAINED, Condition.STUNNED, Condition.UNCONSCIOUS])(
    "grants Advantage against a %s target",
    async (cond) => {
      const result = await resolveAttack([4, 17], { target: { conditions: conditions().withCondition(cond) }, within5Ft: true });
      expect(result.rawD20).toBe(17);
    },
  );

  it("grants Advantage against a Prone target within 5 ft", async () => {
    expect((await resolveAttack([4, 17], { target: { conditions: conditions().withCondition(Condition.PRONE) }, within5Ft: true })).rawD20).toBe(17);
  });

  it("applies Disadvantage against a Prone target beyond 5 ft", async () => {
    expect((await resolveAttack([17, 4], { target: { conditions: conditions().withCondition(Condition.PRONE) }, within5Ft: false })).rawD20).toBe(4);
  });

  it("leaves attacks against a Prone target unmodified when within5Ft is omitted", async () => {
    expect((await resolveAttack([17, 4], { target: { conditions: conditions().withCondition(Condition.PRONE) } })).rawD20).toBe(17);
  });

  it("cancels Unconscious Advantage and Prone Disadvantage on ranged attacks beyond 5 ft", async () => {
    let seenAdv = 0;
    let seenDisadv = 0;
    const resolver = new D20TestResolver<ConditionD20Snapshot>(sequenceRng([12, 3]));
    resolver.register(conditionD20Interceptor({ priority: 10 }));
    resolver.register({
      beforeRoll: (e) => {
        seenAdv = e.test.advantageSources.length;
        seenDisadv = e.test.disadvantageSources.length;
      },
    });
    const result = await resolver.resolve(
      d20Test<ConditionD20Snapshot>({
        test: { kind: "attack-roll" },
        target: { conditions: conditions().withCondition(Condition.UNCONSCIOUS) },
        within5Ft: false,
      }),
    );
    expect(seenAdv).toBe(1);
    expect(seenDisadv).toBe(1);
    expect(result.slots).toHaveLength(1);
    expect(result.rawD20).toBe(12);
  });
});
