import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/lib/supabase/auth";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "kasadoc-data")
  : path.join(process.cwd(), ".data");
const TICKETS_FILE = path.join(DATA_DIR, "support-requests.json");
let memoryTickets: StoredTicket[] = [];

const requestSchema = z.object({
  category: z.enum(["records", "access", "billing", "technical", "other"]),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(4000),
  contactEmail: z.union([z.literal(""), z.string().trim().email().max(254)]).optional(),
});

interface StoredTicket {
  id: string;
  reference: string;
  category: string;
  subject: string;
  message: string;
  contactEmail: string;
  status: string;
  created_at: string;
}

async function readLocalTickets(): Promise<StoredTicket[]> {
  try {
    const raw = await fs.readFile(TICKETS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredTicket[]) : memoryTickets;
  } catch {
    return memoryTickets;
  }
}

async function writeLocalTickets(tickets: StoredTicket[]) {
  memoryTickets = tickets.slice(0, 200);
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(TICKETS_FILE, JSON.stringify(memoryTickets, null, 2), "utf8");
  } catch {
    // Fallback to in-memory buffer when serverless filesystem is read-only.
  }
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const context = await requireSupabaseAuth(request);
      const r = await context.supabase
        .from("support_requests")
        .select("id,category,subject,status,created_at")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (!r.error && r.data) {
        return NextResponse.json({ requests: r.data, storage: "supabase" });
      }
    } catch {
      /* Fall through to public ticket list if token invalid */
    }
  }

  const url = new URL(request.url);
  const refs = (url.searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const all = await readLocalTickets();
  const filtered = refs.length > 0 ? all.filter((t) => refs.includes(t.id)) : [];
  return NextResponse.json({
    requests: filtered.map(({ id, reference, category, subject, status, created_at }) => ({
      id,
      reference,
      category,
      subject,
      status,
      created_at,
    })),
    storage: "local",
  });
}

export async function POST(request: Request) {
  try {
    const body = requestSchema.parse(await request.json());
    const authHeader = request.headers.get("authorization");

    if (authHeader?.startsWith("Bearer ")) {
      try {
        const context = await requireSupabaseAuth(request);
        const r = await context.supabase
          .from("support_requests")
          .insert({
            user_id: context.userId,
            category: body.category,
            subject: body.subject,
            message: body.message,
          })
          .select("id,category,subject,status,created_at")
          .single();
        if (!r.error && r.data) {
          return NextResponse.json({ request: r.data, storage: "supabase" });
        }
      } catch {
        /* Fall back to local ticket store */
      }
    }

    const tickets = await readLocalTickets();
    const id = crypto.randomUUID();
    const ticket: StoredTicket = {
      id,
      reference: `KD-${new Date().getFullYear()}-${id.slice(0, 6).toUpperCase()}`,
      category: body.category,
      subject: body.subject,
      message: body.message,
      contactEmail: body.contactEmail ?? "",
      status: "open",
      created_at: new Date().toISOString(),
    };
    await writeLocalTickets([ticket, ...tickets]);
    return NextResponse.json({
      request: {
        id: ticket.id,
        reference: ticket.reference,
        category: ticket.category,
        subject: ticket.subject,
        status: ticket.status,
        created_at: ticket.created_at,
      },
      storage: "local",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Your request could not be sent." },
      { status: 400 },
    );
  }
}
