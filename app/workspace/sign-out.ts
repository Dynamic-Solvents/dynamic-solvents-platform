import { allReports } from "../../public/driver/store.mjs";
import { clearForLogout, finishLogout } from "../../public/driver/logout.mjs";

/** sessionStorage keys that hold drafts, retry details or invite state for the signed-in person. */
export const SESSION_KEY_PREFIXES = ["ds-submission:", "dynamic-solvents-client-request:", "ds-invite:"] as const;

export function clearSessionDrafts(storage: Pick<Storage, "length" | "key" | "removeItem"> = sessionStorage) {
  for (let i = storage.length - 1; i >= 0; i--) {
    const key = storage.key(i);
    if (key && SESSION_KEY_PREFIXES.some(prefix => key.startsWith(prefix))) storage.removeItem(key);
  }
}

/** Driver reports saved on this device that operations has not received yet. */
export async function unsentReportCount(read: () => Promise<{ state: string }[]> = allReports): Promise<number> {
  return (await read()).filter(row => row.state !== "synced").length;
}

type SignOutSteps = {
  clear?: () => Promise<void>;
  finish?: () => Promise<void>;
  session?: Pick<Storage, "length" | "key" | "removeItem">;
  go?: (url: string) => void;
};

/**
 * The workspace sign-out: the same clean-up the old /logout page ran (clear this device's saved task data,
 * drop session drafts, end the driver and account sessions), then leave for the public home page.
 * A failure stops before navigation so the person can retry.
 */
export async function signOutAndLeave({ clear = () => clearForLogout(), finish = () => finishLogout(), session = sessionStorage, go = url => window.location.replace(url) }: SignOutSteps = {}) {
  await clear();
  clearSessionDrafts(session);
  await finish();
  go("/");
}
