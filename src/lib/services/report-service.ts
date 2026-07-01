import { prisma } from "@/lib/db";

/**
 * Get a personal daily report for a user on a specific date
 */
export async function getPersonalReport(userId: string, date: string) {
  try {
    const report = await prisma.dailyReport.findUnique({
      where: {
        ownerType_ownerUserId_reportDate: {
          ownerType: "personal",
          ownerUserId: userId,
          reportDate: date,
        },
      },
      include: {
        issueLinks: {
          include: {
            issue: {
              include: {
                tags: { include: { tag: true } },
              },
            },
          },
        },
        ownerUser: { select: { id: true, name: true, avatar: true } },
      },
    });

    return report;
  } catch (error) {
    throw new Error(`Failed to fetch personal report: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Get all personal reports for a workspace on a specific date
 */
export async function getTeamReports(workspaceId: string, date: string) {
  try {
    return await prisma.dailyReport.findMany({
      where: {
        workspaceId,
        reportDate: date,
        ownerType: "personal",
      },
      include: {
        ownerUser: { select: { id: true, name: true, avatar: true } },
        issueLinks: {
          include: {
            issue: {
              select: { id: true, title: true, status: true, priority: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    throw new Error(`Failed to fetch team reports: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Generate structured report data for AI prompt
 */
export async function generateReportData(userId: string, date: string, workspaceId: string) {
  try {
    // Date range for the given date (for completedAt comparison)
    const dateStart = new Date(`${date}T00:00:00.000Z`);
    const dateEnd = new Date(`${date}T23:59:59.999Z`);

    // Issues completed today (status=done, completedAt on date, assigneeId=userId)
    const completedToday = await prisma.issue.findMany({
      where: {
        workspaceId,
        assigneeId: userId,
        status: "done",
        completedAt: { gte: dateStart, lte: dateEnd },
      },
      include: {
        tags: { include: { tag: true } },
      },
    });

    // Issues in progress (status=in_progress, assigneeId=userId)
    const inProgress = await prisma.issue.findMany({
      where: {
        workspaceId,
        assigneeId: userId,
        status: "in_progress",
      },
      include: {
        tags: { include: { tag: true } },
      },
    });

    // Issues blocked (status=blocked, assigneeId=userId)
    const blocked = await prisma.issue.findMany({
      where: {
        workspaceId,
        assigneeId: userId,
        status: "blocked",
      },
      include: {
        tags: { include: { tag: true } },
      },
    });

    // Issues with updates today (updates with updateDate=date, issue assigneeId=userId)
    const issuesWithUpdatesToday = await prisma.issue.findMany({
      where: {
        workspaceId,
        assigneeId: userId,
        updates: {
          some: {
            updateDate: date,
          },
        },
      },
      include: {
        tags: { include: { tag: true } },
        updates: {
          where: { updateDate: date },
          include: {
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    // Tomorrow candidates (todo or in_progress issues assigned to user)
    const tomorrowCandidates = await prisma.issue.findMany({
      where: {
        workspaceId,
        assigneeId: userId,
        status: { in: ["todo", "in_progress"] },
      },
      include: {
        tags: { include: { tag: true } },
      },
    });

    // Format the data for AI prompt
    interface TaggedIssue {
      id: string;
      title: string;
      description: string;
      status: string;
      priority: string;
      blockedReason?: string | null;
      tags: { tag: { id: string; name: string; color: string } }[];
    }

    const formatIssue = (issue: TaggedIssue) => ({
      id: issue.id,
      title: issue.title,
      description: issue.description,
      status: issue.status,
      priority: issue.priority,
      tags: issue.tags.map((t) => ({ name: t.tag.name, color: t.tag.color })),
      ...(issue.blockedReason ? { blockedReason: issue.blockedReason } : {}),
    });

    return {
      date,
      userId,
      workspaceId,
      completedToday: completedToday.map(formatIssue),
      inProgress: inProgress.map(formatIssue),
      blocked: blocked.map((i: TaggedIssue) => ({
        ...formatIssue(i),
        blockedReason: i.blockedReason,
      })),
      issuesWithUpdatesToday: issuesWithUpdatesToday.map((i: TaggedIssue & { updates: { content: string; user: { name: string } }[] }) => ({
        ...formatIssue(i),
        updates: i.updates.map((u: { content: string; user: { name: string } }) => ({
          content: u.content,
          author: u.user.name,
        })),
      })),
      tomorrowCandidates: tomorrowCandidates.map(formatIssue),
    };
  } catch (error) {
    throw new Error(`Failed to generate report data: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Save or update a daily report (upsert by ownerType+ownerUserId+reportDate)
 */
export async function saveReport(data: {
  workspaceId: string;
  ownerType: string;
  ownerUserId: string;
  reportDate: string;
  aiDraft?: string;
  finalContent?: string;
  status: string;
  generatedByAi: boolean;
  issueIds: string[];
}) {
  try {
    const report = await prisma.dailyReport.upsert({
      where: {
        ownerType_ownerUserId_reportDate: {
          ownerType: data.ownerType,
          ownerUserId: data.ownerUserId,
          reportDate: data.reportDate,
        },
      },
      create: {
        workspaceId: data.workspaceId,
        ownerType: data.ownerType,
        ownerUserId: data.ownerUserId,
        reportDate: data.reportDate,
        aiDraft: data.aiDraft,
        finalContent: data.finalContent,
        status: data.status,
        generatedByAi: data.generatedByAi,
        issueLinks: {
          create: data.issueIds.map((issueId) => ({
            issue: { connect: { id: issueId } },
          })),
        },
      },
      update: {
        aiDraft: data.aiDraft,
        finalContent: data.finalContent,
        status: data.status,
        generatedByAi: data.generatedByAi,
        issueLinks: {
          deleteMany: {}, // Remove existing links
          create: data.issueIds.map((issueId) => ({
            issue: { connect: { id: issueId } },
          })),
        },
      },
      include: {
        issueLinks: {
          include: {
            issue: { select: { id: true, title: true, status: true } },
          },
        },
      },
    });

    return report;
  } catch (error) {
    throw new Error(`Failed to save report: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Confirm a report - update status to "confirmed" and set final content
 */
export async function confirmReport(id: string, finalContent: string) {
  try {
    const report = await prisma.dailyReport.update({
      where: { id },
      data: {
        status: "confirmed",
        finalContent,
      },
    });

    return report;
  } catch (error) {
    throw new Error(`Failed to confirm report: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}
