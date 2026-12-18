import type { S2SReferenceImage, S2SReferenceKind } from './types';
import type { ViduPromptOperation } from './vidu-signaling';

export const S2S_REFERENCE_KIND_LABELS: Record<S2SReferenceKind, string> = {
  garment: '衣服',
  object: '手持物品',
  background: '背景',
};

export const S2S_REFERENCE_DEFAULT_USER_TEXT: Record<
  S2SReferenceKind,
  string
> = {
  garment: '换上参考图中的服装',
  object: '拿起并展示参考图中的物品',
  background: '把背景换成参考图中的背景',
};

export function referenceUserText(image: S2SReferenceImage): string {
  const text = image.userText ?? S2S_REFERENCE_DEFAULT_USER_TEXT[image.kind];
  return text.trim();
}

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
    .map((item) => `${item.kind}:${item.imageId}:${referenceUserText(item)}`)
    .sort()
    .join('|');
  const bKeys = b
    .map((item) => `${item.kind}:${item.imageId}:${referenceUserText(item)}`)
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
