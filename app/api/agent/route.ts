import { NextRequest, NextResponse } from "next/server";
import { validateApiKey } from "@/lib/api-keys";
import { redactSensitiveText } from "@/lib/secret-redaction";
import { getWorkspaceSandbox, assertSafePath, workspacePath, WORKSPACE_ROOT, MAX_TEXT_FILE } from "@/lib/workspace";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_OUTPUT = 24000;
const noStore = { "Cache-Control": "no-store" };
function safeOutput(value: string, limit = MAX_OUTPUT) {
  return redactSensitiveText(value).slice(0, limit);
}

async function authorized(request: NextRequest) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return validateApiKey(token);
}

export async function GET(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const action = request.nextUrl.searchParams.get("action") || "capabilities";
  if (action === "capabilities") return NextResponse.json({
    name: "CloudCLI Agent API",
    version: "1",
    actions: ["workspace.list", "workspace.read"],
    writeActions: ["workspace.write", "terminal.execute"],
    authentication: "Bearer API key"
  }, { headers: { "Cache-Control": "no-store" } });
  let sandbox: Awaited<ReturnType<typeof getWorkspaceSandbox>> | undefined;
  try {
    sandbox = await getWorkspaceSandbox();
    if (action === "workspace.list") {
      const target = workspacePath(request.nextUrl.searchParams.get("path") || ".");
      await assertSafePath(sandbox, target);
      const stat = await sandbox.fs.stat(target);
      if (!stat.isDirectory()) return NextResponse.json({ error: "Path is not a directory." }, { status: 400 });
      const entries = await sandbox.fs.readdir(target, { withFileTypes: true });
      const items = await Promise.all(entries.map(async (entry: any) => {
        const fullPath = workspacePath(request.nextUrl.searchParams.get("path") ? request.nextUrl.searchParams.get("path") + "/" + entry.name : entry.name);
        const info = await sandbox!.fs.lstat(fullPath);
        return { name: entry.name, path: fullPath.slice(WORKSPACE_ROOT.length).replace(/^\//, ""), kind: info.isSymbolicLink() ? "link" : info.isDirectory() ? "directory" : "file", size: info.size || 0 };
      }));
      return NextResponse.json({ path: target.slice(WORKSPACE_ROOT.length) || "/", items });
    }
    if (action === "workspace.read") {
      const target = workspacePath(request.nextUrl.searchParams.get("path") || "");
      await assertSafePath(sandbox, target);
      const stat = await sandbox.fs.stat(target);
      if (!stat.isFile() || stat.size > MAX_TEXT_FILE) return NextResponse.json({ error: "File is missing, not a file, or exceeds 512 KB." }, { status: 400 });
      return NextResponse.json({ path: target.slice(WORKSPACE_ROOT.length), content: safeOutput(await sandbox.fs.readFile(target, "utf8")) }, { headers: noStore });
    }
    return NextResponse.json({ error: "Unknown action. Request ?action=capabilities for supported actions." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: safeOutput(error instanceof Error ? error.message : "Agent API request failed.", 2000) }, { status: 500, headers: noStore });
  } finally {
    if (sandbox) await sandbox.stop().catch(() => undefined);
  }
}

export async function POST(request: NextRequest) {
  if (!await authorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  let sandbox: Awaited<ReturnType<typeof getWorkspaceSandbox>> | undefined;
  try {
    sandbox = await getWorkspaceSandbox();
    if (body?.action === "workspace.write") {
      if (typeof body.path !== "string" || typeof body.content !== "string" || Buffer.byteLength(body.content, "utf8") > MAX_TEXT_FILE) {
        return NextResponse.json({ error: "Provide a workspace path and text content (maximum 512 KB)." }, { status: 400 });
      }
      const target = workspacePath(body.path);
      await assertSafePath(sandbox, target, true);
      await sandbox.fs.writeFile(target, body.content, "utf8");
      return NextResponse.json({ ok: true, path: target.slice(WORKSPACE_ROOT.length) }, { headers: noStore });
    }
    if (body?.action === "terminal.execute") {
      if (typeof body.command !== "string" || !body.command.trim() || body.command.length > 3000) return NextResponse.json({ error: "Command must be 1–3000 characters." }, { status: 400 });
      const cwd = workspacePath(typeof body.cwd === "string" ? body.cwd : ".");
      await assertSafePath(sandbox, cwd);
      const result = await sandbox.runCommand({ cmd: "bash", args: ["-lc", body.command], cwd });
      return NextResponse.json({ ok: result.exitCode === 0, exitCode: result.exitCode, stdout: safeOutput(await result.stdout()), stderr: safeOutput(await result.stderr()) }, { headers: noStore });
    }
    return NextResponse.json({ error: "Unknown action. Supported POST actions: workspace.write, terminal.execute." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: safeOutput(error instanceof Error ? error.message : "Agent API request failed.", 2000) }, { status: 500, headers: noStore });
  } finally {
    if (sandbox) await sandbox.stop().catch(() => undefined);
  }
}
