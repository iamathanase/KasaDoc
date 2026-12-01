"use client";

import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";

export const AccountSessionContext = createContext<User | null>(null);

export const useAccountSession = () => useContext(AccountSessionContext);
