import { AuthForm } from "../auth-form";
import { isGoogleAuthEnabled } from "@/lib/auth-options";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ authError?: string }>;
}) {
  const { authError } = await searchParams;
  return (
    <AuthForm
      mode="login"
      googleEnabled={isGoogleAuthEnabled()}
      googleError={authError === "google"}
    />
  );
}
