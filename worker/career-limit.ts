const hour = 60 * 60 * 1000;

// One object per HMAC. All callers for an address share one rolling window,
// even across Worker isolates. No address, applicant or CV is stored here.
export class CareerLimit {
  constructor(private readonly state: DurableObjectState) {}

  async fetch() {
    const allowed = await this.state.storage.transaction(async tx => {
      const now = Date.now();
      const attempts = (await tx.get<number[]>("attempts") ?? []).filter(time => time > now - hour);
      if (attempts.length >= 5) return false;
      await tx.put("attempts", [...attempts, now]);
      await tx.setAlarm(now + hour);
      return true;
    });
    return new Response(null, { status: allowed ? 204 : 429 });
  }

  async alarm() {
    await this.state.storage.transaction(async tx => {
      const latest = (await tx.get<number[]>("attempts"))?.at(-1);
      if (latest !== undefined && latest + hour > Date.now()) await tx.setAlarm(latest + hour);
      else await tx.delete("attempts");
    });
  }
}
