// Pure, deterministic multilingual parser for English, Hindi/Hinglish, and Kannada/Kanglish.
// Zero side effects, zero external dependencies.

const DEVANAGARI_DIGITS = '०१२३४५६७८९';
const KANNADA_DIGITS = '೦೧೨೩೪೫೬೭೮೯';

const UNIT_MAP = {
  zero: 0, shunya: 0, 'शून्य': 0, sonne: 0, 'ಸೊನ್ನೆ': 0,
  one: 1, ek: 1, 'एक': 1, ondu: 1, 'ಒಂದು': 1,
  two: 2, do: 2, 'दो': 2, eradu: 2, 'ಎರಡು': 2,
  three: 3, teen: 3, 'तीन': 3, mooru: 3, muru: 3, 'ಮೂರು': 3,
  four: 4, char: 4, chaar: 4, 'चार': 4, naalku: 4, nalku: 4, 'ನಾಲ್ಕು': 4,
  five: 5, paanch: 5, panch: 5, 'पांच': 5, 'पाँच': 5, aidu: 5, 'ಐದು': 5,
  six: 6, chhe: 6, che: 6, 'छह': 6, 'छे': 6, aaru: 6, 'ಆರು': 6,
  seven: 7, saat: 7, sat: 7, 'सात': 7, elu: 7, yelu: 7, 'ಏಳು': 7,
  eight: 8, aath: 8, ath: 8, 'आठ': 8, entu: 8, 'ಎಂಟು': 8,
  nine: 9, nau: 9, 'नौ': 9, ombattu: 9, 'ಒಂಬತ್ತು': 9,
  ten: 10, das: 10, 'दस': 10, hattu: 10, 'ಹತ್ತು': 10,
  eleven: 11, gyarah: 11, 'ग्यारह': 11, hannondu: 11, 'ಹನ್ನೊಂದು': 11,
  twelve: 12, barah: 12, 'बारह': 12, hanneradu: 12, 'ಹನ್ನೆರಡು': 12,
  thirteen: 13, terah: 13, 'तेरह': 13, hadimooru: 13, 'ಹದಿಮೂರು': 13,
  fourteen: 14, chaudah: 14, 'चौदह': 14, hadinalku: 14, 'ಹದಿನಾಲ್ಕು': 14,
  fifteen: 15, pandrah: 15, 'पंद्रह': 15, hadinaidu: 15, 'ಹದಿನೈದು': 15,
  sixteen: 16, solah: 16, 'सोलह': 16, hadinaru: 16, 'ಹದಿನಾರು': 16,
  seventeen: 17, satrah: 17, 'सत्रह': 17, hadinelu: 17, 'ಹದಿನೇಳು': 17,
  eighteen: 18, atharah: 18, 'अठारह': 18, hadinentu: 18, 'ಹದಿನೆಂಟು': 18,
  nineteen: 19, unnis: 19, 'उन्नीस': 19, hattombattu: 19, 'ಹತ್ತೊಂಬತ್ತು': 19,
};

const TENS_MAP = {
  twenty: 20, bees: 20, 'बीस': 20, ippattu: 20, 'ಇಪ್ಪತ್ತು': 20,
  pachis: 25, 'पच्चीस': 25, ippattaidu: 25, 'ಇಪ್ಪತ್ತೈದು': 25,
  thirty: 30, tees: 30, 'तीस': 30, muvattu: 30, 'ಮೂವತ್ತು': 30,
  forty: 40, chalis: 40, 'चालीस': 40, nalavattu: 40, 'ನಲವತ್ತು': 40,
  fifty: 50, pachas: 50, 'पचास': 50, aivattu: 50, 'ಐವತ್ತು': 50,
  sixty: 60, saath: 60, 'साठ': 60, aravattu: 60, 'ಅರವತ್ತು': 60,
  seventy: 70, sattar: 70, 'सत्तर': 70, eppattu: 70, 'ಎಪ್ಪತ್ತು': 70,
  eighty: 80, assi: 80, 'अस्सी': 80, embattu: 80, 'ಎಂಬತ್ತು': 80,
  ninety: 90, nabbe: 90, 'नब्बे': 90, tombattu: 90, 'ತೊಂಬತ್ತು': 90,
  innooru: 200, 'ಇನ್ನೂರು': 200,
  munnooru: 300, 'ಮುನ್ನೂರು': 300,
  naanooru: 400, nalkunooru: 400, 'ನಾನೂರು': 400, 'ನಾಲ್ಕುನೂರು': 400,
  ainooru: 500, 'ಐನೂರು': 500,
  aarunooru: 600, 'ಆರುನೂರು': 600,
  elunooru: 700, 'ಏಳುನೂರು': 700,
  entunooru: 800, 'ಎಂಟುನೂರು': 800,
  ombattunooru: 900, 'ಒಂಬತ್ತುನೂರು': 900,
  aidusavira: 5000, 'ಐದುಸಾವಿರ': 5000,
  hattusavira: 10000, 'ಹತ್ತುಸಾವಿರ': 10000,
};

