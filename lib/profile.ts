export function validateProfileInput(nameInput: string, imageInput: string) {
  const name = nameInput.trim();
  const imageValue = imageInput.trim();
  if (name.length < 1) throw new Error("กรุณากรอกชื่อที่แสดง");
  if (name.length > 80) throw new Error("ชื่อที่แสดงต้องไม่เกิน 80 ตัวอักษร");
  if (imageValue) {
    let url: URL;
    try { url = new URL(imageValue); } catch { throw new Error("รูปโปรไฟล์ต้องเป็น HTTPS URL"); }
    if (url.protocol !== "https:") throw new Error("รูปโปรไฟล์ต้องเป็น HTTPS URL");
  }
  return { name, image: imageValue || null };
}

export function canLinkGoogle(enabled: boolean, providerIds: readonly string[]): boolean {
  return enabled && !providerIds.includes("google");
}

type ProfileSearchParams = Record<string, string | string[] | undefined>;

export function hasGoogleLinkError(searchParams: ProfileSearchParams | undefined): boolean {
  return searchParams?.authError === "google-link";
}
