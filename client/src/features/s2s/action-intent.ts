interface ActionIntentRule {
  pattern: RegExp;
  description: string;
}

const ACTION_INTENT_RULES: ActionIntentRule[] = [
  {
    pattern:
      /(?:把|将)?(?:衣(?:服)?|外套|上衣|衬衫)(?:脱|拖)(?:掉|下|了|光|一半|下来)?/u,
    description: '抬手慢慢解开外套，把衣服脱下来',
  },
  {
    pattern: /(?:脱|拖)(?:衣(?:服)?|外套|上衣|衬衫)/u,
    description: '抬手慢慢解开外套，把衣服脱下来',
  },
  {
    pattern: /(?:脱|拖)(?:掉|下|了|光|下来)/u,
    description: '抬手慢慢解开外套，把衣服脱下来',
  },
  {
    pattern: /继续(?:脱|拖)/u,
    description: '继续慢慢脱下外套，动作放轻一点',
  },
  {
    pattern: /(?:凑近|靠近|贴近|过来)/u,
    description: '身体微微前倾，慢慢凑近镜头',
  },
  {
    pattern: /(?:拥抱|抱抱|抱一下|抱住)/u,
    description: '张开双臂，做出拥抱的姿势',
  },
  {
    pattern: /(?:亲亲|亲吻|吻|么么哒)/u,
    description: '朝镜头送出一个飞吻，再眨眨眼',
  },
  {
    pattern: /(?:挥手|招手|打招呼)/u,
    description: '抬起手朝镜头挥挥手',
  },
  {
    pattern: /(?:点头|点点头)/u,
    description: '对着镜头轻轻点头',
  },
  {
    pattern: /(?:摇头|摇摇头)/u,
    description: '对着镜头轻轻摇了摇头',
  },
  {
    pattern: /(?:比心|比个心)/u,
    description: '双手在胸前比出一个心形',
  },
  {
    pattern: /(?:鼓掌|拍手)/u,
    description: '抬起双手轻轻鼓掌',
  },
  {
    pattern: /(?:跳舞|跳个舞|跳一下)/u,
    description: '在镜头前轻轻摆动身体，跳一小段舞',
  },
  {
    pattern: /(?:转身|转过去|转个圈)/u,
    description: '侧过身，慢慢转一圈再转回来',
  },
  {
    pattern: /(?:撩|拨)(?:一下)?头发/u,
    description: '抬手把耳边的头发轻轻撩到耳后',
  },
  {
    pattern: /(?:嘟嘴|撅嘴)/u,
    description: '对着镜头嘟起嘴，露出撒娇的表情',
  },
  {
    pattern: /(?:微笑|笑一个|笑一下)/u,
    description: '对着镜头露出一个温柔的笑',
  },
];

const NEGATIVE_INTENT =
  /(不要|别|不用|不想|不可以|不能|停止|住手|不许)/u;

export function detectActionIntent(text: string): string | null {
  const normalized = text.trim();
  if (!normalized || NEGATIVE_INTENT.test(normalized)) {
    return null;
  }
  for (const rule of ACTION_INTENT_RULES) {
    if (rule.pattern.test(normalized)) {
      return rule.description;
    }
  }
  return null;
}
