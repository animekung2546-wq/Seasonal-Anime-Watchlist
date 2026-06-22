import { toNextJsHandler } from "better-auth/next-js";

import { getAuth } from "@/lib/auth";

async function handle(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export const GET = handle;
export const POST = handle;
