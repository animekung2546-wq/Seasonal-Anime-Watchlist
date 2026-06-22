import "server-only";

import { db } from "./db";
import { createAuthGetter } from "./auth-runtime";

export const getAuth = createAuthGetter(db);
