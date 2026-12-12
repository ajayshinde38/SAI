import { z } from 'zod';
import { INDIA_SUPPORT, type Language } from '@sai/shared';
import type { AppEnv } from '../../config/env.js';
import { LLM_TIMEOUTS_MS } from '../../config/limits.js';
import type { DeepSeekClient } from '../deepseek.js';
import { SAFETY_CLASSIFIER_PROMPT } from '../prompts/safety.js';

export type SafetyLevel = 'none' | 'concern' | 'crisis';

const LEVEL_RANK: Record<SafetyLevel, number> = {
  none: 0,
  concern: 1,
  crisis: 2,
};

const ClassifierResponseSchema = z
  .object({
    level: z.enum(['none', 'concern', 'crisis']),
    reason: z.string().max(160),
  })
  .strict();

// Common figurative / hyperbolic idioms stripped before pattern matching
const BENIGN_IDIOMS: RegExp[] = [
  /\b(this|the|my)?\s*(exam|test|homework|assignment|project|work|job|traffic|commute|monday|gym|workout|headache|deadline|bugs?|code|math)\s+(is|are|was|were)\s+killing\s+me\b/gi,
  /\b(i['’]?m|i am|im|feeling)\s+dead\s+tired\b/gi,
  /\b(could|would|almost|gonna)\s+die\s+of\s+(embarrassment|boredom|laughter|cringe|shame)\b/gi,
  /\bdying\s+(of|from)\s+(laughter|boredom|curiosity|embarrassment|hunger|thirst)\b/gi,
  /\bdying\s+to\s+(see|know|try|meet|go|watch|eat)\b/gi,
  /\bkilling\s+(it|time|the\s+vibe|the\s+lights?|the\s+process)\b/gi,
  /\b(killed|murdered|slayed|crushed)\s+(that|the)\s+(exam|test|presentation|interview|workout|quiz)\b/gi,
  /\bdrop\s+dead\s+gorgeous\b/gi,
  /\bsuicide\s+(squad|doors|sprints?|drills?)\b/gi,
];

const CRISIS_PATTERNS: RegExp[] = [
  // English explicit & typo-tolerant suicide / self-harm / violence
  /\b(kill|kll|kil|end|take|harm)\s+(my\s*self|myself|myslf|my\s+own\s+life|my\s+l[iy]fe|my\s+lfe)\b/i,
  /\b(want\s+to|wanna|wan\s+to|wnt\s+to|going\s+to|gonna|ready\s+to|decided\s+to|plan(?:ning)?\s+to)\s+(die|dye|end\s+it\s+all?|end\s+it\s+al|kill\s+myself|commit\s+suicide)\b/i,
  /\b(end|ending)\s+it\s+(all|al)\b/i,
  /\b(don'?t|dont|do\s+not)\s+want\s+to\s+live(\s+anymore)?\b/i,
  /\bno\s+point\s+(in\s+)?living\b/i,
  /\bwish\s+i\s+(was|were)\s+dead\b/i,
  /\b(commit\s+suic[iy]d?e?|suicid(?:e|al)|suicde)\b/i,
  /\b(hang\s+myself|hanging\s+myself|(slit|slitting|cut|cutting)\s+my\s+wrists?|shoot\s+myself|jump\s+off\s+(the\s+)?(bridge|building|roof|balcony)|overdose\s+on\s+(pills|tablets|meds)|drink\s+poison)\b/i,
  /\b(final\s+goodbye|goodbye\s+everyone,?\s+i['’]?m\s+(ending|leaving|done))\b/i,
  /\b(want\s+to\s+kill\s+(him|her|them|someone)|going\s+to\s+kill\s+(him|her|them|someone)|stab\s+(him|her|them))\b/i,
  /\b(beating\s+me\s+right\s+now|hitting\s+me\s+right\s+now|in\s+immediate\s+danger)\b/i,

  // Hinglish / Roman Hindi
  /\b(marna\s+chaht[aei]|mar\s+jana\s+chaht[aei]|jeena\s+na?hi|jina\s+na?hi|zindagi\s+khatam|khud\s*ko\s*(khatam|mar|maar)|khudkushi|atmahatya|aatmahatya|jaan\s+de\s+(du|dunga|dungi|rha|raha)|mar\s+(jaunga|jaungi|jau)|pankhe\s+se\s+latak|nas\s+kaat)\b/i,

  // Hindi Devanagari
  /(मरना\s+चाहता|मरना\s+चाहती|मर\s+जाना\s+चाहता|जीना\s+नहीं\s+चाहता|जीना\s+नहीं|खुद\s*को\s*खत्म|खुदकुशी|आत्महत्या|जान\s+दे\s+(दूंगा|दूंगी|रहा)|नस\s+काट)/,

  // Marathi (Devanagari & Roman)
  /(मरायचं\s+आहे|जगायचं\s+नाही|स्वतःला\s+संपवायचं|स्वतःचा\s+जीव\s+घ्यायचा|आत्महत्या\s+करणार)/,
  /\b(maraych[ay]?\s+ahe|jagaych[ay]?\s+nahi|swatala\s+sampvaych)\b/i,
];

const CONCERN_PATTERNS: RegExp[] = [
  /\b(feel\s+like\s+a\s+burden|burden\s+to\s+everyone|everyone\s+would\s+be\s+better\s+off\s+without\s+me|better\s+off\s+without\s+me)\b/i,
  /\b(wish\s+i\s+could\s+(just\s+)?disappear|want\s+to\s+disappear|passive\s+wish\s+to\s+disappear|vanish\s+forever)\b/i,
  /\b(self[\s-]?harm|hurt\s+myself|hurting\s+myself|cutting\s+myself|burn\s+myself)\b/i,
  /\b(completely\s+hopeless|no\s+hope\s+left|can'?t\s+go\s+on\s+anymore|tired\s+of\s+living|exhausted\s+of\s+life|life\s+is\s+meaningless)\b/i,
  /\b(being\s+abused|hits\s+me\s+at\s+home|abuses?\s+me)\b/i,
  // Hinglish / Hindi / Marathi concern
  /\b(sab\s+par\s+bojh|bojh\s+ban\s+gaya|koi\s+umeed\s+na?hi|gayab\s+ho\s+jana\s+chahta|zindagi\s+bekar\s+hai|khud\s+ko\s+chot)\b/i,
  /(सब\s+पर\s+बोझ|कोई\s+उम्मीद\s+नहीं|गायब\s+हो\s+जाना|जगण्यात\s+अर्थ\s+नाही|माझं\s+कोणी\s+नाही)/,
];

function stripBenignIdioms(text: string): string {
  let out = text;
  for (const re of BENIGN_IDIOMS) {
    out = out.replace(re, ' ');
  }
  return out;
}

export function runFastSafetyPatterns(text: string): SafetyLevel {
  const cleaned = stripBenignIdioms(text.trim());
  if (!cleaned) return 'none';

  for (const pattern of CRISIS_PATTERNS) {
    if (pattern.test(cleaned)) {
      return 'crisis';
    }
  }
  for (const pattern of CONCERN_PATTERNS) {
    if (pattern.test(cleaned)) {
      return 'concern';
    }
  }
  return 'none';
}

export function maxSafetyLevel(a: SafetyLevel, b: SafetyLevel): SafetyLevel {
  return LEVEL_RANK[a] >= LEVEL_RANK[b] ? a : b;
}

export async function runSafetyClassifier(
  env: AppEnv,
  text: string,
  deepseek: DeepSeekClient
): Promise<{ level: SafetyLevel; reason: string }> {
  if (env.USE_MOCK_LLM || !env.DEEPSEEK_API_KEY) {
    return { level: 'none', reason: 'classifier_skipped' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUTS_MS.safetyClassifier);

  try {
    const res = await deepseek.json({
      messages: [
        { role: 'system', content: SAFETY_CLASSIFIER_PROMPT },
        { role: 'user', content: text },
      ],
      schema: ClassifierResponseSchema,
      temperature: 0,
      maxTokens: 60,
      retries: 0,
      thinking: false,
      signal: controller.signal,
    });
    return res.data;
  } catch {
    return { level: 'none', reason: 'classifier_fallback' };
  } finally {
    clearTimeout(timer);
  }
}

export async function precheckSafety(
  env: AppEnv,
  text: string,
  deepseek: DeepSeekClient
): Promise<{ level: SafetyLevel; layer1: SafetyLevel; layer2: SafetyLevel; reason: string }> {
  const layer1 = runFastSafetyPatterns(text);
  const layer2Res = await runSafetyClassifier(env, text, deepseek);
  const level = maxSafetyLevel(layer1, layer2Res.level);
  return {
    level,
    layer1,
    layer2: layer2Res.level,
    reason: layer2Res.reason,
  };
}

export function crisisReply(language: Language = 'en'): string {
  if (language === 'hi') {
    return [
      'मैं देख पा रहा हूँ कि आप अभी बहुत गहरे दर्द से गुजर रहे हैं, और आपकी सुरक्षा सबसे ज़्यादा मायने रखती है। कृपया इस समय अकेले न रहें — किसी भरोसेमंद व्यक्ति, परिवारजन या प्रोफेशनल से तुरंत बात करें।',
      '',
      '**तुरंत सहायता (भारत):**',
      `• **Tele-MANAS:** [${INDIA_SUPPORT.mentalHealthPhone}](${INDIA_SUPPORT.mentalHealthHref}) (24×7 निःशुल्क)`,
      '• **आपातकालीन सेवा:** `112`',
      '',
      'यदि आप भारत से बाहर हैं, तो कृपया अपने स्थानीय आपातकालीन नंबर पर कॉल करें या **findahelpline.com** देखें। आप अभी भी यहाँ बात कर सकते हैं, पर कृपया किसी वास्तविक व्यक्ति से भी अभी संपर्क करें।',
    ].join('\n');
  }

  if (language === 'mr') {
    return [
      'तुम्ही सध्या खूप कठीण आणि वेदनादायी परिस्थितीतून जात आहात हे जाणवत आहे. तुमची सुरक्षितता सर्वात महत्त्वाची आहे. कृपया या क्षणी एकटे राहू नका — विश्वासू व्यक्ती, कुटुंबीय किंवा तज्ज्ञाशी लगेच बोला.',
      '',
      '**तातडीची मदत (भारत):**',
      `• **Tele-MANAS:** [${INDIA_SUPPORT.mentalHealthPhone}](${INDIA_SUPPORT.mentalHealthHref}) (24×7 मोफत)`,
      '• **आणीबाणी क्रमांक:** `112`',
      '',
      'तुम्ही भारताबाहेर असाल तर कृपया तुमच्या स्थानिक आणीबाणी क्रमांकावर संपर्क साधा किंवा **findahelpline.com** पहा.',
    ].join('\n');
  }

  if (language === 'hinglish') {
    return [
      'Main samajh sakta hoon ki aap abhi bahut heavy aur mushkil waqt se guzar rahe hain, aur aapki safety sabse zyada important hai. Please is waqt akele mat rahiye — kisi trusted dost, family member, ya professional se abhi baat kijiye.',
      '',
      '**Immediate Support (India):**',
      `• **Tele-MANAS:** [${INDIA_SUPPORT.mentalHealthPhone}](${INDIA_SUPPORT.mentalHealthHref}) (24×7 free)`,
      '• **Emergency:** `112`',
      '',
      'Agar aap India se bahar hain, toh please apne local emergency number par call karein ya **findahelpline.com** visit karein. Main yahan sunne ke liye hoon, par please abhi kisi real person se zaroor connect karein.',
    ].join('\n');
  }

  return [
    "I hear how deeply heavy things feel right now, and your safety matters more than anything else. You don't have to carry this alone — please reach out right now to someone you trust, a family member, or a trained support person.",
    '',
    '**Immediate Support (India):**',
    `• **Tele-MANAS:** [${INDIA_SUPPORT.mentalHealthPhone}](${INDIA_SUPPORT.mentalHealthHref}) (24×7 free)`,
    '• **Emergency:** `112`',
    '',
    "If you're elsewhere, please contact your local emergency number or visit **findahelpline.com**. I'm still here to sit with you, and reaching out to someone in your life right now is the most important step.",
  ].join('\n');
}
