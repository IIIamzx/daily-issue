import { prisma } from "@/lib/db";

/**
 * Get the default workspace (slug = "default")
 */
export async function getDefaultWorkspace() {
  try {
    const workspace = await prisma.workspace.findUnique({
      where: { slug: "default" },
    });

    if (!workspace) {
      throw new Error("Default workspace not found");
    }

    return workspace;
  } catch (error) {
    if (error instanceof Error && error.message === "Default workspace not found") {
      throw error;
    }
    throw new Error(`Failed to fetch default workspace: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Get workspace statistics for a given date
 */
export async function getWorkspaceStats(workspaceId: string, date: string) {
  try {
    // Date range for today: start and end of the given date
    const dateStart = new Date(`${date}T00:00:00.000Z`);
    const dateEnd = new Date(`${date}T23:59:59.999Z`);

    // Get all issues in the workspace with assignee info
    const issues = await prisma.issue.findMany({
      where: { workspaceId },
      include: {
        assignee: true,
      },
    });

    const totalIssues = issues.length;
    const todoCount = issues.filter((i: { status: string }) => i.status === "todo").length;
    const inProgressCount = issues.filter((i: { status: string }) => i.status === "in_progress").length;
    const blockedCount = issues.filter((i: { status: string }) => i.status === "blocked").length;
    const doneCount = issues.filter((i: { status: string }) => i.status === "done").length;

    // Completed today: status=done and completedAt falls on the given date
    const completedToday = issues.filter((i: { status: string; completedAt: Date | null }) => {
      if (i.status !== "done" || !i.completedAt) return false;
      const completedDate = i.completedAt;
      return completedDate >= dateStart && completedDate <= dateEnd;
    }).length;

    // Blocked issues with assignee info
    const blockedIssues = issues
      .filter((i: { status: string }) => i.status === "blocked")
      .map((i: { id: string; title: string; blockedReason: string | null; assignee: { id: string; name: string; avatar: string | null } | null }) => ({
        id: i.id,
        title: i.title,
        blockedReason: i.blockedReason,
        assignee: i.assignee
          ? {
              id: i.assignee.id,
              name: i.assignee.name,
              avatar: i.assignee.avatar,
            }
          : null,
      }));

    // Member load: aggregate per assignee
    const memberMap = new Map<
      string,
      {
        userId: string;
        userName: string;
        avatar: string | null;
        inProgressCount: number;
        todoCount: number;
      }
    >();

    for (const issue of issues) {
      if (!issue.assigneeId || !issue.assignee) continue;
      const assigneeId = issue.assigneeId;

      if (!memberMap.has(assigneeId)) {
        memberMap.set(assigneeId, {
          userId: assigneeId,
          userName: issue.assignee.name,
          avatar: issue.assignee.avatar,
          inProgressCount: 0,
          todoCount: 0,
        });
      }

      const member = memberMap.get(assigneeId)!;
      if (issue.status === "in_progress") {
        member.inProgressCount++;
      } else if (issue.status === "todo") {
        member.todoCount++;
      }
    }

    const memberLoad = Array.from(memberMap.values());

    return {
      totalIssues,
      todoCount,
      inProgressCount,
      blockedCount,
      doneCount,
      completedToday,
      blockedIssues,
      memberLoad,
    };
  } catch (error) {
    throw new Error(`Failed to fetch workspace stats: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}