const MULTIPLIER_MAP = {
  hundred: 100, sau: 100, so: 100, 'सौ': 100, nooru: 100, nuru: 100, 'ನೂರು': 100,
  thousand: 1000, hazaar: 1000, hazar: 1000, 'हज़ार': 1000, 'हजार': 1000, savira: 1000, saavira: 1000, 'ಸಾವಿರ': 1000,
};

const KNOWN_CONTRACTORS = [
  { patterns: ['rajan', 'राजन', 'ರಾಜನ್[\\u0C80-\\u0CFF]*'], label: 'Rajan' },
  { patterns: ['vikram', 'विक्रम', 'ವಿಕ್ರಮ್[\\u0C80-\\u0CFF]*'], label: 'Vikram' },
];

const KNOWN_CITIES_AND_SITES = [
  { pattern: /(?:^|\s)whitefield\s+metro\s+block\s+b(?=$|\s)/i, label: 'Whitefield Metro Block B' },
  { pattern: /(?:^|\s)electronic\s+city(?=$|\s)/i, label: 'Electronic City' },
  { pattern: /(?:^|\s)bengaluru(?=$|\s)/i, label: 'Bengaluru' },
  { pattern: /(?:^|\s)bangalore(?=$|\s)/i, label: 'Bangalore' },
  { pattern: /(?:^|\s)whitefield(?=$|\s)/i, label: 'Whitefield' },
  { pattern: /(?:^|\s)indiranagar(?=$|\s)/i, label: 'Indiranagar' },
  { pattern: /(?:^|\s)koramangala(?=$|\s)/i, label: 'Koramangala' },
  { pattern: /(?:^|\s)hebbal(?=$|\s)/i, label: 'Hebbal' },
  { pattern: /(?:^|\s)marathahalli(?=$|\s)/i, label: 'Marathahalli' },
  { pattern: /(?:^|\s)mumbai(?=$|\s)/i, label: 'Mumbai' },
  { pattern: /(?:^|\s)delhi(?=$|\s)/i, label: 'Delhi' },
  { pattern: /(?:^|\s)pune(?=$|\s)/i, label: 'Pune' },
  { pattern: /(?:^|\s)hyderabad(?=$|\s)/i, label: 'Hyderabad' },
  { pattern: /(?:^|\s)chennai(?=$|\s)/i, label: 'Chennai' },
  { pattern: /(?:^|\s)mysore(?=$|\s)/i, label: 'Mysore' },
  { pattern: /(?:^|\s)mysuru(?=$|\s)/i, label: 'Mysuru' },
];

const JOB_MAP = {
  electrician: 'Electrician',
  bijli: 'Electrician',
  plumber: 'Plumber',
  plumbing: 'Plumber',
  mason: 'Mason',
  helper: 'Helper',
  painter: 'Painter',
  carpenter: 'Carpenter',
  domestic: 'Domestic Worker',
  labour: 'Labourer',
  labor: 'Labourer',
  construction: 'Construction',
};

const YES_TOKENS = new Set([
  'haan', 'ha', 'han', 'हां', 'हाँ', 'जी', 'yes', 'yeah', 'yep', 'ok', 'okay',
  'correct', 'sahi', 'सही', 'theek', 'thik', 'ठीक', 'howdu', 'ಹೌದು', 'ಸರಿ',
  'save', 'confirm', 'submit', 'done',
]);

const NO_TOKENS = new Set([
  'nahi', 'nahin', 'na', 'नहीं', 'ना', 'no', 'wrong', 'galat', 'गलत', 'illa', 'ಇಲ್ಲ', 'ತಪ್ಪು',
]);

const CONNECTOR_STOP_WORDS = new Set([
  'and', 'at', 'in', 'for', 'on', 'the', 'a', 'an', 'my', 'our', 'this', 'that',
  'site', 'worksite', 'project', 'location', 'pe', 'par', 'ke', 'ka', 'ki',
  'mein', 'me', 'alli', 'aur', 'who', 'tha', 'hai', 'was', 'is', 'with', 'from',
  'worked', 'working', 'work', 'kaam', 'kelasa', 'rate', 'days', 'day', 'din',
  'dina', 'hours', 'hour', 'hrs', 'ghante', 'ghanta', 'gante', 'rupees', 'rupaye',
  'rupayi', 'rs', 'contractor', 'thekedar', 'mestri', 'maistry', 'daily', 'per',
  'five', 'ten', 'one', 'two', 'three', 'four', 'six', 'seven', 'eight', 'nine',
  'paanch', 'das', 'hattu', 'entu', 'aath', 'nau', 'i', 'we', 'he', 'she', 'they',
]);

function uTest(text, innerPattern) {
  return new RegExp(`(?:^|\\s)(?:${innerPattern})(?=$|\\s)`, 'i').test(text);
}

