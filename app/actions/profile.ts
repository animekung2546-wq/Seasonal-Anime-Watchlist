"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { getAuth } from "@/lib/auth";
import { textField, type ActionResult } from "@/lib/library-action";
import { validateProfileInput } from "@/lib/profile";
import { requireUser } from "@/lib/session";

export async function updateProfileAction(_state: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireUser();
  try {
    const profile = validateProfileInput(textField(formData, "displayName"), textField(formData, "imageUrl"));
    await getAuth().api.updateUser({ headers: await headers(), body: profile });
    revalidatePath("/profile");
    revalidatePath("/");
    return { error: "", message: "บันทึกโปรไฟล์แล้ว" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const safe = message.startsWith("ชื่อ") || message.startsWith("กรุณา") || message.includes("HTTPS URL");
    return { error: safe ? message : "ไม่สามารถบันทึกโปรไฟล์ได้" };
  }
}
