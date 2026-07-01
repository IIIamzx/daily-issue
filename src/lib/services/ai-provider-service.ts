import { prisma } from "@/lib/db";

/**
 * Mask an API key, showing only the last 4 characters
 * e.g., "sk-abc123456789" -> "sk-****6789"
 */
function maskApiKey(apiKey: string): string {
  if (!apiKey || apiKey.length <= 4) {
    return "****";
  }
  const prefix = apiKey.slice(0, Math.max(0, apiKey.length - 4));
  const suffix = apiKey.slice(-4);
  // Preserve the key prefix style (e.g., "sk-") but mask the middle
  const prefixToKeep = prefix.length > 4 ? prefix.slice(0, 3) : "";
  return `${prefixToKeep}****${suffix}`;
}

/**
 * Get all AI providers with masked API keys
 */
export async function getProviders(tenantId?: string) {
  try {
    const where: Record<string, unknown> = {};
    if (tenantId) {
      where.tenantId = tenantId;
    }

    const providers = await prisma.aiProvider.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return providers.map((p: typeof providers[number]) => ({
      ...p,
      apiKey: maskApiKey(p.apiKey),
    }));
  } catch (error) {
    throw new Error(`Failed to fetch providers: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Get a single AI provider by ID (full data including API key - server-side only)
 */
export async function getProviderById(id: string) {
  try {
    const provider = await prisma.aiProvider.findUnique({
      where: { id },
    });

    if (!provider) {
      throw new Error(`AI provider not found: ${id}`);
    }

    return provider;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("AI provider not found")) {
      throw error;
    }
    throw new Error(`Failed to fetch provider: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Get the default enabled AI provider
 */
export async function getDefaultProvider() {
  try {
    const provider = await prisma.aiProvider.findFirst({
      where: {
        isDefault: true,
        enabled: true,
      },
    });

    return provider;
  } catch (error) {
    throw new Error(`Failed to fetch default provider: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Create a new AI provider
 */
export async function createProvider(data: {
  tenantId?: string;
  name: string;
  protocol: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
  isDefault?: boolean;
  enabled?: boolean;
}) {
  try {
    // If this is set as default, unset any existing default
    if (data.isDefault) {
      await prisma.aiProvider.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }

    return await prisma.aiProvider.create({
      data: {
        tenantId: data.tenantId || "default",
        name: data.name,
        protocol: data.protocol,
        baseUrl: data.baseUrl,
        apiKey: data.apiKey,
        model: data.model,
        temperature: data.temperature ?? 0.7,
        maxTokens: data.maxTokens ?? 4096,
        isDefault: data.isDefault ?? false,
        enabled: data.enabled ?? true,
      },
    });
  } catch (error) {
    throw new Error(`Failed to create provider: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Update an AI provider
 */
export async function updateProvider(
  id: string,
  data: Partial<{
    name: string;
    protocol: string;
    baseUrl: string;
    apiKey: string;
    model: string;
    temperature: number;
    maxTokens: number;
    isDefault: boolean;
    enabled: boolean;
  }>
) {
  try {
    // If setting as default, unset any existing default
    if (data.isDefault) {
      await prisma.aiProvider.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }

    return await prisma.aiProvider.update({
      where: { id },
      data,
    });
  } catch (error) {
    throw new Error(`Failed to update provider: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Delete an AI provider
 */
export async function deleteProvider(id: string) {
  try {
    return await prisma.aiProvider.delete({
      where: { id },
    });
  } catch (error) {
    throw new Error(`Failed to delete provider: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Test AI provider connection by sending a simple "Hello" prompt
 */
export async function testProviderConnection(id: string): Promise<{
  success: boolean;
  error?: string;
  response?: string;
}> {
  try {
    const provider = await getProviderById(id);

    // Dynamically import the adapter to avoid circular dependencies
    const { createAdapter } = await import("@/lib/ai/adapter");

    const adapter = createAdapter({
      protocol: provider.protocol,
      baseUrl: provider.baseUrl,
      apiKey: provider.apiKey,
      model: provider.model,
      temperature: provider.temperature,
      maxTokens: provider.maxTokens,
    });

    const startTime = Date.now();
    let response: string;
    let success = true;
    let errorMsg: string | undefined;

    try {
      response = await adapter.generate("Hello, please respond with 'OK' to confirm connectivity.");
    } catch (genError) {
      success = false;
      errorMsg = genError instanceof Error ? genError.message : "Unknown error";
      response = "";
    }

    const duration = Date.now() - startTime;

    // Log the test
    await prisma.aiGenerationLog.create({
      data: {
        providerId: id,
        prompt: "Hello, please respond with 'OK' to confirm connectivity.",
        response: success ? response : null,
        success,
        error: errorMsg,
        duration,
      },
    });

    if (!success) {
      return { success: false, error: errorMsg };
    }

    return { success: true, response };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
