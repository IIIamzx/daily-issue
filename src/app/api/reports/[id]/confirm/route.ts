import { NextRequest, NextResponse } from "next/server";
import { confirmReport } from "@/lib/services/report-service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    if (!body.finalContent) {
      return NextResponse.json({ error: "finalContent is required" }, { status: 400 });
    }

    const report = await confirmReport(id, body.finalContent);
    return NextResponse.json(report);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
