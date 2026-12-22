import type {
  ConfirmedItem,
  DeliverableItem,
  MissingItem,
  UnclearItem,
} from './schemas';

/**
 * Builds the deliverables checklist from verified templates ONLY for items
 * the client actually asked for (`confirmed`), plus `to_be_confirmed` entries
 * for undecided/missing areas. Never adds unrequested features.
 */
export function buildDeliverables(
  confirmed: ConfirmedItem[],
  unclear: UnclearItem[],
  missing: MissingItem[]
): DeliverableItem[] {
  const deliverables: DeliverableItem[] = [];
  const seenLabels = new Set<string>();

  for (const item of confirmed) {
    let label: string | null = null;
    if (item.category === 'deliverable') {
      label = `Core deliverable: "${item.evidence.quote}"`;
    } else if (item.category === 'feature') {
      label = `Requested feature: "${item.evidence.quote}"`;
    } else if (item.category === 'platform') {
      label = `Target platform: "${item.evidence.quote}"`;
    } else if (item.category === 'design') {
      label = `Design specification: "${item.evidence.quote}"`;
    }

    if (!label) continue;
    const norm = label.toLowerCase();
    if (seenLabels.has(norm)) continue;
    seenLabels.add(norm);

    deliverables.push({
      id: `deliv-${deliverables.length + 1}`,
      label,
      state: 'to_produce',
      sourceIds: [item.id],
    });
  }

  for (const item of unclear) {
    if (
      item.category === 'deliverable' ||
      item.category === 'feature' ||
      item.category === 'design' ||
      item.category === 'platform'
    ) {
      deliverables.push({
        id: `deliv-${deliverables.length + 1}`,
        label: `Clarify "${item.evidence.quote}" before scoping`,
        state: 'to_be_confirmed',
        sourceIds: [item.id],
      });
    }
  }

  for (const item of missing) {
    if (
      item.field === 'pages' ||
      item.field === 'features' ||
      item.field === 'content_owner' ||
      item.field === 'brand_assets' ||
      item.field === 'core_flows' ||
      item.field === 'usage_formats'
    ) {
      deliverables.push({
        id: `deliv-${deliverables.length + 1}`,
        label: `${item.label} (To be confirmed)`,
        state: 'to_be_confirmed',
        sourceIds: [item.id],
      });
    }
  }

  return deliverables;
}
