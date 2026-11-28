import { initLlama, type LlamaContext } from 'llama.rn';

import { toText, type Observation } from '@/agent/observation';

// The on-device model (Qwen3 via llama.cpp). Two calls, as in LocalScribe:
//  - choose: one option name, constrained by a grammar, with the probability of each option
//  - write:  a short line of free text

// Qwen3 chat format with thinking switched off (an empty think block).
const chatPrompt = (system: string, user: string, assistantStart = '') =>
  `<|im_start|>system\n${system}<|im_end|>\n<|im_start|>user\n${user}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n${assistantStart}`;

export type Choice = { name: string; probs: Record<string, number>; ms: number };

export class LocalLlm {
  private constructor(private ctx: LlamaContext) {}

  static async load(modelPath: string): Promise<LocalLlm> {
    const ctx = await initLlama({
      model: modelPath,
      n_ctx: 4096,
      n_gpu_layers: 99, // Metal
      flash_attn_type: 'auto',
      // 8-bit context cache: half the memory of the default.
      cache_type_k: 'q8_0',
      cache_type_v: 'q8_0',
    });
    return new LocalLlm(ctx);
  }

  // Picks the most probable option. The grammar limits the first token to the start of an option name;
  // post-sampling probabilities give the distribution over just those options. An option whose name is
  // several tokens shares the probability of its first token with any other option starting the same way.
  async choose(system: string, obs: Observation): Promise<Choice> {
    if (obs.mode !== 'choose') throw new Error('choose() needs a choose observation');
    const text = toText(obs);
    const user = text.slice(0, text.lastIndexOf('[')).trimEnd(); // the trailing "[" moves into the reply
    const names = obs.options.map((o) => o.name);
    const startedAt = Date.now();
    const res = await this.ctx.completion({
      prompt: chatPrompt(system, user, '['),
      n_predict: 1,
      grammar: `root ::= ${names.map((n) => JSON.stringify(n)).join(' | ')}`,
      temperature: 1,
      top_k: 0,
      top_p: 1,
      min_p: 0,
      n_probs: names.length,
      post_sampling_probs: true,
    });

    const probs: Record<string, number> = Object.fromEntries(names.map((n) => [n, 0]));
    for (const item of res.completion_probabilities?.[0]?.probs ?? []) {
      const tok = item.tok_str.trim();
      if (!tok) continue;
      const matching = names.filter((n) => n.startsWith(tok));
      for (const n of matching) probs[n] += item.prob / matching.length;
    }
    let name = names.reduce((best, n) => (probs[n] > probs[best] ? n : best), names[0]);
    if (probs[name] === 0) name = names.find((n) => n.startsWith(res.text.trim())) ?? names[names.length - 1];
    return { name, probs, ms: Date.now() - startedAt };
  }

  // Free text; ends at the first newline or the token limit. The reply opens with a quote mark so the
  // model writes just the text, and the closing quote ends it.
  async write(system: string, obs: Observation): Promise<string> {
    if (obs.mode !== 'write') throw new Error('write() needs a write observation');
    const res = await this.ctx.completion({
      prompt: chatPrompt(system, toText(obs).trimEnd(), '"'),
      n_predict: obs.write.maxTokens,
      stop: ['"', '\n', '<|im_end|>'],
      temperature: 0.2,
    });
    return res.text.trim();
  }

  // A plain one-off answer (used for ride titles).
  async ask(system: string, user: string, maxTokens: number): Promise<string> {
    const res = await this.ctx.completion({
      prompt: chatPrompt(system, user),
      n_predict: maxTokens,
      stop: ['\n', '<|im_end|>'],
      temperature: 0.3,
    });
    return res.text.trim();
  }

  stop(): Promise<void> {
    return this.ctx.stopCompletion();
  }

  release(): Promise<void> {
    return this.ctx.release();
  }
}
