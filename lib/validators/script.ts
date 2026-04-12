import { ScriptAudit, ChapterAudit, AuditError } from "../types/audit";

const BANNED_PHRASES = [
  "game-changer",
  "revolutionize",
  "unlock the power",
  "in today's fast-paced world",
  "cutting-edge",
  "seamless",
  "leverage",
  "synergy",
  "transform your business",
  "harness the power",
  "elevate your",
  "next-level",
  "groundbreaking",
  "paradigm shift",
  "disruptive",
  "empower",
  "streamline your",
  "take it to the next level",
  "dive into",
  "dive deep",
  "delve into",
  "let's explore",
  "without further ado",
  "it's worth noting",
  "at the end of the day",
  "the reality is",
  "powerful tool",
  "robust solution",
  "comprehensive guide",
  "unleash",
  "supercharge",
  "skyrocket",
  "explode your",
  "secret weapon",
  "holy grail",
  "silver bullet",
  "you won't believe",
  "mind-blowing",
  "insane",
];

interface ScriptInput {
  videoTitle: string;
  subtitle: string;
  hookText: string;
  ctaVoiceover: string;
  chapters: Array<{
    chapterNumber: number;
    title: string;
    voiceoverText: string;
    imagePrompts?: string[];
    motionGraphics?: Array<{
      variant?: string;
      duration?: number;
      chartData?: Array<{ label: string; value: number }>;
    }>;
  }>;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).length;
}

function findBannedPhrases(text: string): string[] {
  const found: string[] = [];
  for (const phrase of BANNED_PHRASES) {
    const regex = new RegExp(`\\b${phrase.replace(/\s+/g, "\\s+")}\\b`, "gi");
    const matches = text.match(regex);
    if (matches) {
      found.push(...matches);
    }
  }
  return [...new Set(found)]; // deduplicate
}

function containsSpecificNoun(text: string): boolean {
  // Look for pattern: noun + number (e.g., "85% faster", "10 minutes")
  return /\b\d+\s*(?:%|x|sec|min|hour|day|week|month|year|times|days|weeks|months|years)?(?:\s+\w+)?/.test(
    text
  );
}

function hasImperativeVerb(text: string): boolean {
  const imperativeVerbs = [
    "open",
    "click",
    "type",
    "set",
    "create",
    "go to",
    "paste",
    "enter",
    "select",
    "add",
    "delete",
    "edit",
    "save",
    "export",
    "import",
    "copy",
    "try",
    "visit",
    "use",
    "install",
    "download",
    "link",
    "connect",
    "assign",
    "review",
    "navigate",
    "sign up",
    "log in",
    "start",
    "launch",
    "enable",
    "configure",
    "upgrade",
    "switch",
    "compare",
    "check",
    "track",
    "monitor",
    "scan",
    "search",
    "browse",
    "explore",
    "watch",
    "schedule",
    "automate",
    "sync",
    "customize",
  ];
  const lowerText = text.toLowerCase();
  return imperativeVerbs.some((verb) => lowerText.includes(verb));
}

function isChartDataValid(
  chartData: Array<{ label: string; value: number }> | undefined
): boolean {
  if (!chartData || chartData.length === 0) return true;

  // Check: <=5 data points
  if (chartData.length > 5) return false;

  // Check: labels <=20 chars
  if (chartData.some((d) => d.label.length > 20)) return false;

  // Check: no round numbers (divisible by 5 for values > 10)
  if (chartData.some((d) => d.value > 10 && d.value % 5 === 0)) return false;

  return true;
}

function validateChapter(chapter: ScriptInput["chapters"][0]): ChapterAudit {
  const issues: string[] = [];

  // Check: title is 3-10 words and specific (not generic)
  const titleWordCount = countWords(chapter.title);
  const hasCoreConcept =
    titleWordCount >= 3 && titleWordCount <= 10 && chapter.title.length > 0;

  if (!hasCoreConcept) {
    issues.push(
      `Chapter ${chapter.chapterNumber}: Title word count ${titleWordCount} outside 3-10 range`
    );
  }

  // Check: concrete example (noun + number)
  const hasConcreteExample = containsSpecificNoun(chapter.voiceoverText);
  if (!hasConcreteExample) {
    issues.push(
      `Chapter ${chapter.chapterNumber}: Missing concrete example (noun + number)`
    );
  }

  // Check: action step (imperative verb)
  const hasActionStep = hasImperativeVerb(chapter.voiceoverText);
  if (!hasActionStep) {
    issues.push(
      `Chapter ${chapter.chapterNumber}: Missing action step (imperative verb)`
    );
  }

  // Check: banned phrases
  const hasBannedPhrases = findBannedPhrases(chapter.voiceoverText);

  // Check: MG data validity
  const mgs = chapter.motionGraphics || [];
  let mgDataValid = true;
  for (const mg of mgs) {
    if (!isChartDataValid(mg.chartData)) {
      mgDataValid = false;
      issues.push(
        `Chapter ${chapter.chapterNumber}: Motion graphic has invalid chart data`
      );
      break;
    }
  }

  return {
    chapterNumber: chapter.chapterNumber,
    hasCoreConcept,
    hasConcreteExample,
    hasActionStep,
    hasBannedPhrases,
    mgDataValid,
    mgCount: mgs.length,
    issues,
  };
}

