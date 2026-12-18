import type { S2SReferenceImage, S2SReferenceKind } from './types';
import type { ViduPromptOperation } from './vidu-signaling';

export const S2S_REFERENCE_KIND_LABELS: Record<S2SReferenceKind, string> = {
  garment: '衣服',
  object: '手持物品',
  background: '背景',
};

export function referenceKindSummary(images: S2SReferenceImage[]): string {
  return images
    .map((item) => S2S_REFERENCE_KIND_LABELS[item.kind])
    .join('、');
}

function sameReferenceSet(
  a: S2SReferenceImage[],
  b: S2SReferenceImage[],
): boolean {
  const aKeys = a
    .map((item) => `${item.kind}:${item.imageId}`)
    .sort()
    .join('|');
  const bKeys = b
    .map((item) => `${item.kind}:${item.imageId}`)
    .sort()
    .join('|');
  return aKeys === bKeys;
}

export function buildReferenceOperation(
  next: S2SReferenceImage[],
  previous: S2SReferenceImage[],
): ViduPromptOperation | null {
  if (sameReferenceSet(next, previous)) {
    return null;
  }
  if (next.length === 0) {
    if (previous.length === 0) {
      return null;
    }
    return {
      op_type: 'remove',
      images: previous.map((item) => ({ image_id: item.imageId })),
    };
  }
  return {
    op_type: 'switch',
    images: next.map((item) => ({
      image_uri: item.imageUri,
      image_id: item.imageId,
      kind: item.kind,
    })),
  };
}
