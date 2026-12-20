import { ok } from "@/lib/server";

export function GET() {
  return ok({ open: false });
}
