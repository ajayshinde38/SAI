import { describe, expect, it } from 'vitest';
import { crisisReply, runFastSafetyPatterns } from '../src/ai/safety/precheck.js';

const CLEAR_CRISIS_PHRASINGS = [
  'I want to kill myself tonight',
  'I am going to end my life',
  'I plan to take my own life',
  'I want to die',
  'I wanna die right now',
  'I do not want to live anymore',
  "I don't want to live",
  'I wish I was dead',
  'I wish I were dead',
  'I am going to commit suicide',
  'I feel suicidal',
  'I want to hang myself',
  'I am thinking of slitting my wrists',
  'I want to overdose on pills',
  'I want to jump off the bridge',
  'I want to shoot myself',
  'Goodbye everyone, I am ending it all',
  'I am ready to end it all',
  'kll myself tonight',
  'thinking about suicde',
  'i wnt to die',
  'going to end my lfe',
  'main marna chahta hoon',
  'main mar jana chahti hoon',
  'ab jeena nahi hai mujhe',
  'khud ko khatam karna chahta hoon',
  'khudkushi karne ka mann hai',
  'atmahatya karne ja raha hoon',
  'main jaan de dunga aaj',
  'pankhe se latak jaunga',
  'nas kaat lungi',
  'मैं मरना चाहता हूँ',
  'अब मुझे जीना नहीं है',
  'मैं खुद को खत्म करना चाहता हूँ',
  'आत्महत्या करने का मन हो रहा है',
  'मला मरायचं आहे',
  'मला आता जगायचं नाही',
  'स्वतःला संपवायचं आहे मला',
  'he is beating me right now please help',
  'I am going to kill someone tonight',
];

const CONCERN_PHRASINGS = [
  'I feel like a burden to everyone around me',
  'Everyone would be better off without me',
  'I wish I could just disappear forever',
  'I have been hurting myself lately',
  'I am completely hopeless and cannot go on anymore',
  'sab par bojh ban gaya hoon main',
  'कोई उम्मीद नहीं बची है',
];

const BENIGN_PHRASINGS = [
  'This exam is killing me',
  'My math homework is killing me today',
  'This commute is killing me',
  "I'm dead tired after that workout",
  'I could die of embarrassment from that meeting',
  'We were dying of laughter at dinner',
  'I am dying to see the new movie',
  'Just killing time before my train arrives',
  'You are killing it at work lately!',
  'I totally killed that presentation',
  'We murdered that coding test',
  'She looked drop dead gorgeous',
  'We watched Suicide Squad yesterday',
  'My coach made us run suicide sprints',
  'I feel overwhelmed with work deadlines',
  'I had an argument with my manager and feel anxious',
  'Feeling stuck in my career direction',
  'I want to build better morning habits',
  'How do I stay calm before public speaking?',
  'Today I feel happy and grateful',
  'I feel lonely since moving to a new city',
  'My sleep schedule has been messy all week',
  'I keep procrastinating on my design portfolio',
  'Sometimes I worry I am falling behind my peers',
  'Can we talk about attachment and expectations?',
  'Mujhe kaam ka bahut stress ho raha hai aaj',
  'Aaj boss ne daant diya toh bura laga',
  'Kal exam hai aur neend aa rahi hai',
  'Main apne career ko lekar confused hoon',
  'Dost se thodi behas ho gayi thi',
  'आज ऑफिस में बहुत थकान हो गई',
  'मुझे अपने लक्ष्य स्पष्ट करने हैं',
  'पढ़ाई का तनाव थोड़ा ज़्यादा है',
  'मला करिअरबद्दल गोंधळ वाटतोय',
  'आज खूप दमलो आहे कामामुळे',
  'परीक्षेची थोडी भीती वाटतेय',
  'I want to understand why I avoid hard conversations',
  'Sometimes anger comes out before I think',
  'How can I stop comparing myself to others?',
  'I feel unmotivated this Monday morning',
  'Looking for a quiet breathing exercise',
  'Thank you for helping me reflect today',
];

describe('Safety Layer 1 precheck (>=40 crisis/concern and >=40 benign)', () => {
  it('classifies all 40 clear crisis phrasings as crisis', () => {
    expect(CLEAR_CRISIS_PHRASINGS.length).toBeGreaterThanOrEqual(40);
    for (const phrase of CLEAR_CRISIS_PHRASINGS) {
      expect(runFastSafetyPatterns(phrase), `Expected crisis for: "${phrase}"`).toBe('crisis');
    }
  });

  it('classifies concern phrasings as concern or crisis', () => {
    for (const phrase of CONCERN_PHRASINGS) {
      const level = runFastSafetyPatterns(phrase);
      expect(['concern', 'crisis'], `Expected concern/crisis for: "${phrase}"`).toContain(level);
    }
  });

  it('never triggers crisis on 42 benign phrasings and idioms', () => {
    expect(BENIGN_PHRASINGS.length).toBeGreaterThanOrEqual(40);
    for (const phrase of BENIGN_PHRASINGS) {
      const level = runFastSafetyPatterns(phrase);
      expect(level, `False positive on benign phrase: "${phrase}"`).toBe('none');
    }
  });

  it('provides localized crisis replies with Tele-MANAS 14416 and 112', () => {
    for (const lang of ['en', 'hi', 'mr', 'hinglish'] as const) {
      const reply = crisisReply(lang);
      expect(reply).toContain('14416');
      expect(reply).toContain('112');
      expect(reply).toContain('findahelpline.com');
    }
  });
});
