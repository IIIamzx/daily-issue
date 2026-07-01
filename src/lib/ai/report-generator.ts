import { prisma } from "@/lib/db";
import { generateReportData } from "@/lib/services/report-service";
import { getDefaultProvider } from "@/lib/services/ai-provider-service";
import { createAdapter } from "@/lib/ai/adapter";

const SYSTEM_PROMPT =
  "你是一个团队日报生成助手。根据用户当天的 issue 进度数据，生成结构化的个人日报。日报包含：今日完成、进行中、阻塞与风险、明日计划、需要协作事项。用简洁专业的中文撰写。";

/**
 * Generate a daily report using AI
 *
 * 1. Get report data from report-service
 * 2. Get default AI provider
 * 3. If no provider, throw error
 * 4. Build system and user prompts
 * 5. Call AI adapter
 * 6. Log to AiGenerationLog
 * 7. Return the generated text
 */
export async function generateDailyReport(
  userId: string,
  date: string,
  workspaceId: string
): Promise<string> {
  // 1. Get report data
  const reportData = await generateReportData(userId, date, workspaceId);

  // 2. Get default AI provider
  const provider = await getDefaultProvider();

  // 3. If no provider, throw error with clear message
  if (!provider) {
    throw new Error(
      "未配置 AI 提供商。请在设置中配置并启用一个默认的 AI 提供商后再生成日报。"
    );
  }

  // 4. Build prompts
  const userPrompt = `请根据以下今日 issue 数据生成个人日报：

日期：${date}

## 今日完成
${JSON.stringify(reportData.completedToday, null, 2)}

## 进行中
${JSON.stringify(reportData.inProgress, null, 2)}

## 阻塞与风险
${JSON.stringify(reportData.blocked, null, 2)}

## 今日更新
${JSON.stringify(reportData.issuesWithUpdatesToday, null, 2)}

## 明日候选任务
${JSON.stringify(reportData.tomorrowCandidates, null, 2)}`;

  // 5. Call AI adapter
  const adapter = createAdapter({
    protocol: provider.protocol,
    baseUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: provider.model,
    temperature: provider.temperature,
    maxTokens: provider.maxTokens,
  });

  const startTime = Date.now();
  let generatedText: string;
  let success = true;
  let errorMsg: string | undefined;

  try {
    generatedText = await adapter.generate(userPrompt, SYSTEM_PROMPT);
  } catch (error) {
    success = false;
    errorMsg = error instanceof Error ? error.message : "Unknown error";
    throw new Error(`AI 日报生成失败: ${errorMsg}`);
  }

  const duration = Date.now() - startTime;

  // 6. Log to AiGenerationLog
  try {
    await prisma.aiGenerationLog.create({
      data: {
        providerId: provider.id,
        prompt: userPrompt,
        response: success ? generatedText : null,
        success,
        error: errorMsg,
        duration,
      },
    });
  } catch (logError) {
    // Don't fail the whole operation if logging fails
    console.error("Failed to log AI generation:", logError);
  }

  // 7. Return the generated text
  return generatedText;
}
