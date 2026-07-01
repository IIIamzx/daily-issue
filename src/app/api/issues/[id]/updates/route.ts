import { NextRequest, NextResponse } from "next/server";
import { addUpdate } from "@/lib/services/issue-service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: issueId } = await params;
    const body = await request.json();

    if (!body.userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }
    if (!body.content) {
      return NextResponse.json({ error: "content is required" }, { status: 400 });
    }
    if (!body.updateDate) {
      return NextResponse.json({ error: "updateDate is required" }, { status: 400 });
    }

    const update = await addUpdate(issueId, body.userId, body.content, body.updateDate);
    return NextResponse.json(update, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
