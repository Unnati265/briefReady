export type PushbackTone = 'warm' | 'clear' | 'executive';

export interface ScopePushbackDraft {
  tone: PushbackTone;
  extraDaysMin: number;
  extraDaysMax: number;
  replyText: string;
}

export function buildScopePushbackDraft(params: {
  addedItems: string[];
  frozenHash: string;
  tone: PushbackTone;
}): ScopePushbackDraft {
  const { addedItems, frozenHash, tone } = params;
  const cleanAdded = addedItems.filter(Boolean);
  const count = Math.max(1, cleanAdded.length);
  const extraDaysMin = count * 2;
  const extraDaysMax = count * 4;
  const hashShort = frozenHash ? frozenHash.slice(0, 10) : 'LOCKED';
  const bulletList = cleanAdded.map((item) => `• ${item}`).join('\n');

  if (tone === 'warm') {
    return {
      tone,
      extraDaysMin,
      extraDaysMax,
      replyText:
        `Hey! Really like these new ideas:\n${bulletList}\n\n` +
        `Quick heads-up so our timeline stays smooth: our approved Phase 1 brief (ref ${hashShort}) didn't include these yet, and adding them takes roughly +${extraDaysMin}–${extraDaysMax} extra days.\n\n` +
        `Two easy options:\n` +
        `A) Launch Phase 1 on schedule, then ship these as a fast Phase 2 add-on.\n` +
        `B) Include them now and adjust our target delivery by +${extraDaysMin}–${extraDaysMax} days.\n\n` +
        `Which option works better for you?`,
    };
  }

  if (tone === 'executive') {
    return {
      tone,
      extraDaysMin,
      extraDaysMax,
      replyText:
        `Scope Change Notice (Baseline ${hashShort})\n\n` +
        `New requested items outside the frozen brief:\n${bulletList}\n\n` +
        `Impact: +${extraDaysMin}–${extraDaysMax} engineering days.\n` +
        `Recommendation: Keep Phase 1 locked for on-time launch and schedule these items as Change Order #1 (Phase 2). Confirm A (Phase 2) or B (Extend Phase 1).`,
    };
  }

  return {
    tone,
    extraDaysMin,
    extraDaysMax,
    replyText:
      `Thanks for sharing these additions:\n${bulletList}\n\n` +
      `To protect our delivery date, note that these weren't part of our locked brief (${hashShort}). Adding them adds ~${extraDaysMin}–${extraDaysMax} days of work.\n\n` +
      `Reply A to keep Phase 1 on time and queue these for Phase 2, or B to add them now as a scope update.`,
  };
}
