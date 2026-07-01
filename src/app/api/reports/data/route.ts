import { NextRequest, NextResponse } from "next/server";
import { generateReportData } from "@/lib/services/report-service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const userId = searchParams.get("userId");
    const date = searchParams.get("date");
    const workspaceId = searchParams.get("workspaceId") || "ws-default";

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }
    if (!date) {
      return NextResponse.json({ error: "date is required" }, { status: 400 });
    }

    const data = await generateReportData(userId, date, workspaceId);
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
