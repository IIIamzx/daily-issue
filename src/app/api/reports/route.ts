import { NextRequest, NextResponse } from "next/server";
import { getPersonalReport, getTeamReports, saveReport } from "@/lib/services/report-service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const userId = searchParams.get("userId");
    const date = searchParams.get("date");
    const workspaceId = searchParams.get("workspaceId") || "ws-default";

    if (!date) {
      return NextResponse.json({ error: "date is required" }, { status: 400 });
    }

    if (userId) {
      const report = await getPersonalReport(userId, date);
      if (!report) {
        return NextResponse.json({ error: "Report not found" }, { status: 404 });
      }
      return NextResponse.json(report);
    } else {
      const reports = await getTeamReports(workspaceId, date);
      return NextResponse.json(reports);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.ownerUserId) {
      return NextResponse.json({ error: "ownerUserId is required" }, { status: 400 });
    }
    if (!body.reportDate) {
      return NextResponse.json({ error: "reportDate is required" }, { status: 400 });
    }

    const report = await saveReport({
      workspaceId: body.workspaceId || "ws-default",
      ownerType: body.ownerType || "personal",
      ownerUserId: body.ownerUserId,
      reportDate: body.reportDate,
      aiDraft: body.aiDraft,
      finalContent: body.finalContent,
      status: body.status || "draft",
      generatedByAi: body.generatedByAi ?? false,
      issueIds: body.issueIds || [],
    });

    return NextResponse.json(report, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
