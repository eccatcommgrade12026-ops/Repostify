import { NextRequest } from "next/server";
import { isValidHandle, readFavorites, setFavorite } from "@/lib/favorites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One shared file, so only the local app may use it. On a hosted build every
// visitor would see everyone else's saved handles.
function unavailable(): Response | null {
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.REPOSTIFY_DESKTOP === "1"
  ) {
    return null;
  }
  return Response.json(
    { error: "Favorites are only available in the local app." },
    { status: 403 },
  );
}

async function update(req: NextRequest, saved: boolean): Promise<Response> {
  const blocked = unavailable();
  if (blocked) return blocked;
  const username = (req.nextUrl.searchParams.get("username") ?? "")
    .replace(/^@/, "")
    .trim()
    .toLowerCase();
  if (!isValidHandle(username)) {
    return Response.json({ error: "Invalid TikTok username" }, { status: 400 });
  }
  return Response.json({ favorites: await setFavorite(username, saved) });
}

export async function GET() {
  return unavailable() ?? Response.json({ favorites: await readFavorites() });
}

export async function POST(req: NextRequest) {
  return update(req, true);
}

export async function DELETE(req: NextRequest) {
  return update(req, false);
}
