"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { getWorkspaceIdentity } from "../../lib/profile/server";
import { parseProfileInput } from "../../lib/profile/validation";

export type ProfileActionState = { message?: string; saved?: boolean };

export async function saveProfile(_previous: ProfileActionState, formData: FormData): Promise<ProfileActionState> {
  const parsed = parseProfileInput({ fullName: formData.get("fullName"), phone: formData.get("phone") });
  if (!parsed) return { message: "Enter a name of 2–160 characters and an international phone number beginning with +, or leave phone blank." };
  const identity = await getWorkspaceIdentity();
  if (!identity) return { message: "Your session has expired. Sign in again." };
  const session = await createSupabaseServerClient();
  const { error } = await session.rpc("command_save_self_profile", {
    new_full_name: parsed.fullName,
    new_phone_e164: parsed.phone || null,
  });
  if (error) return { message: "Could not save your profile. Please try again." };
  revalidatePath("/settings");
  revalidatePath(identity.kind === "staff" ? "/operations" : identity.kind === "client" ? "/client" : "/assignments");
  return { message: "Profile saved.", saved: true };
}
