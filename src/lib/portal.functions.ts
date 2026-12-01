import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const supportRequestSchema = z.object({
  category: z.enum(["records", "access", "billing", "technical", "other"]),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(4000),
});

export const getMyHealthRecords = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (context.claims["aal"] !== "aal2") throw new Error("Enter your 6-digit code to open your records.");
    const email = typeof context.claims["email"] === "string" ? context.claims["email"].toLowerCase() : "";
    if (!email) return { records: [] };
    const patients = await context.supabase.from("patients").select("id,name,email").eq("portal_access", true).ilike("email", email.replace(/[%_\\]/g, "\\$&")).limit(20);
    if (patients.error) throw new Error("Your records could not be loaded.");
    const own = patients.data.filter((p) => p.email.toLowerCase() === email);
    if (own.length === 0) return { records: [] };
    const visits = await context.supabase.from("visits").select("id,patient_id,statements,note,ai_assisted,created_at").in("patient_id", own.map((p) => p.id)).order("created_at", { ascending: false }).limit(200);
    if (visits.error) throw new Error("Your visit history could not be loaded.");
    return { records: own.map((p) => ({ id: p.id, name: p.name, visits: visits.data.filter((v) => v.patient_id === p.id) })) };
  });

export const listMyRequests = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const r = await context.supabase.from("support_requests").select("id,category,subject,status,created_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(50);
    if (r.error) throw new Error("Your requests could not be loaded.");
    return r.data;
  });

export const submitRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => supportRequestSchema.parse(v))
  .handler(async ({ data, context }) => {
    const r = await context.supabase.from("support_requests").insert({ user_id: context.userId, ...data }).select("id").single();
    if (r.error) throw new Error("Your request could not be sent.");
    return r.data;
  });
