import { AuthForm } from "../auth-form";
import { isGoogleAuthEnabled } from "@/lib/auth-options";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ authError?: string }>;
}) {
  const { authError } = await searchParams;
  return (
    <AuthForm
      mode="register"
      googleEnabled={isGoogleAuthEnabled()}
      googleError={authError === "google"}
    />
  );
}
