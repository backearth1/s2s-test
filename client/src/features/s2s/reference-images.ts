import {
  S2S_REFERENCE_DEFAULT_USER_TEXT,
  S2S_REFERENCE_KIND_LABELS,
} from '@shared/api.interface';

import type { S2SReferenceImage } from './types';
import type { ViduPromptOperation } from './vidu-signaling';

export { S2S_REFERENCE_DEFAULT_USER_TEXT, S2S_REFERENCE_KIND_LABELS };

export function referenceUserText(image: S2SReferenceImage): string {
  const text = image.userText ?? S2S_REFERENCE_DEFAULT_USER_TEXT[image.kind];
  return text.trim();
}

export function referenceKindSummary(images: S2SReferenceImage[]): string {
  return images
    .map((item) => S2S_REFERENCE_KIND_LABELS[item.kind])
    .join('、');
}

export function referenceSetKey(images: S2SReferenceImage[]): string {
  return images
    .map((item) => `${item.kind}:${item.imageId}:${referenceUserText(item)}`)
    .sort()
    .join('|');
}

function sameReferenceSet(
  a: S2SReferenceImage[],
  b: S2SReferenceImage[],
): boolean {
  return referenceSetKey(a) === referenceSetKey(b);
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
    images: next.map((item) => {
      const userText = referenceUserText(item);
      return {
        image_uri: item.imageUri,
        image_id: item.imageId,
        kind: item.kind,
        ...(userText ? { user_text: userText } : {}),
      };
    }),
  };
}
