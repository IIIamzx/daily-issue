import { NextRequest, NextResponse } from "next/server";
import { getIssues, createIssue } from "@/lib/services/issue-service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const workspaceId = searchParams.get("workspaceId") || "ws-default";
    const filters: Record<string, string> = {};

    const status = searchParams.get("status");
    if (status) filters.status = status;

    const assigneeId = searchParams.get("assigneeId");
    if (assigneeId) filters.assigneeId = assigneeId;

    const priority = searchParams.get("priority");
    if (priority) filters.priority = priority;

    const search = searchParams.get("search");
    if (search) filters.search = search;

    const issues = await getIssues(workspaceId, filters);
    return NextResponse.json(issues);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.title) {
      return NextResponse.json({ error: "title is required" }, { status: 400 });
    }
    if (!body.creatorId) {
      return NextResponse.json({ error: "creatorId is required" }, { status: 400 });
    }

    const workspaceId = body.workspaceId || "ws-default";

    const issue = await createIssue({
      workspaceId,
      title: body.title,
      description: body.description,
      status: body.status,
      priority: body.priority,
      creatorId: body.creatorId,
      assigneeId: body.assigneeId,
      plannedDate: body.plannedDate,
      dueDate: body.dueDate,
      tagIds: body.tagIds,
    });

    return NextResponse.json(issue, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
