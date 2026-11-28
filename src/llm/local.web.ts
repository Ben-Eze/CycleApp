import type { Observation } from '@/agent/observation';

// Web preview: the on-device model runs in the iOS app only. Same shape as local.ts.
export type Choice = { name: string; probs: Record<string, number>; ms: number };

export class LocalLlm {
  static async load(_modelPath: string): Promise<LocalLlm> {
    throw new Error('the on-device model runs in the iOS app only');
  }
  async choose(_system: string, _obs: Observation): Promise<Choice> {
    throw new Error('unavailable on web');
  }
  async write(_system: string, _obs: Observation): Promise<string> {
    throw new Error('unavailable on web');
  }
  async ask(_system: string, _user: string, _maxTokens: number): Promise<string> {
    throw new Error('unavailable on web');
  }
  async stop() {}
  async release() {}
}
