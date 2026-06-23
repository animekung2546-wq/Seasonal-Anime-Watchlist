import "server-only";

import { getDb } from "./db";
import { createAuthGetter } from "./auth-runtime";

export const getAuth = createAuthGetter(getDb);
