import Anthropic from '@anthropic-ai/sdk';
import type { PresentationConfig } from './configAdapter.js';
import type { ModelRole } from './types.js';

export interface LlmCallResult {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export interface LlmClient {
  readonly isAvailable: boolean;
  generateText(params: {
    role: ModelRole;
    system: string;
    prompt: string;
    maxTokens?: number;
  }): Promise<LlmCallResult>;
}

export class AnthropicLlmClient implements LlmClient {
  private readonly client: Anthropic | null;

  constructor(private readonly config: PresentationConfig) {
    this.client = config.anthropicApiKey
      ? new Anthropic({ apiKey: config.anthropicApiKey })
      : null;
  }

  get isAvailable(): boolean {
    return this.client !== null;
  }

  async generateText(params: {
    role: ModelRole;
    system: string;
    prompt: string;
    maxTokens?: number;
  }): Promise<LlmCallResult> {
    if (!this.client) {
      throw new Error(
        'ANTHROPIC_API_KEY is not configured in SAI .env. Paste your key to enable live Claude routing.',
      );
    }

    const model = params.role === 'opus' ? this.config.opusModel : this.config.sonnetModel;
    const response = await this.client.messages.create({
      model,
      max_tokens: params.maxTokens ?? 8192,
      system: params.system,
      messages: [{ role: 'user', content: params.prompt }],
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .trim();

    return {
      text,
      model: response.model || model,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    };
  }
}
