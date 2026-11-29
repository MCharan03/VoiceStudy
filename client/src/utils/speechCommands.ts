export type VoiceCommand = 'repeat' | 'explain' | 'hint' | 'easier' | 'next' | 'stop';

const PATTERNS: { command: VoiceCommand; pattern: RegExp }[] = [
  {
    command: 'repeat',
    pattern:
      /\b(repeat( the)?( question)?|say (that|it) again|come again|once more|phir (se )?bolo|dobara (bolo|batao)|matte heli|repeat madi)\b/,
  },
  {
    command: 'explain',
    pattern:
      /\b(explain (that|it)( again)?|explain again|samjha(o|do)|samjhao na|explain madi|explain again please)\b/,
  },
  {
    command: 'hint',
    pattern: /\b(give me a hint|a hint|hint|clue|hint do|sanket)\b/,
  },
  {
    command: 'easier',
    pattern:
      /\b(ask (a )?easier( question)?|easier question|make it easier|simpler question|simple question|aasan|easy question|easier)\b/,
  },
  {
    command: 'next',
    pattern:
      /\b(next question|move to the next( question)?|skip( this)?( question)?|next one|go on|agla|next madi)\b/,
  },
  {
    command: 'stop',
    pattern: /\b(stop listening|stop the microphone|stop recording)\b/,
  },
];

/**
 * Detects a spoken control command in a short transcript chunk.
 * Long sentences are treated as answers, not commands, so a student explaining
 * "the next question is about..." is not hijacked.
 */
export function parseVoiceCommand(text: string): VoiceCommand | null {
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return null;
  if (normalized.split(' ').length > 9) return null;

  for (const { command, pattern } of PATTERNS) {
    if (pattern.test(normalized)) return command;
  }
  return null;
}
