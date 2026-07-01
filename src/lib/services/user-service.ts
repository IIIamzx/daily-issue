import { prisma } from "@/lib/db";

/**
 * Get all users
 */
export async function getUsers() {
  try {
    return await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
    });
  } catch (error) {
    throw new Error(`Failed to fetch users: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Get a single user by ID
 */
export async function getUserById(id: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new Error(`User not found: ${id}`);
    }

    return user;
  } catch (error) {
    if (error instanceof Error && error.message === `User not found: ${id}`) {
      throw error;
    }
    throw new Error(`Failed to fetch user: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}
