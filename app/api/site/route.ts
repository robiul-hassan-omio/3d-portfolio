import { backend, snapshot } from "@/lib/server";
import { initial } from "@/lib/defaults";
export async function GET() {
  const db = backend();
  try {
    return Response.json(db ? await snapshot(db) : initial, {
      headers: {
        "Cache-Control":
          "public, max-age=0, s-maxage=20, stale-while-revalidate=20",
      },
    });
  } catch {
    return Response.json(initial, { headers: { "Cache-Control": "no-store" } });
  }
}
