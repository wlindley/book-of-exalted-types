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

  protected constructor(flags: OpposedOriginFlags, override: OutcomeOverride | undefined) {
    super(override);
    this.isInitiatorPreRolled = flags.isInitiatorPreRolled;
    this.isOpponentPreRolled = flags.isOpponentPreRolled;
  }

  protected get originFlags(): OpposedOriginFlags {
    return {
      isInitiatorPreRolled: this.isInitiatorPreRolled,
      isOpponentPreRolled: this.isOpponentPreRolled,
    };
  }

  abstract override withOverride(succeeded: boolean, source?: string): OpposedTestOutcome<TContext>;
}

export class RolledOpposedOutcome<TContext = undefined> extends OpposedTestOutcome<TContext> {
  readonly rolled = true as const;
  readonly initiator: D20TestResult<TContext>;
  readonly opponent: D20TestResult<TContext>;

  constructor(
    initiator: D20TestResult<TContext>,
    opponent: D20TestResult<TContext>,
    flags: OpposedOriginFlags,
    override?: OutcomeOverride,
  ) {
    super(flags, override);
    this.initiator = initiator;
    this.opponent = opponent;
    Object.freeze(this);
  }

  get margin(): number {
    return this.initiator.total - this.opponent.total;
  }

  get naturalSucceeded(): boolean {
    return this.margin >= 0;
  }

  withInitiator(initiator: D20TestResult<TContext>): RolledOpposedOutcome<TContext> {
    return new RolledOpposedOutcome(initiator, this.opponent, this.originFlags, this.override);
  }

  withOpponent(opponent: D20TestResult<TContext>): RolledOpposedOutcome<TContext> {
    return new RolledOpposedOutcome(this.initiator, opponent, this.originFlags, this.override);
  }

  override withOverride(succeeded: boolean, source?: string): RolledOpposedOutcome<TContext> {
    return new RolledOpposedOutcome(
      this.initiator,
      this.opponent,
      this.originFlags,
      createOutcomeOverride(succeeded, source),
    );
  }
}

export class SkippedOpposedOutcome<TContext = undefined> extends OpposedTestOutcome<TContext> {
  readonly rolled = false as const;
  readonly forced: OutcomeOverride;
  readonly initiator: D20Test<TContext> | D20TestResult<TContext>;
  readonly opponent: D20Test<TContext> | D20TestResult<TContext>;

  constructor(
    initiator: D20Test<TContext> | D20TestResult<TContext>,
    opponent: D20Test<TContext> | D20TestResult<TContext>,
    forced: OutcomeOverride,
    flags: OpposedOriginFlags,
    override?: OutcomeOverride,
  ) {
    super(flags, override);
    this.initiator = initiator;
    this.opponent = opponent;
    this.forced = createOutcomeOverride(forced.succeeded, forced.source);
    Object.freeze(this);
  }

  get naturalSucceeded(): boolean {
    return this.forced.succeeded;
  }

  withResults(
    initiator: D20TestResult<TContext>,
    opponent: D20TestResult<TContext>,
  ): RolledOpposedOutcome<TContext> {
    return new RolledOpposedOutcome(initiator, opponent, this.originFlags, this.override);
  }

  override withOverride(succeeded: boolean, source?: string): SkippedOpposedOutcome<TContext> {
    return new SkippedOpposedOutcome(
      this.initiator,
      this.opponent,
      this.forced,
      this.originFlags,
      createOutcomeOverride(succeeded, source),
    );
  }
}

export type OpposedOutcome<TContext = undefined> =
  | RolledOpposedOutcome<TContext>
  | SkippedOpposedOutcome<TContext>;
