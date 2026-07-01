import { NextRequest, NextResponse } from "next/server";
import { getIssueActivities } from "@/lib/services/issue-service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: issueId } = await params;
    const activities = await getIssueActivities(issueId);
    return NextResponse.json(activities);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
