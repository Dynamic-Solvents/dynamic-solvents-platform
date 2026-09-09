import { DomainError } from "./errors";
import type { DeadlineClock, DeadlineExposure } from "./types.ts";
import { freeze, parseInstant, requireNonEmpty } from "./validation";

const millisecondsPerDay = 86_400_000;

export function calculateDeadlineExposure(
  clocks: readonly DeadlineClock[],
  asOf: string,
): readonly DeadlineExposure[] {
  const asOfInstant = parseInstant(asOf, "asOf");
  return freeze(clocks.map((clock) => {
    requireNonEmpty(clock.id, "clock.id");
    requireNonEmpty(clock.currency, "clock.currency");
    if (!Number.isSafeInteger(clock.dailyRateMinor) || clock.dailyRateMinor < 0) {
      throw new DomainError("INVALID_INPUT", "dailyRateMinor must be a non-negative integer.", {
        clockId: clock.id,
      });
    }
    const deadline = parseInstant(clock.deadline, "clock.deadline");
    const chargeableDays = Math.max(0, Math.ceil((asOfInstant - deadline) / millisecondsPerDay));
    return freeze({
      ...clock,
      chargeableDays,
      estimatedCostMinor: chargeableDays * clock.dailyRateMinor,
      overdue: asOfInstant > deadline,
    });
  }));
}
