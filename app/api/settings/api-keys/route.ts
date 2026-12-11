import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { createApiKey, listApiKeys, revokeApiKey } from "@/lib/api-keys";
import { isApiKeyScope } from "@/lib/api-key-scopes";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAuthenticated(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const keys = await listApiKeys();
    return NextResponse.json({ keys }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load API keys." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthenticated(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 60) return NextResponse.json({ error: "Enter a label of 1–60 characters." }, { status: 400 });
    const scope = body.scope === undefined ? "mcp" : body.scope;
    if (!isApiKeyScope(scope)) return NextResponse.json({ error: "Scope must be mcp, agent, or full." }, { status: 400 });
    const keys = await listApiKeys();
    if (keys.length >= 20) return NextResponse.json({ error: "You can have up to 20 API keys. Revoke an unused key first." }, { status: 409 });
    const created = await createApiKey(name, scope);
    return NextResponse.json(created, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create API key." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAuthenticated(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    if (!id || id.length > 64) return NextResponse.json({ error: "A valid key ID is required." }, { status: 400 });
    const revoked = await revokeApiKey(id);
    return revoked
      ? NextResponse.json({ revoked: true })
      : NextResponse.json({ error: "API key not found or already revoked." }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "Could not revoke API key." }, { status: 503 });
  }
}
