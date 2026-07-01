import { prisma } from "@/lib/db";

// All valid statuses - transitions are allowed between any two statuses
const ALL_STATUSES = ["todo", "in_progress", "blocked", "done"] as const;

/**
 * Validate a status transition - now allows any status to transition to any other status
 */
function validateStatusTransition(from: string, to: string): void {
  if (!ALL_STATUSES.includes(from as typeof ALL_STATUSES[number])) {
    throw new Error(`Invalid current status: ${from}`);
  }
  if (!ALL_STATUSES.includes(to as typeof ALL_STATUSES[number])) {
    throw new Error(`Invalid target status: ${to}`);
  }
  if (from === to) {
    throw new Error(`Status is already "${from}", no change needed`);
  }
  // All transitions between different valid statuses are allowed
}

/**
 * Get issues for a workspace with optional filters
 */
export async function getIssues(
  workspaceId: string,
  filters?: {
    status?: string;
    assigneeId?: string;
    priority?: string;
    search?: string;
  }
) {
  try {
    const where: Record<string, unknown> = { workspaceId };

    if (filters?.status) {
      where.status = filters.status;
    }
    if (filters?.assigneeId) {
      where.assigneeId = filters.assigneeId;
    }
    if (filters?.priority) {
      where.priority = filters.priority;
    }
    if (filters?.search) {
      where.OR = [
        { title: { contains: filters.search } },
        { description: { contains: filters.search } },
      ];
    }

    return await prisma.issue.findMany({
      where,
      include: {
        creator: {
          select: { id: true, name: true, email: true, avatar: true },
        },
        assignee: {
          select: { id: true, name: true, email: true, avatar: true },
        },
        tags: {
          include: {
            tag: { select: { id: true, name: true, color: true } },
          },
        },
        _count: {
          select: {
            comments: true,
            updates: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    throw new Error(`Failed to fetch issues: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Get a single issue by ID with all relations
 */
export async function getIssueById(id: string) {
  try {
    const issue = await prisma.issue.findUnique({
      where: { id },
      include: {
        creator: true,
        assignee: true,
        tags: {
          include: {
            tag: true,
          },
        },
        updates: {
          include: {
            user: { select: { id: true, name: true, avatar: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        comments: {
          include: {
            user: { select: { id: true, name: true, avatar: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        activities: {
          include: {
            user: { select: { id: true, name: true, avatar: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: {
            comments: true,
            updates: true,
          },
        },
      },
    });

    if (!issue) {
      throw new Error(`Issue not found: ${id}`);
    }

    return issue;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Issue not found")) {
      throw error;
    }
    throw new Error(`Failed to fetch issue: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Create a new issue with activity record and tag links
 */
export async function createIssue(data: {
  workspaceId: string;
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  creatorId: string;
  assigneeId?: string;
  plannedDate?: string;
  dueDate?: string;
  tagIds?: string[];
}) {
  try {
    const status = data.status || "todo";

    // Validate initial status - must be a valid status
    if (!ALL_STATUSES.includes(status as typeof ALL_STATUSES[number])) {
      throw new Error(`Invalid initial status: ${status}`);
    }

    const issue = await prisma.issue.create({
      data: {
        workspaceId: data.workspaceId,
        title: data.title,
        description: data.description || "",
        status,
        priority: data.priority || "medium",
        creatorId: data.creatorId,
        assigneeId: data.assigneeId,
        plannedDate: data.plannedDate,
        dueDate: data.dueDate,
        tags: data.tagIds && data.tagIds.length > 0
          ? {
              create: data.tagIds.map((tagId) => ({
                tag: { connect: { id: tagId } },
              })),
            }
          : undefined,
      },
      include: {
        creator: { select: { id: true, name: true, email: true, avatar: true } },
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        tags: { include: { tag: true } },
      },
    });

    // Create activity record for issue creation
    await prisma.issueActivity.create({
      data: {
        issueId: issue.id,
        userId: data.creatorId,
        action: "created",
        detail: JSON.stringify({ title: data.title, status }),
      },
    });

    // If assigned during creation, create assignment activity
    if (data.assigneeId) {
      await prisma.issueActivity.create({
        data: {
          issueId: issue.id,
          userId: data.creatorId,
          action: "assigned",
          detail: JSON.stringify({ assigneeId: data.assigneeId }),
        },
      });
    }

    return issue;
  } catch (error) {
    throw new Error(`Failed to create issue: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Update an issue with status transition validation and activity tracking
 */
export async function updateIssue(
  id: string,
  data: Partial<{
    title: string;
    description: string;
    status: string;
    priority: string;
    assigneeId: string | null;
    plannedDate: string | null;
    dueDate: string | null;
    blockedReason: string;
  }>
) {
  try {
    // Fetch current issue
    const current = await prisma.issue.findUnique({ where: { id } });
    if (!current) {
      throw new Error(`Issue not found: ${id}`);
    }

    // Validate status transition if status is being changed
    if (data.status && data.status !== current.status) {
      validateStatusTransition(current.status, data.status);

      // When entering "blocked" status, blockedReason is encouraged but not required
      // If no reason is provided, we still allow the transition
    }

    // Prepare update data
    const updateData: Record<string, unknown> = {};

    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.priority !== undefined) updateData.priority = data.priority;
    if (data.plannedDate !== undefined) updateData.plannedDate = data.plannedDate;
    if (data.dueDate !== undefined) updateData.dueDate = data.dueDate;
    if (data.assigneeId !== undefined) updateData.assigneeId = data.assigneeId;
    if (data.blockedReason !== undefined) updateData.blockedReason = data.blockedReason;

    // Handle status change
    if (data.status && data.status !== current.status) {
      updateData.status = data.status;

      // Set completedAt when status becomes "done"
      if (data.status === "done") {
        updateData.completedAt = new Date();
      } else {
        // Clear completedAt if moving away from done
        updateData.completedAt = null;
      }

      // When entering "blocked", set blockedReason if provided, keep existing if not
      if (data.status === "blocked") {
        if (data.blockedReason) {
          updateData.blockedReason = data.blockedReason;
        }
        // If no reason provided and no existing reason, that's OK - still allow transition
      }

      // When leaving "blocked" status, clear the blockedReason
      if (current.status === "blocked" && data.status !== "blocked") {
        updateData.blockedReason = null;
      }
    }

    const issue = await prisma.issue.update({
      where: { id },
      data: updateData,
      include: {
        creator: { select: { id: true, name: true, email: true, avatar: true } },
        assignee: { select: { id: true, name: true, email: true, avatar: true } },
        tags: { include: { tag: true } },
      },
    });

    // Create activity records for changes
    if (data.status && data.status !== current.status) {
      await prisma.issueActivity.create({
        data: {
          issueId: id,
          userId: current.creatorId, // Use the person who made the change context; in real app this would be the current user
          action: "status_changed",
          detail: JSON.stringify({ from: current.status, to: data.status }),
        },
      });
    }

    if (data.assigneeId !== undefined && data.assigneeId !== current.assigneeId) {
      await prisma.issueActivity.create({
        data: {
          issueId: id,
          userId: data.assigneeId || current.creatorId,
          action: "assigned",
          detail: JSON.stringify({
            from: current.assigneeId,
            to: data.assigneeId,
          }),
        },
      });
    }

    return issue;
  } catch (error) {
    if (error instanceof Error && (error.message.startsWith("Issue not found") || error.message.startsWith("Invalid") || error.message.startsWith("Status is already"))) {
      throw error;
    }
    throw new Error(`Failed to update issue: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Delete an issue by ID
 */
export async function deleteIssue(id: string) {
  try {
    return await prisma.issue.delete({
      where: { id },
    });
  } catch (error) {
    throw new Error(`Failed to delete issue: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Add a comment to an issue
 */
export async function addComment(issueId: string, userId: string, content: string) {
  try {
    const comment = await prisma.issueComment.create({
      data: {
        issueId,
        userId,
        content,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
      },
    });

    // Create activity record
    await prisma.issueActivity.create({
      data: {
        issueId,
        userId,
        action: "commented",
        detail: JSON.stringify({ commentId: comment.id }),
      },
    });

    return comment;
  } catch (error) {
    throw new Error(`Failed to add comment: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Add an update to an issue
 */
export async function addUpdate(issueId: string, userId: string, content: string, updateDate: string) {
  try {
    const update = await prisma.issueUpdate.create({
      data: {
        issueId,
        userId,
        content,
        updateDate,
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
      },
    });

    // Create activity record
    await prisma.issueActivity.create({
      data: {
        issueId,
        userId,
        action: "updated",
        detail: JSON.stringify({ updateId: update.id, updateDate }),
      },
    });

    return update;
  } catch (error) {
    throw new Error(`Failed to add update: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Get activities for an issue with user info
 */
export async function getIssueActivities(issueId: string) {
  try {
    return await prisma.issueActivity.findMany({
      where: { issueId },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    throw new Error(`Failed to fetch issue activities: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}
