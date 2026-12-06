import type { ProfileActionState } from "../../app/settings/actions";

/** The isolated browser fixture exercises the client boundary without an authenticated database write. */
export async function saveProfile(_previous: ProfileActionState, values: FormData): Promise<ProfileActionState> {
  const response = await fetch("/fixture-profile", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ fullName: values.get("fullName"), phone: values.get("phone") }) });
  return response.json();
}
