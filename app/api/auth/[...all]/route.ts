import { toNextJsHandler } from "better-auth/next-js";

export const runtime = "nodejs";

function unavailable() {
  return Response.json(
    { error: "CloudCLI account sign-in is not configured yet. Database and authentication secrets are required." },
    { status: 503 },
  );
}

async function handlers() {
  if (!process.env.CLOUDCLI_DATABASE_URL || !process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
    return null;
  }
  const { auth } = await import("@/lib/auth");
  return toNextJsHandler(auth);
}

export async function GET(request: Request) {
  const route = await handlers();
  return route ? route.GET(request) : unavailable();
}

export async function POST(request: Request) {
  const route = await handlers();
  return route ? route.POST(request) : unavailable();
}
