// One observation format for the on-device agent (ported from LocalScribe's agent-ui.js).
// The model sees the app as text sections, then either picks one option ("choose") or writes free text ("write").

export type Section = { heading: string; lines: string[]; cursor?: number };
export type Option = { name: string; description: string };

export type Observation =
  | { sections: Section[]; mode: 'choose'; options: Option[] }
  | { sections: Section[]; mode: 'write'; write: { instruction: string; initial?: string; maxTokens: number } };

export const ESCAPE = '⏎'; // shown to the model as its "end of text"; a model's text ends at the first newline

const sectionLines = (s: Section) =>
  s.cursor === undefined ? s.lines : s.lines.map((line, i) => (i === s.cursor ? '> ' : '  ') + line);

// The prompt text. For 'choose' it ends with "[" so the next token is the option name.
export function toText(obs: Observation): string {
  const out: string[] = [];
  for (const s of obs.sections) out.push(`## ${s.heading}`, ...sectionLines(s), '');
  if (obs.mode === 'choose') {
    out.push('## OPTIONS', ...obs.options.map((o) => `[${o.name}] ${o.description}`), '', '## ACTION', '[');
  } else {
    out.push('## WRITING', `${obs.write.instruction} (end with ${ESCAPE}, max ${obs.write.maxTokens} tokens)`, '');
  }
  return out.join('\n');
}
