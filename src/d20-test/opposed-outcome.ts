import type { D20Test } from "./d20-test.js";
import type { D20TestResult } from "./d20-test-result.js";
import {
  D20TestOutcome,
  createOutcomeOverride,
  type OutcomeOverride,
} from "./outcome.js";

export interface OpposedOriginFlags {
  readonly isInitiatorPreRolled: boolean;
  readonly isOpponentPreRolled: boolean;
}

export abstract class OpposedTestOutcome<TContext = undefined> extends D20TestOutcome {
  readonly kind = "opposed" as const;
  readonly isInitiatorPreRolled: boolean;
  readonly isOpponentPreRolled: boolean;

  protected constructor(
    isInitiatorPreRolled: boolean,
    isOpponentPreRolled: boolean,
    override: OutcomeOverride | undefined,
  ) {
    super(override);
    this.isInitiatorPreRolled = isInitiatorPreRolled;
    this.isOpponentPreRolled = isOpponentPreRolled;
  }

  abstract override withOverride(succeeded: boolean, source?: string): OpposedTestOutcome<TContext>;
}

function flagsOf<TContext>(outcome: OpposedTestOutcome<TContext>): OpposedOriginFlags {
  return {
    isInitiatorPreRolled: outcome.isInitiatorPreRolled,
    isOpponentPreRolled: outcome.isOpponentPreRolled,
  };
}

export let createRolledOpposedOutcome!: <TContext>(
  initiator: D20TestResult<TContext>,
  opponent: D20TestResult<TContext>,
  flags: OpposedOriginFlags,
  override?: OutcomeOverride,
) => RolledOpposedOutcome<TContext>;

export class RolledOpposedOutcome<TContext = undefined> extends OpposedTestOutcome<TContext> {
  readonly rolled = true as const;
  readonly initiator: D20TestResult<TContext>;
  readonly opponent: D20TestResult<TContext>;

  private constructor(
    initiator: D20TestResult<TContext>,
    opponent: D20TestResult<TContext>,
    flags: OpposedOriginFlags,
    override?: OutcomeOverride,
  ) {
    super(flags.isInitiatorPreRolled, flags.isOpponentPreRolled, override);
    this.initiator = initiator;
    this.opponent = opponent;
    Object.freeze(this);
  }

  static {
    createRolledOpposedOutcome = <TContext>(
      initiator: D20TestResult<TContext>,
      opponent: D20TestResult<TContext>,
      flags: OpposedOriginFlags,
      override?: OutcomeOverride,
    ) => new RolledOpposedOutcome(initiator, opponent, flags, override);
  }

  get margin(): number {
    return this.initiator.total - this.opponent.total;
  }

  get naturalSucceeded(): boolean {
    return this.margin >= 0;
  }

  withInitiator(initiator: D20TestResult<TContext>): RolledOpposedOutcome<TContext> {
    return new RolledOpposedOutcome(initiator, this.opponent, flagsOf(this), this.override);
  }

  withOpponent(opponent: D20TestResult<TContext>): RolledOpposedOutcome<TContext> {
    return new RolledOpposedOutcome(this.initiator, opponent, flagsOf(this), this.override);
  }

  override withOverride(succeeded: boolean, source?: string): RolledOpposedOutcome<TContext> {
    return new RolledOpposedOutcome(
      this.initiator,
      this.opponent,
      flagsOf(this),
      createOutcomeOverride(succeeded, source),
    );
  }
}

export let createSkippedOpposedOutcome!: <TContext>(
  initiator: D20Test<TContext> | D20TestResult<TContext>,
  opponent: D20Test<TContext> | D20TestResult<TContext>,
  forced: OutcomeOverride,
  flags: OpposedOriginFlags,
  override?: OutcomeOverride,
) => SkippedOpposedOutcome<TContext>;

export class SkippedOpposedOutcome<TContext = undefined> extends OpposedTestOutcome<TContext> {
  readonly rolled = false as const;
  readonly forced: OutcomeOverride;
  readonly initiator: D20Test<TContext> | D20TestResult<TContext>;
  readonly opponent: D20Test<TContext> | D20TestResult<TContext>;

  private constructor(
    initiator: D20Test<TContext> | D20TestResult<TContext>,
    opponent: D20Test<TContext> | D20TestResult<TContext>,
    forced: OutcomeOverride,
    flags: OpposedOriginFlags,
    override?: OutcomeOverride,
  ) {
    super(flags.isInitiatorPreRolled, flags.isOpponentPreRolled, override);
    this.initiator = initiator;
    this.opponent = opponent;
    this.forced = createOutcomeOverride(forced.succeeded, forced.source);
    Object.freeze(this);
  }

  static {
    createSkippedOpposedOutcome = <TContext>(
      initiator: D20Test<TContext> | D20TestResult<TContext>,
      opponent: D20Test<TContext> | D20TestResult<TContext>,
      forced: OutcomeOverride,
      flags: OpposedOriginFlags,
      override?: OutcomeOverride,
    ) => new SkippedOpposedOutcome(initiator, opponent, forced, flags, override);
  }

  get naturalSucceeded(): boolean {
    return this.forced.succeeded;
  }

  withResults(
    initiator: D20TestResult<TContext>,
    opponent: D20TestResult<TContext>,
  ): RolledOpposedOutcome<TContext> {
    return createRolledOpposedOutcome(initiator, opponent, flagsOf(this), this.override);
  }

  override withOverride(succeeded: boolean, source?: string): SkippedOpposedOutcome<TContext> {
    return new SkippedOpposedOutcome(
      this.initiator,
      this.opponent,
      this.forced,
      flagsOf(this),
      createOutcomeOverride(succeeded, source),
    );
  }
}

export type OpposedOutcome<TContext = undefined> =
  | RolledOpposedOutcome<TContext>
  | SkippedOpposedOutcome<TContext>;
