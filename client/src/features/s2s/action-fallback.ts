const ACTION_VERB = [
  '挥手',
  '招手',
  '点头',
  '摇头',
  '歪头',
  '眨眼',
  '眨眨',
  '飞吻',
  '比心',
  '比个心',
  '比耶',
  '比个耶',
  '鼓掌',
  '拍手',
  '摊手',
  '竖大拇指',
  '鞠躬',
  '敬礼',
  '凑近',
  '靠近',
  '后退',
  '转身',
  '抬手',
  '伸手',
  '低头',
  '抬头',
  '捂嘴',
  '摸(?:摸|头|脸|你|我)',
  '撩(?:一下)?头发',
  '亲亲',
  '吻(?:你|一下|一口)',
  '搂(?:住|着|你)',
  '抚摸',
  '触碰',
  '吐舌',
  '嘟嘴',
  '皱眉',
  '耸肩',
  '甩头',
  '挺胸',
  '抱臂',
  '做(?:个)?鬼脸',
  '叉腰',
  '伸懒腰',
  '挑眉',
  '咬唇',
  '脱(?:衣|掉|下|给|了|外套|衣服)',
  '跳(?:舞|个|给|起来|一下)',
  '转(?:个圈|一圈|身)',
  '歪歪头',
  '竖(?:个)?大拇指',
  '敬(?:个)?礼',
  '鞠(?:个)?躬',
  '抱(?:抱|住|紧|你|一下|着)',
  '亲(?:你|一下|一口|吻)',
  '拍(?:手|拍|你|一下|肩)',
  '指(?:着|向|给|你|我|镜头)',
  '笑(?:一个|一笑|给你看|起来|出声)',
  '哭(?:给你看|起来|了)',
  'wave',
  'nod',
  'wink',
  'blow\\s+a\\s+kiss',
  'make\\s+a\\s+heart',
  'applause',
  'bow',
  'lean\\s+in',
  'step\\s+back',
  'turn\\s+around',
].join('|');

const SELF_ACTION = new RegExp(
  `(?:我|让我|来|给你|为你|替你|先|这就|马上)[^，。！？；…\\n]{0,18}(${ACTION_VERB})`,
  'iu',
);

const NEGATIVE = /(不能|不要|不行|不方便|抱歉|没法|不会|别想)/u;
const CLAUSE_SPLIT = /[，。！？；…\n～~]+/u;

export function extractSpokenAction(text: string): string | null {
  for (const clause of text.split(CLAUSE_SPLIT)) {
    const normalized = clause.trim();
    if (normalized.length < 2 || NEGATIVE.test(normalized)) {
      continue;
    }
    if (!SELF_ACTION.test(normalized)) {
      continue;
    }
    const action = normalized
      .replace(/^(哎呀|哈哈|嘻嘻|嗯|好呀|当然|那|好吧|行呀)[，、\s]*/u, '')
      .replace(/[～~]+$/u, '')
      .trim();
    if (action.length < 2) {
      continue;
    }
    return action.slice(0, 40);
  }
  return null;
}
