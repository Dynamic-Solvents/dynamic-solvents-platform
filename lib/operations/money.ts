/** ISO currency precision, without rounding a user's financial entry. */
function precision(currency: string): number {
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Enter a three-letter currency code.");
  if (!Intl.supportedValuesOf("currency").includes(currency)) throw new Error("Choose a recognised currency code.");
  return new Intl.NumberFormat("en-ZA", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

export function amountToMinor(amount: string, currency: string): number {
  const digits = precision(currency);
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount.trim());
  if (!match || (match[2]?.length ?? 0) > digits) throw new Error(`Enter an amount with up to ${digits} decimal places for ${currency}.`);
  const value = BigInt(match[1]) * BigInt(10) ** BigInt(digits) + BigInt((match[2] ?? "").padEnd(digits, "0") || "0");
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("The amount is too large.");
  return Number(value);
}

export function formatMinorAmount(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-ZA", { style: "currency", currency }).format(amount / 10 ** precision(currency));
  } catch {
    return `${amount.toLocaleString("en-ZA")} minor units (${currency})`;
  }
}
