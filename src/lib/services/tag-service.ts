import { prisma } from "@/lib/db";

/**
 * Get all tags for a workspace
 */
export async function getTags(workspaceId: string) {
  try {
    return await prisma.tag.findMany({
      where: { workspaceId },
      orderBy: { name: "asc" },
    });
  } catch (error) {
    throw new Error(`Failed to fetch tags: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Create a new tag
 */
export async function createTag(data: { workspaceId: string; name: string; color: string }) {
  try {
    return await prisma.tag.create({
      data: {
        workspaceId: data.workspaceId,
        name: data.name,
        color: data.color,
      },
    });
  } catch (error) {
    throw new Error(`Failed to create tag: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Delete a tag by ID
 */
export async function deleteTag(id: string) {
  try {
    return await prisma.tag.delete({
      where: { id },
    });
  } catch (error) {
    throw new Error(`Failed to delete tag: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}