function titleCase(str) {
  return str
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function trimAtStopWords(phrase, extraStops = []) {
  if (!phrase) return '';
  const stopSet = new Set([...CONNECTOR_STOP_WORDS, ...extraStops]);
  const words = phrase.trim().split(/\s+/);
  const kept = [];
  for (const w of words) {
    const clean = w.toLowerCase();
    if (stopSet.has(clean) || /^\d+(?:\.\d+)?$/.test(clean)) break;
    kept.push(w);
  }
  return titleCase(kept.join(' '));
}

/**
 * Step 1: Normalize numerals (Devanagari/Kannada -> ASCII), currency symbols, and punctuation.
 */
export function normalizeTranscript(rawTranscript) {
  if (typeof rawTranscript !== 'string') return '';
  let text = rawTranscript.trim();

  let converted = '';
  for (const ch of text) {
    const devIdx = DEVANAGARI_DIGITS.indexOf(ch);
    if (devIdx !== -1) {
      converted += String(devIdx);
      continue;
    }
    const kanIdx = KANNADA_DIGITS.indexOf(ch);
    if (kanIdx !== -1) {
      converted += String(kanIdx);
      continue;
    }
    converted += ch;
  }

  text = converted.toLowerCase();
  // Remove commas inside numbers (e.g., 8,000 -> 8000)
  text = text.replace(/(\d),(?=\d)/g, '$1');
  // Strip currency markers cleanly
  text = text.replace(/₹/g, ' ');
  text = text.replace(/(?:^|\s)(?:rs\.?|inr)(?=\s|\d|$)/gi, ' ');
  text = text.replace(/(?:rs\.?|inr)(?=\d)/gi, ' ');
  // Normalize whitespace and punctuation to spaces (keep hyphens/slashes inside dates & decimals)
  text = text.replace(/[,!?;:"'()।]/g, ' ');
  text = text.replace(/\.(?!\d)/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

/**
 * Step 2: Multilingual compound number-word reducer.
 */
export function wordsToNumbers(normalizedText) {
  if (!normalizedText) return '';
  const tokens = normalizedText.split(/\s+/);
  const out = [];
  let total = 0;
  let current = 0;
  let hasActiveNumber = false;

  const flush = () => {
    if (hasActiveNumber) {
      out.push(String(total + current));
      total = 0;
      current = 0;
      hasActiveNumber = false;
    }
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const nextTok = tokens[i + 1];

    // Colloquial Hindi half-prefix: "saade saat" -> 7.5, "saade aath sau" -> 850
    if (tok === 'saade' || tok === 'sade' || tok === 'साढ़े') {
      const nextVal = nextTok && UNIT_MAP[nextTok];
      const afterVal = tokens[i + 2] && MULTIPLIER_MAP[tokens[i + 2]];
      if (nextVal !== undefined) {
        flush();
        if (afterVal) {
          out.push(String(Math.round((nextVal + 0.5) * afterVal)));
          i += 2;
        } else {
          out.push(String(nextVal + 0.5));
          i += 1;
        }
        continue;
      }
    }

    // Special colloquial Hindi half-multipliers: dedh (1.5x), dhai (2.5x)
    if ((tok === 'dedh' || tok === 'डेढ़' || tok === 'dhai' || tok === 'ढाई') && nextTok && MULTIPLIER_MAP[nextTok]) {
      flush();
      const mult = MULTIPLIER_MAP[nextTok];
      const factor = tok === 'dedh' || tok === 'डेढ़' ? 1.5 : 2.5;
      out.push(String(Math.round(factor * mult)));
      i += 1;
      continue;
    }

    // Special guard: treat "no" as 9 ONLY when immediately followed by a multiplier (e.g., "no sau")
    const isContextualNine = tok === 'no' && nextTok && MULTIPLIER_MAP[nextTok] !== undefined;

    if (isContextualNine || UNIT_MAP[tok] !== undefined) {
      const val = isContextualNine ? 9 : UNIT_MAP[tok];
      if (!hasActiveNumber) {
        current = val;
        hasActiveNumber = true;
      } else if (current >= 100 && current % 100 === 0 && val < 100) {
        current += val;
      } else if (current >= 20 && current < 100 && current % 10 === 0 && val > 0 && val < 10) {
        current += val;
      } else {
        flush();
        current = val;
        hasActiveNumber = true;
      }
      continue;
    }

    if (TENS_MAP[tok] !== undefined) {
      const val = TENS_MAP[tok];
      if (!hasActiveNumber) {
        current = val;
        hasActiveNumber = true;
      } else if (current >= 100 && current % 100 === 0) {
        current += val;
      } else {
        flush();
        current = val;
        hasActiveNumber = true;
      }
      continue;
    }

    if (MULTIPLIER_MAP[tok] !== undefined) {
      const mult = MULTIPLIER_MAP[tok];
      if (!hasActiveNumber) {
        current = 1;
        hasActiveNumber = true;
      }
      if (mult === 1000) {
        total += (current === 0 ? 1 : current) * 1000;
        current = 0;
      } else {
        current = (current === 0 ? 1 : current) * mult;
      }
      continue;
    }

    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      const val = Number(tok);
      if (!hasActiveNumber) {
        current = val;
        hasActiveNumber = true;
      } else if (current >= 100 && current % 100 === 0 && val < 100) {
        current += val;
      } else {
        flush();
        current = val;
        hasActiveNumber = true;
      }
      continue;
    }

    flush();
    out.push(tok);
  }

  flush();
  return out.join(' ');
}

const DAYS_UNITS = 'din|days|day|dina|dino|dinon|दिन|दिनों|ದಿನ(?:ಗಳು|ಗಳ|ಕ್ಕೆ|ದ)?';
const HOURS_UNITS = 'hours|hour|hrs|hr|ghante|ghanta|घंटे|घंटा|gante|ಗಂಟೆ(?:ಗಳು|ಗಳ|ಗೆ)?';
const RATE_UNITS =
  'rupaye|rupees|rupee|rupayi|rupaiya|rupya|per\\s*day|a\\s*day|daily|din\\s*ka|rooj|roz|रुपये|रुपए|रुपया|ರೂಪಾಯಿ(?:ಗಳು|ಗಳಿಗೆ|ಗೆ|ಯಂತೆ)?|ರುಪಾಯಿ(?:ಗಳು|ಗಳಿಗೆ|ಗೆ|ಯಂತೆ)?|ರೂ';

function extractDays(text) {
  const m1 = text.match(new RegExp(`(?:^|\\s)(\\d+)\\s*(?:${DAYS_UNITS})(?=$|\\s)`, 'i'));
  if (m1) return Number(m1[1]);
  const m2 = text.match(
    new RegExp(`(?:^|\\s)(?:${DAYS_UNITS})\\s*(?:is|hai|was|=|:)?\\s*(\\d+)(?=$|\\s)`, 'i')
  );
  if (m2) return Number(m2[1]);
  return null;
}

function extractDailyHours(text) {
  // e.g., "daily 8 hours", "har din 9 ghante", "dina 8 gante"
  const mDailyPrefix = text.match(
    new RegExp(`(?:^|\\s)(?:daily|har\\s+din|roz|dina)\\s+(\\d+(?:\\.\\d+)?)\\s*(?:${HOURS_UNITS})(?=$|\\s)`, 'i')
  );
  if (mDailyPrefix) return Number(mDailyPrefix[1]);

  // e.g., "8 hours a day", "8 hrs", "aath ghante", "entu gante"
  const mBeforeUnit = text.match(
    new RegExp(`(?:^|\\s)(\\d+(?:\\.\\d+)?)\\s*(?:${HOURS_UNITS})(?=\\s|$)`, 'i')
  );
  if (mBeforeUnit) return Number(mBeforeUnit[1]);

  // e.g., "hours is 10", "ghante das hai", "daily hours 8"
  const mKeywordFirst = text.match(
    new RegExp(`(?:^|\\s)(?:daily\\s+)?(?:${HOURS_UNITS})\\s*(?:is|hai|was|are|=|:)?\\s*(\\d+(?:\\.\\d+)?)(?=$|\\s)`, 'i')
  );
  if (mKeywordFirst) return Number(mKeywordFirst[1]);

  return null;
}

function extractAmbiguity(text) {
  const m = text.match(/(?:^|\s)(\d+)\s+(?:or|ya|athava|ಅಥವಾ|या)\s+(\d+)(?=$|\s)/i);
  if (!m) return null;
  return {
    field: 'rate',
    options: [Number(m[1]), Number(m[2])],
  };
}

function extractRate(text, daysValue, dailyHoursValue, hasAmbiguity) {
  if (hasAmbiguity) return null;

  const mExplicitUnit = text.match(
    new RegExp(`(?:^|\\s)(\\d+)\\s*(?:${RATE_UNITS})(?=$|\\s)`, 'i')
  );
  if (mExplicitUnit) return Number(mExplicitUnit[1]);

  const mKeywordFirst = text.match(
    /(?:^|\s)(?:daily\s+rate|rate|wage|wages|majoori|majdoori|dar|ದರ|दर|मजदूरी|दिहाड़ी)\s*(?:of|is|hai|was|at|=|:)?\s*(\d+)(?=$|\s)/i
  );
  if (mKeywordFirst) return Number(mKeywordFirst[1]);

  const mAtNumber = text.match(/(?:^|\s)(?:at|@)\s+(\d+)(?=$|\s)/i);
  if (mAtNumber) {
    const candidate = Number(mAtNumber[1]);
    if (candidate !== daysValue && candidate !== dailyHoursValue && candidate >= 50) {
      return candidate;
    }
  }

  // Fallback: a number in 100..5000 not equal to days or dailyHours
  if (daysValue !== null) {
    const nums = [...text.matchAll(/(?:^|\s)(\d+)(?=$|\s)/g)].map((m) => Number(m[1]));
    for (const n of nums) {
      if (n !== daysValue && n !== dailyHoursValue && n >= 100 && n <= 5000) {
        return n;
      }
    }
  }
  return null;
}

function extractContractor(text, rawTranscript) {
  // 1. Explicit role-is-name pattern: "my contractor was Kabir", "contractor name is Kabir"
  const mExplicit = rawTranscript.match(
    /(?:^|\s)(?:my\s+)?(?:contractor|thekedar|mestri|maistry|supervisor|boss|employer)\s+(?:is|was|name\s+is|ka\s+naam|naam|hesaru|named)\s+([A-Za-z\u0900-\u097F\u0C80-\u0CFF]+(?:\s+[A-Za-z\u0900-\u097F\u0C80-\u0CFF]+)?)/i
  );
  if (mExplicit) {
    const cleaned = trimAtStopWords(mExplicit[1]);
    if (cleaned) return cleaned;
  }

  // 1b. "contractor Kabir tha / hai / ke"
  const mRoleBeforeName = rawTranscript.match(
    /(?:^|\s)(?:contractor|thekedar|mestri|maistry)\s+([A-Za-z\u0900-\u097F\u0C80-\u0CFF]+)(?=\s+(?:tha|hai|ke|ka|ki|ne|and|aur|site|pe|par|$))/i
  );
  if (mRoleBeforeName) {
    const cleaned = trimAtStopWords(mRoleBeforeName[1]);
    if (cleaned) return cleaned;
  }

  // 2. Name before role/postposition: "Kabir contractor", "Rajan avara", "Vikram ke under"
  const mNameBeforeRole = rawTranscript.match(
    /(?:^|\s)([A-Za-z\u0900-\u097F\u0C80-\u0CFF]+)\s+(?:contractor|thekedar|mestri|maistry|sir|avara|avaru|ke\s+under|ke\s+saath|ke\s+sath|ke\s+site|ka\s+site|ठेकेदार|ಗುತ್ತಿಗೆದಾರ)(?=$|\s)/i
  );
  if (mNameBeforeRole) {
    const cleaned = trimAtStopWords(mNameBeforeRole[1], ['maine', 'mere', 'mera', 'मैंने', 'मेरे']);
    if (cleaned) return cleaned;
  }

  // 3. "for/under/with [contractor] <Name>" (stop-words excluded so "for five days" never matches)
  const mFor = rawTranscript.match(
    /(?:^|\s)(?:under|for|with)\s+(?:contractor\s+)?([A-Za-z\u0900-\u097F\u0C80-\u0CFF]+)(?=$|\s|,)/i
  );
  if (mFor) {
    const cleaned = trimAtStopWords(mFor[1], ['today', 'yesterday', 'cash', 'upi', 'bank']);
    if (cleaned) return cleaned;
  }

  // 4. Known seeded contractor names anywhere
  for (const c of KNOWN_CONTRACTORS) {
    for (const pat of c.patterns) {
      if (uTest(text, pat)) return c.label;
    }
  }

  return '';
}

function extractSite(text, rawTranscript, contractorName = '') {
  // 1. Known multi-word site first (e.g., Whitefield Metro Block B)
  if (KNOWN_CITIES_AND_SITES[0].pattern.test(text)) {
    return KNOWN_CITIES_AND_SITES[0].label;
  }

  // 2. Explicit site/worksite/location phrase: "site I worked on was in Bengaluru", "site Bengaluru mein hai"
  const mSiteAfter = rawTranscript.match(
    /(?:^|\s)(?:the\s+)?(?:site|worksite|project|location|jagah)\s+(?:i\s+worked\s+(?:on|at)\s+)?(?:is|was|located)?\s*(?:in|at|near|pe|par|mein|me|alli)?\s*([A-Za-z0-9\u0900-\u097F\u0C80-\u0CFF]+(?:\s+[A-Za-z0-9\u0900-\u097F\u0C80-\u0CFF]+){0,3})/i
  );
  if (mSiteAfter) {
    const cleaned = trimAtStopWords(mSiteAfter[1], ['located', 'here', 'there']);
    if (cleaned) return cleaned;
  }

  // 3. "worked in/at/near <Place>"
  const mWorkedIn = rawTranscript.match(
    /(?:^|\s)(?:worked|working|kaam\s+kiya|kelasa\s+madide)\s+(?:in|at|near|on)\s+([A-Za-z0-9\u0900-\u097F\u0C80-\u0CFF]+(?:\s+[A-Za-z0-9\u0900-\u097F\u0C80-\u0CFF]+){0,2})/i
  );
  if (mWorkedIn) {
    const cleaned = trimAtStopWords(mWorkedIn[1], ['home', 'his', 'her']);
    if (cleaned) return cleaned;
  }

  // 4. "<Place> site / worksite / project" (stripping leading contractor/filler words)
  const mPlaceBeforeSite = rawTranscript.match(
    /(?:^|\s)([A-Za-z0-9\u0900-\u097F\u0C80-\u0CFF]+(?:\s+[A-Za-z0-9\u0900-\u097F\u0C80-\u0CFF]+){0,3})\s+(?:site|worksite|project|metro|block|building|साइट|ಸೈಟ್)(?=$|\s)/i
  );
  if (mPlaceBeforeSite) {
    const leadStripped = mPlaceBeforeSite[1]
      .split(/\s+/)
      .filter((w) => {
        const lw = w.toLowerCase();
        if (contractorName && lw === contractorName.toLowerCase()) return false;
        return ![
          'contractor', 'thekedar', 'mestri', 'maistry', 'sir', 'avara', 'avaru',
          'ke', 'ka', 'ki', 'pe', 'par', 'the', 'at', 'in', 'my', 'on', 'a', 'was',
          'is', 'and', 'maine', 'mere', 'rajan', 'vikram', 'kabir',
        ].includes(lw);
      })
      .join(' ');
    const cleaned = trimAtStopWords(leadStripped);
    if (cleaned) return cleaned;
  }

  // 5. Fallback: known Indian cities / Bengaluru areas anywhere
  for (const s of KNOWN_CITIES_AND_SITES) {
    if (s.pattern.test(text)) return s.label;
  }

  return '';
}

function extractJob(text) {
  for (const [key, label] of Object.entries(JOB_MAP)) {
    if (uTest(text, key)) return label;
  }
  return '';
}

function extractStartDate(text) {
  const iso = text.match(/(?:^|\s)(\d{4}-\d{2}-\d{2})(?=$|\s)/);
  if (iso) return iso[1];
  const dmy = text.match(/(?:^|\s)(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)(?=$|\s)/);
  if (dmy) return dmy[1];
  if (uTest(text, 'today|aaj|आज|ivattu|ಇವತ್ತು')) return 'Today';
  if (uTest(text, 'yesterday|kal|कल|ninne|ನಿನ್ನೆ')) return 'Yesterday';
  return '';
}

function extractPayment(text, rawTranscript) {
  const nums = [...text.matchAll(/(?:^|\s)(\d+)(?=$|\s)/g)].map((m) => Number(m[1]));
  const amount = nums.length > 0 ? Math.max(...nums) : null;
  let method = 'Cash';
  if (uTest(text, 'upi|gpay|phonepe|paytm|यूपीआई')) method = 'UPI';
  else if (uTest(text, 'bank|neft|imps|rtgs|account|transfer|बैंक')) method = 'Bank';

  let payer = extractContractor(text, rawTranscript);
  if (!payer) {
    const mPayer = rawTranscript.match(
      /(?:^|\s)([A-Za-z\u0900-\u097F\u0C80-\u0CFF]+)\s+(?:ne|gave|paid|ने)(?=$|\s)/i
    );
    if (mPayer && !['i', 'we', 'they', 'he', 'maine', 'मैंने'].includes(mPayer[1].toLowerCase())) {
      payer = titleCase(mPayer[1]);
    }
  }
  return { payer, amount, method };
}

function detectGrievanceCategory(text) {
  if (/(?:deduction|kaat\s+liya|cut\s+kiya|deduct|काट\s+लिया)/.test(text)) {
    return 'Unauthorised Deduction';
  }
  if (/(?:underpaid|shortfall|kam\s+diya|less\s+paid|कम\s+दिया)/.test(text)) return 'Underpaid';
  if (/(?:delay|late|deri|pending|देरी)/.test(text)) return 'Delayed Payment';
  if (/(?:attendance|hazri|हाजिरी)/.test(text)) return 'Attendance Dispute';
  if (/(?:dispute|galat\s+record)/.test(text)) return 'Disputed Record';
  return 'Unpaid Wages';
}

/**
 * Patch ONLY explicitly mentioned fields on an existing draftRecord.
 * Never mutates the original draftRecord; returns a new object.
 */
export function parseCorrection(rawTranscript, draftRecord = {}) {
  const normalized = normalizeTranscript(rawTranscript);
  const text = wordsToNumbers(normalized);
  const patched = { ...draftRecord };
  const changedFields = [];

  const ambiguity = extractAmbiguity(text);
  if (ambiguity) {
    return {
      intent: 'correction',
      rawTranscript,
      normalizedText: text,
      ambiguity,
      patchedRecord: patched,
      changedFields,
    };
  }

  const newDays = extractDays(text);
  if (newDays !== null) {
    patched.days = newDays;
    changedFields.push('days');
  }

  const newDailyHours = extractDailyHours(text);
  if (newDailyHours !== null) {
    patched.dailyHours = newDailyHours;
    changedFields.push('dailyHours');
  }

  let newRate = extractRate(text, newDays, newDailyHours, false);
  // In correction mode, a standalone number (e.g., "900", "make it 900") without days/hours keyword patches rate
  if (newRate === null && newDays === null && newDailyHours === null) {
    const standalone = text.match(/^\d+$/) || text.match(/(?:^|\s)(\d+)(?=$|\s)/);
    if (standalone) {
      const val = Number(standalone[1] ?? standalone[0]);
      if (val >= 50) {
        newRate = val;
      }
    }
  }
  if (newRate !== null) {
    patched.rate = newRate;
    changedFields.push('rate');
  }

  const newContractor = extractContractor(text, rawTranscript);
  if (
    newContractor &&
    uTest(text, 'contractor|thekedar|mestri|maistry|rajan|vikram|राजन|विक्रम|ರಾಜನ್|ವಿಕ್ರಮ್')
  ) {
    patched.contractor = newContractor;
    changedFields.push('contractor');
  }

  const newSite = extractSite(text, rawTranscript, patched.contractor || '');
  if (newSite) {
    patched.site = newSite;
    changedFields.push('site');
  }

  const newJob = extractJob(text);
  if (newJob) {
    patched.job = newJob;
    changedFields.push('job');
  }

  const newStartDate = extractStartDate(text);
  if (newStartDate) {
    patched.startDate = newStartDate;
    changedFields.push('startDate');
  }

  patched.total =
    typeof patched.days === 'number' && typeof patched.rate === 'number'
      ? patched.days * patched.rate
      : null;

  const rangeWarning =
    typeof patched.rate === 'number' && (patched.rate < 100 || patched.rate > 5000)
      ? { field: 'rate', value: patched.rate, min: 100, max: 5000 }
      : null;

  return {
    intent: 'correction',
    rawTranscript,
    normalizedText: text,
    patchedRecord: patched,
    changedFields,
    ambiguity: null,
    rangeWarning,
    ...patched,
  };
}

/**
 * Main deterministic voice parser entry point.
 */
export function parseVoiceTranscript(rawTranscript, options = {}) {
  const {
    currentVoiceState = 'IDLE',
    confidence = 0.95,
    draftRecord = null,
  } = options;

  const trimmed = (rawTranscript || '').trim();
  const rawTokens = trimmed ? trimmed.split(/\s+/) : [];
  const wordCount = rawTokens.length;
  const isConfirmState =
    currentVoiceState === 'CONFIRMING_RECORD' ||
    currentVoiceState === 'CONFIRMING_PAYMENT' ||
    currentVoiceState === 'CONFIRMING_GRIEVANCE';
  const isConfirmOrCorrect =
    isConfirmState || currentVoiceState === 'AWAITING_CORRECTION';

  // Relaxed confidence floor (0.40) so Hinglish/Indian accents are not harshly rejected
  if (!isConfirmOrCorrect && confidence > 0 && confidence < 0.4) {
    return {
      error: 'LOW_CONFIDENCE',
      rawTranscript,
      wordCount,
      confidence,
    };
  }

  const normalized = normalizeTranscript(trimmed);
  const text = wordsToNumbers(normalized);
  const tokens = text ? text.split(/\s+/) : [];

  const hasStrongSignal =
    /\d/.test(text) ||
    /(?:pay|grievance|complaint|wages|salary|kottilla|sikilla|ಸಿಕ್ಕಿಲ್ಲ|ದುಡ್ಡು|ಸಂಬಳ|ಹಣ|पैसा|पैसे|वेतन|मजदूरी|रुपये|रुपए|ರೂಪಾಯಿ)/.test(
      text
    );
  if (!isConfirmOrCorrect && (wordCount < 2 || (wordCount < 3 && !hasStrongSignal))) {
    return {
      error: 'TOO_SHORT',
      rawTranscript,
      wordCount,
      confidence,
    };
  }

  // 1. Confirmation states: Yes / No replies (plus inline corrections in CONFIRMING_RECORD)
  if (isConfirmState) {
    if (tokens.some((t) => YES_TOKENS.has(t))) {
      return { intent: 'confirm_yes', rawTranscript, normalizedText: text };
    }
    if (tokens.some((t) => NO_TOKENS.has(t))) {
      if (currentVoiceState === 'CONFIRMING_RECORD' && /\d/.test(text)) {
        return parseCorrection(trimmed, draftRecord || {});
      }
      return { intent: 'confirm_no', rawTranscript, normalizedText: text };
    }
    if (currentVoiceState === 'CONFIRMING_RECORD' && /\d/.test(text)) {
      return parseCorrection(trimmed, draftRecord || {});
    }
  }

  // 2. AWAITING_CORRECTION state: patch draftRecord
  if (currentVoiceState === 'AWAITING_CORRECTION') {
    return parseCorrection(trimmed, draftRecord || {});
  }

  // 3. Voice Navigation
  const hasNavVerb = /(?:show|open|go\s+to|dikhao|dikha|torisu|ತೋರಿಸು|दिखाओ|खोलो)/.test(text);
  if (hasNavVerb) {
    if (/(?:pending|wages|wage|salary|paisa|paise|balance|मज़दूरी|वेतन|ವೇತನ)/.test(text)) {
      return { intent: 'navigate', targetTab: 'wages', rawTranscript, normalizedText: text };
    }
    if (/(?:document|documents|pdf|audit|report|दस्तावेज़|ದಾಖಲೆ)/.test(text)) {
      return { intent: 'navigate', targetTab: 'documents', rawTranscript, normalizedText: text };
    }
    if (/(?:grievance|grievances|complaint|शिकायत|ದೂರು)/.test(text)) {
      return { intent: 'navigate', targetTab: 'grievances', rawTranscript, normalizedText: text };
    }
    if (uTest(text, 'work|काम|ಕೆಲಸ')) {
      return { intent: 'navigate', targetTab: 'work', rawTranscript, normalizedText: text };
    }
    if (uTest(text, 'home|होम|ಮುಖಪುಟ')) {
      return { intent: 'navigate', targetTab: 'home', rawTranscript, normalizedText: text };
    }
  }

  // 4. Grievance
  const grievanceRegex =
    /(?:pay\s+nahi\s+mila|paisa\s+nahi\s+mila|paise\s+nahi\s+mile|paise\s+nahi\s+aaye|pagar\s+nahi|not\s+paid|didn't\s+get\s+paid|did\s+not\s+get\s+paid|unpaid|salary\s+nahi|wage\s+theft|shortfall|complaint|grievance|deduction|kaat\s+liya|hannah\s+sikilla|hana\s+sikilla|sambala\s+illa|sambala\s+kottilla|kottilla|duddu\s+sikilla|duddu\s+kottilla|kooli\s+sikilla|पैसे\s+नहीं\s+मिले|पैसा\s+नहीं\s+मिला|वेतन\s+नहीं\s+मिला|ಸಂಬಳ\s*(?:ಸಿಕ್ಕಿಲ್ಲ|ಬಂದಿಲ್ಲ|ಇಲ್ಲ|ಕೊಟ್ಟಿಲ್ಲ)|ಹಣ\s*(?:ಸಿಕ್ಕಿಲ್ಲ|ಬಂದಿಲ್ಲ|ಕೊಟ್ಟಿಲ್ಲ)|ದುಡ್ಡು\s*(?:ಸಿಕ್ಕಿಲ್ಲ|ಬಂದಿಲ್ಲ|ಕೊಟ್ಟಿಲ್ಲ)|ಕೂಲಿ\s*(?:ಸಿಕ್ಕಿಲ್ಲ|ಬಂದಿಲ್ಲ|ಕೊಟ್ಟಿಲ್ಲ)|ಪಾವತಿ\s*ಆಗಿಲ್ಲ)/;
  if (grievanceRegex.test(text)) {
    return {
      intent: 'grievance',
      suggestedCategory: detectGrievanceCategory(text),
      description: trimmed,
      rawTranscript,
      normalizedText: text,
    };
  }

  // 5. Payment
  const paymentVerbRegex =
    /(?:diye|diya|mila|mile|received|got\s+paid|paid\s+me|paid|gave|advance|cash\s+diya|upi|kottaru|kottidare|sikkitu|bandide|ಕೊಟ್ಟರು|ಕೊಟ್ಟಿದ್ದಾರೆ|ಕೊಟ್ಟ|ಸಿಕ್ಕಿತು|ಸಿಕ್ಕಿದೆ|ಬಂದಿದೆ|ಪಾವತಿ|दिए|मिला|दिया|मिले)/;
  const negativePaymentGuard = /(?:nahi\s+mila|nahi\s+mile|not\s+paid|didn't|illa|sikilla|kottilla|नहीं|ಸಿಕ್ಕಿಲ್ಲ|ಬಂದಿಲ್ಲ|ಕೊಟ್ಟಿಲ್ಲ)/;
  const hasDigit = /\d+/.test(text);
  const hasDaysUnit = uTest(text, DAYS_UNITS);
  if (
    uTest(text, paymentVerbRegex.source) &&
    hasDigit &&
    !hasDaysUnit &&
    !negativePaymentGuard.test(text)
  ) {
    const payment = extractPayment(text, trimmed);
    if (payment.amount !== null) {
      return {
        intent: 'payment',
        payer: payment.payer,
        amount: payment.amount,
        method: payment.method,
        rawTranscript,
        normalizedText: text,
      };
    }
  }

  // 6. Work Log
  const workKeywordRegex = new RegExp(
    `(?:kaam|kam|work|worked|working|${DAYS_UNITS}|${HOURS_UNITS}|site|worksite|contractor|thekedar|mestri|maistry|${RATE_UNITS}|rate|wage|wages|majoori|majdoori|kelasa|काम|ಕೆಲಸ(?:ವನ್ನು|ಕ್ಕೆ|ದ)?|ಕೂಲಿ(?:ಯನ್ನು|ಗೆ)?|ಸಂಬಳ|ವೇತನ|ಮೇಸ್ತ್ರಿ|मजदूरी|दिहाड़ी|ठेकेदार|ಗುತ್ತಿಗೆದಾರ)`
  );
  if (uTest(text, workKeywordRegex.source) || extractAmbiguity(text) !== null) {
    const ambiguity = extractAmbiguity(text);
    const days = extractDays(text);
    const dailyHours = extractDailyHours(text);
    const rate = extractRate(text, days, dailyHours, ambiguity !== null);
    const contractor = extractContractor(text, trimmed);
    const site = extractSite(text, trimmed, contractor);
    const job = extractJob(text);
    const startDate = extractStartDate(text);
    const total = typeof days === 'number' && typeof rate === 'number' ? days * rate : null;
    const rangeWarning =
      typeof rate === 'number' && (rate < 100 || rate > 5000)
        ? { field: 'rate', value: rate, min: 100, max: 5000 }
        : null;

    return {
      intent: 'work_log',
      contractor,
      site,
      job,
      startDate,
      days,
      dailyHours,
      rate,
      total,
      ambiguity,
      rangeWarning,
      rawTranscript,
      normalizedText: text,
    };
  }

  return {
    error: 'UNRECOGNIZED',
    rawTranscript,
    normalizedText: text,
    wordCount,
    confidence,
  };
}
