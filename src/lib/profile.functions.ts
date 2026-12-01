import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getProfile = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("profiles").select("display_name").eq("id", context.userId).maybeSingle();
  if (error) throw new Error("Your profile could not be loaded.");
  const email = context.claims['email'];
  return { displayName: data?.display_name ?? "", email: typeof email === "string" ? email : "" };
});
export const saveProfile = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data: unknown) => z.object({ displayName: z.string().trim().min(1).max(120) }).parse(data)).handler(async ({ context, data }) => {
  const { error } = await context.supabase.from("profiles").upsert({ id: context.userId, display_name: data.displayName });
  if (error) throw new Error("Your profile could not be saved.");
  return { displayName: data.displayName };
});
