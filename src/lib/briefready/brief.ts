import type { ClientBrief } from './schemas';

/**
 * Pure, browser-safe plain-text formatter for copying an edited or generated brief.
 * Preserves exact section structure, quotes, and "To be confirmed" markers.
 */
export function renderBriefText(brief: ClientBrief): string {
  return brief.sections
    .map((section) => {
      const lines = section.lines.map((line) => `- ${line.text}`).join('\n');
      return lines ? `${section.title}\n${lines}` : section.title;
    })
    .join('\n\n');
}
