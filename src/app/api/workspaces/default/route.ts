import { NextResponse } from "next/server";
import { getDefaultWorkspace } from "@/lib/services/workspace-service";

export async function GET() {
  try {
    const workspace = await getDefaultWorkspace();
    return NextResponse.json(workspace);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
