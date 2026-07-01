/**
 * Unified AI adapter for multiple providers
 */

export interface AiAdapter {
  generate(prompt: string, systemPrompt?: string): Promise<string>;
}

interface ProviderConfig {
  protocol: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

/**
 * Create an AI adapter based on the provider protocol
 */
export function createAdapter(provider: ProviderConfig): AiAdapter {
  switch (provider.protocol) {
    case "openai":
      return createOpenAiAdapter(provider);
    case "anthropic":
      return createAnthropicAdapter(provider);
    default:
      throw new Error(`Unsupported AI protocol: ${provider.protocol}. Supported protocols: openai, anthropic`);
  }
}

/**
 * OpenAI-compatible adapter (works with OpenAI, Azure OpenAI, and compatible APIs)
 */
function createOpenAiAdapter(provider: ProviderConfig): AiAdapter {
  return {
    async generate(prompt: string, systemPrompt?: string): Promise<string> {
      const messages: Array<{ role: string; content: string }> = [];

      if (systemPrompt) {
        messages.push({ role: "system", content: systemPrompt });
      }
      messages.push({ role: "user", content: prompt });

      const url = `${provider.baseUrl.replace(/\/+$/, "")}/chat/completions`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify({
          model: provider.model,
          messages,
          temperature: provider.temperature,
          max_tokens: provider.maxTokens,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "Unable to read error body");
        throw new Error(
          `OpenAI API error: ${response.status} ${response.statusText} - ${errorBody}`
        );
      }

      const data = await response.json();

      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error("Unexpected OpenAI API response format: missing choices[0].message");
      }

      return data.choices[0].message.content as string;
    },
  };
}

/**
 * Anthropic-compatible adapter
 */
function createAnthropicAdapter(provider: ProviderConfig): AiAdapter {
  return {
    async generate(prompt: string, systemPrompt?: string): Promise<string> {
      const url = `${provider.baseUrl.replace(/\/+$/, "")}/messages`;

      const body: Record<string, unknown> = {
        model: provider.model,
        max_tokens: provider.maxTokens,
        temperature: provider.temperature,
        messages: [
          { role: "user", content: prompt },
        ],
      };

      if (systemPrompt) {
        body.system = systemPrompt;
      }

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": provider.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => "Unable to read error body");
        throw new Error(
          `Anthropic API error: ${response.status} ${response.statusText} - ${errorBody}`
        );
      }

      const data = await response.json();

      if (!data.content || !data.content[0] || data.content[0].type !== "text") {
        throw new Error("Unexpected Anthropic API response format: missing content[0].text");
      }

      return data.content[0].text as string;
    },
  };
}
