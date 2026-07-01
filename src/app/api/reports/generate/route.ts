import { NextRequest, NextResponse } from "next/server";
import { generateDailyReport } from "@/lib/ai/report-generator";
import { saveReport } from "@/lib/services/report-service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }
    if (!body.date) {
      return NextResponse.json({ error: "date is required" }, { status: 400 });
    }

    const workspaceId = body.workspaceId || "ws-default";

    // Generate the report using AI
    const aiContent = await generateDailyReport(body.userId, body.date, workspaceId);

    // Save the report as a draft
    const report = await saveReport({
      workspaceId,
      ownerType: "personal",
      ownerUserId: body.userId,
      reportDate: body.date,
      aiDraft: aiContent,
      status: "draft",
      generatedByAi: true,
      issueIds: [],
    });

    return NextResponse.json(report, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