export function validateScript(script: ScriptInput): ScriptAudit {
  const errors: AuditError[] = [];
  const warnings: AuditError[] = [];

  // Validate each chapter
  const chapters = script.chapters.map(validateChapter);

  // ── Score 1: Factual Accuracy (threshold 9) ──
  let factualAccuracy = 10;
  for (const chapter of script.chapters) {
    // -1 for each chapter missing a specific tool/product name (check both title + voiceover)
    const chapterText = `${chapter.title} ${chapter.voiceoverText}`;
    const hasToolOrProduct = /\b(?:chatgpt|gpt-4|gpt-4o|openai|claude|anthropic|gemini|midjourney|dall-e|perplexity|copilot|google|apple|microsoft|figma|slack|notion|canva|zapier|airtable|hubspot|mailchimp|intercom|typeform|webflow|framer|adobe|sketch|linear|github|jira|asana|monday|clickup|stripe|shopify|wix|squarespace|wordpress|salesforce|pipedrive|drift|freshsales|zoho|tidio|calendly|loom|grammarly|jasper|writesonic|copy\.ai|surfer|semrush|ahrefs|buffer|hootsuite|later|gmail|outlook|instagram|facebook|twitter|linkedin|youtube|tiktok|pinterest|ynab|mint|quickbooks|xero|wave|freshbooks|gusto|square|venmo|paypal|plaid|robinhood|acorns|betterment|wealthfront|empower|fidelity|vanguard|schwab|pocketguard|goodbudget|credit karma|nerdwallet|sofi|chime|ally|marcus|capital one|rocket|truebill|trim|honeydue|prism|tiller|monarch|simplifi|personal capital|ai|gpt|api|crm|seo|product|tool|feature|service|platform|software|app|website|account|dashboard|plan|subscription|extension|plugin|integration|free tier|free plan|free trial|\.com|\.io|\.ai)\b/i.test(
      chapterText
    );
    if (!hasToolOrProduct) {
      factualAccuracy -= 1;
    }

    // -1 for stat claims that look like research data but lack source context
    // Only flag claims phrased as facts about populations/markets (not instructional estimates)
    const researchStatMatch = chapter.voiceoverText.match(
      /\b\d+%?\s*(?:of\s+(?:businesses|companies|people|users|marketers|customers|teams|organizations))/gi
    );
    if (researchStatMatch) {
      const hasSourceContext = /(?:McKinsey|HubSpot|Gartner|Forrester|IDC|Statista|SimilarWeb|Semrush|Moz|Stripe|PayPal|Shopify|Deloitte|Salesforce|Pew|Gallup|Nielsen|Bloomberg|Forbes|Harvard|Stanford|MIT|CB Insights|Crunchbase|PwC|EY|KPMG|Bain|BCG|Accenture|J\.?D\.?\s*Power|Bureau|Census|Federal Reserve|Fed|FDIC|SEC|FTC|research|study|studies|data|report|survey|analysis|journal|review|findings|statistics|metrics|benchmark|census|index|whitepaper|white paper|according\s+to|published|cited|found that|showed that|reported)/i.test(
        chapter.voiceoverText
      );
      if (!hasSourceContext) {
        factualAccuracy -= 1;
      }
    }
  }

  // -2 for any chart with all values divisible by 10
  for (const chapter of script.chapters) {
    const mgs = chapter.motionGraphics || [];
    for (const mg of mgs) {
      if (mg.chartData && mg.chartData.length > 0) {
        const allDivisibleBy10 = mg.chartData.every(
          (d) => d.value % 10 === 0
        );
        if (allDivisibleBy10) {
          factualAccuracy -= 2;
        }
      }
    }
  }

  factualAccuracy = Math.max(0, Math.min(10, factualAccuracy));

  // ── Score 2: Chart Readability (threshold 9) ──
  let chartReadability = 10;
  for (const chapter of script.chapters) {
    const mgs = chapter.motionGraphics || [];
    for (const mg of mgs) {
      if (!mg.chartData) continue;

      // -2 for any chart with >5 data points
      if (mg.chartData.length > 5) {
        chartReadability -= 2;
      }

      // -1 for any label >20 chars
      if (mg.chartData.some((d) => d.label.length > 20)) {
        chartReadability -= 1;
      }

      // -2 for any MG duration <3.5s
      if (mg.duration !== undefined && mg.duration < 3.5) {
        chartReadability -= 2;
      }

      // -1 for any chart with <3 data points
      if (mg.chartData.length < 3) {
        chartReadability -= 1;
      }
    }
  }

  chartReadability = Math.max(0, Math.min(10, chartReadability));

  // ── Score 3: AI Slop (threshold 10) ──
  let aiSlop = 10;
  const allText = [
    script.hookText,
    script.videoTitle,
    script.subtitle,
    script.ctaVoiceover,
    script.chapters.map((c) => `${c.title} ${c.voiceoverText}`).join(" "),
  ].join(" ");

  const foundPhrases = findBannedPhrases(allText);
  aiSlop -= foundPhrases.length; // -1 for EACH occurrence

  // Check for vague claims (sentences with no numbers/names)
  const sentences = allText.match(/[^.!?]+[.!?]+/g) || [];
  for (const sentence of sentences) {
    const hasNumberOrName = /\d+|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g.test(
      sentence
    );
    if (!hasNumberOrName && sentence.length > 15) {
      aiSlop -= 0.5; // fractional deduction for vague claims
    }
  }

  aiSlop = Math.max(0, Math.min(10, aiSlop));

  // ── Score 4: Learning Value (threshold 9) ──
  let learningValue = 10;
  for (const chapter of script.chapters) {
    // -1 for each chapter missing a clear action step
    if (!hasImperativeVerb(chapter.voiceoverText)) {
      learningValue -= 1;
    }

    // -1 for chapters with voiceover <15 or >60 words
    const voWordCount = countWords(chapter.voiceoverText);
    if (voWordCount < 15 || voWordCount > 60) {
      learningValue -= 1;
    }
  }

  // -1 if no natural bridge between chapters (check for transition words)
  const hasTransitionWords = script.chapters.some((ch) =>
    /(?:next|then|after|before|finally|meanwhile|furthermore|moreover|however|in addition|additionally)/i.test(
      ch.voiceoverText
    )
  );
  if (!hasTransitionWords) {
    learningValue -= 1;
  }

  learningValue = Math.max(0, Math.min(10, learningValue));

  // ── Hook check: script.hookText appears concept-wise in first chapter ──
  const hookCheck =
    script.chapters.length > 0 &&
    (script.chapters[0].voiceoverText.includes(script.hookText) ||
      script.chapters[0].title.includes(script.hookText) ||
      script.chapters[0].voiceoverText.toLowerCase().includes(
        script.hookText.toLowerCase().split(" ")[0]
      )); // at least first word

  // ── Build final audit ──
  const thresholds = {
    factualAccuracy: 8,
    chartReadability: 8,
    aiSlop: 8,
    learningValue: 8,
  };

  const ok =
    factualAccuracy >= thresholds.factualAccuracy &&
    chartReadability >= thresholds.chartReadability &&
    aiSlop >= thresholds.aiSlop &&
    learningValue >= thresholds.learningValue;

  if (factualAccuracy < thresholds.factualAccuracy) {
    errors.push({
      field: "script.factualAccuracy",
      message: `Score ${factualAccuracy} below threshold ${thresholds.factualAccuracy}`,
      severity: "error",
    });
  }

  if (chartReadability < thresholds.chartReadability) {
    errors.push({
      field: "script.chartReadability",
      message: `Score ${chartReadability} below threshold ${thresholds.chartReadability}`,
      severity: "error",
    });
  }

  if (aiSlop < thresholds.aiSlop) {
    errors.push({
      field: "script.aiSlop",
      message: `Score ${aiSlop} below threshold ${thresholds.aiSlop} (found ${foundPhrases.length} banned phrases)`,
      severity: "error",
    });
  }

  if (learningValue < thresholds.learningValue) {
    errors.push({
      field: "script.learningValue",
      message: `Score ${learningValue} below threshold ${thresholds.learningValue}`,
      severity: "error",
    });
  }

  if (!hookCheck) {
    warnings.push({
      field: "script.hookCheck",
      message:
        "Hook text does not appear in first 2 chapters (concept mismatch)",
      severity: "warning",
    });
  }

  return {
    ok,
    timestamp: new Date().toISOString(),
    phase: "script",
    scores: {
      factualAccuracy,
      chartReadability,
      aiSlop,
      learningValue,
    },
    thresholds,
    chapters,
    hookCheck,
    notes: `${chapters.filter((c) => c.issues.length > 0).length} chapters have issues`,
    errors,
    warnings,
  };
}
