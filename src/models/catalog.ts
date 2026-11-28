// On-device models the app can download. Whisper = speech-to-text, Qwen3 = the local agent.
// The local agent's prompt format and option names are written for Qwen3, so only Qwen3 models are listed.

export type ModelKind = 'stt' | 'llm';

export type ModelInfo = {
  id: string;
  kind: ModelKind;
  label: string;
  sizeMB: number;
  url: string;
  fileName: string;
};

const hf = (repo: string, file: string) => `https://huggingface.co/${repo}/resolve/main/${file}`;

export const MODELS: ModelInfo[] = [
  {
    id: 'whisper-tiny.en',
    kind: 'stt',
    label: 'Whisper tiny (English) · fastest',
    sizeMB: 44,
    fileName: 'ggml-tiny.en-q8_0.bin',
    url: hf('ggerganov/whisper.cpp', 'ggml-tiny.en-q8_0.bin'),
  },
  {
    id: 'whisper-base.en',
    kind: 'stt',
    label: 'Whisper base (English) · recommended',
    sizeMB: 82,
    fileName: 'ggml-base.en-q8_0.bin',
    url: hf('ggerganov/whisper.cpp', 'ggml-base.en-q8_0.bin'),
  },
  {
    id: 'whisper-small.en',
    kind: 'stt',
    label: 'Whisper small (English) · most accurate',
    sizeMB: 264,
    fileName: 'ggml-small.en-q8_0.bin',
    url: hf('ggerganov/whisper.cpp', 'ggml-small.en-q8_0.bin'),
  },
  {
    id: 'qwen3-0.6b',
    kind: 'llm',
    label: 'Qwen3 0.6B · fast',
    sizeMB: 397,
    fileName: 'Qwen3-0.6B-Q4_K_M.gguf',
    url: hf('unsloth/Qwen3-0.6B-GGUF', 'Qwen3-0.6B-Q4_K_M.gguf'),
  },
  {
    id: 'qwen3-1.7b',
    kind: 'llm',
    label: 'Qwen3 1.7B · smarter, slower',
    sizeMB: 1107,
    fileName: 'Qwen3-1.7B-Q4_K_M.gguf',
    url: hf('unsloth/Qwen3-1.7B-GGUF', 'Qwen3-1.7B-Q4_K_M.gguf'),
  },
];

export const modelById = (id: string) => MODELS.find((m) => m.id === id);
