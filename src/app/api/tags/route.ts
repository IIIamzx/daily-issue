import { NextRequest, NextResponse } from "next/server";
import { getTags, createTag } from "@/lib/services/tag-service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const workspaceId = searchParams.get("workspaceId") || "ws-default";

    const tags = await getTags(workspaceId);
    return NextResponse.json(tags);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.name) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }
    if (!body.color) {
      return NextResponse.json({ error: "color is required" }, { status: 400 });
    }

    const tag = await createTag({
      workspaceId: body.workspaceId || "ws-default",
      name: body.name,
      color: body.color,
    });

    return NextResponse.json(tag, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
