import { config, getActiveAiProvider } from './config.js';
import { buildFactSheet } from './cricket.js';

// ---- Multi-provider LLM caller (Gemini / Groq / OpenRouter) ----
async function callLlm({ systemPrompt, userPrompt, temperature = 0.2, maxTokens = 240 }) {
  const provider = getActiveAiProvider();
  if (provider === 'deterministic') {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.ai.timeoutMs);

  try {
    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        config.ai.geminiModel
      )}:generateContent?key=${encodeURIComponent(config.ai.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature, maxOutputTokens: maxTokens },
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      return text ? { text, provider: 'gemini' } : null;
    }

    if (provider === 'groq') {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.ai.groqApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: config.ai.groqModel,
          temperature,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content?.trim();
      return text ? { text, provider: 'groq' } : null;
    }

    if (provider === 'openrouter') {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.ai.openrouterApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: config.ai.openrouterModel,
          temperature,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content?.trim();
      return text ? { text, provider: 'openrouter' } : null;
    }

    return null;
  } catch (err) {
    console.warn(`[ai:${provider}] fallback triggered: ${err.message}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---- M6(a): One-line grounded AI commentary ----
function buildFallbackCommentary(ball) {
  const overLabel = `${ball.over - 1}.${ball.ballInOver}`;
  const bat = ball.batter;
  const bowl = ball.bowler;

  if (ball.isWicket) {
    const how = ball.wicketType || 'out';
    const templates = [
      `OUT! ${bowl} removes ${bat} (${how}) at ${overLabel} — big breakthrough!`,
      `WICKET! ${bat} departs (${how}) off ${bowl} at ${overLabel}.`,
      `Strike! ${bowl} breaks through as ${bat} is dismissed (${how}) at ${overLabel}.`,
    ];
    return templates[ball.seq % templates.length];
  }
  if (ball.extraType === 'wide') {
    return `Wide ball from ${bowl} at ${overLabel}, ${ball.extras} extra${ball.extras > 1 ? 's' : ''} added.`;
  }
  if (ball.extraType === 'noball') {
    return ball.runs > 0
      ? `No-ball from ${bowl}! ${bat} adds ${ball.runs} off the bat (${ball.totalRuns} total).`
      : `No-ball called against ${bowl} at ${overLabel}, ${ball.totalRuns} extra run added.`;
  }
  if (ball.runs === 6) {
    const templates = [
      `SIX! ${bat} sends ${bowl} soaring over the ropes at ${overLabel}!`,
      `MASSIVE SIX! Clean strike from ${bat} off ${bowl} — 6 runs added.`,
      `Launched for 6! ${bat} clears the boundary off ${bowl} at ${overLabel}.`,
    ];
    return templates[ball.seq % templates.length];
  }
  if (ball.runs === 4) {
    const templates = [
      `FOUR! ${bat} finds the gap off ${bowl} at ${overLabel}.`,
      `CRUNCHED for 4! ${bat} puts ${bowl} away to the fence.`,
      `Boundary! Crisp timing from ${bat} against ${bowl} for 4 runs.`,
    ];
    return templates[ball.seq % templates.length];
  }
  if (ball.runs === 0) {
    const templates = [
      `Dot ball at ${overLabel}: ${bowl} keeps ${bat} quiet.`,
      `Tight line from ${bowl}, no run taken by ${bat}.`,
      `Good control by ${bowl} — ${bat} defends for 0 runs.`,
    ];
    return templates[ball.seq % templates.length];
  }
  return `${bat} picks up ${ball.runs} run${ball.runs === 1 ? '' : 's'} off ${bowl} at ${overLabel}.`;
}

let commentaryCooldownUntil = 0;

export async function generateBallCommentary(ball, { skipLlm = false } = {}) {
  const ballFact = {
    over: `${ball.over - 1}.${ball.ballInOver}`,
    innings: ball.innings,
    batter: ball.batter,
    bowler: ball.bowler,
    runsOffBat: ball.runs,
    extras: ball.extras,
    extraType: ball.extraType,
    totalRuns: ball.totalRuns,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
  };

  if (!skipLlm && Date.now() >= commentaryCooldownUntil) {
    const llm = await callLlm({
      systemPrompt:
        'You are a crisp, energetic cricket commentator. Write EXACTLY ONE short sentence (max 20 words) describing ONLY this delivery from the JSON facts provided. Do NOT mention match totals, past overs, career stats, stadium, or weather. Never invent any fact or number.',
      userPrompt: `Ball facts JSON:\n${JSON.stringify(ballFact)}`,
      temperature: 0.45,
      maxTokens: 60,
    });

    if (llm?.text) {
      const oneLine = llm.text.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
      if (oneLine && oneLine.length <= 200) {
        return { commentary: oneLine, source: llm.provider };
      }
    } else if (getActiveAiProvider() !== 'deterministic') {
      // Back off commentary LLM calls briefly on error/429 so Ask & Moderation keep quota headroom
      commentaryCooldownUntil = Date.now() + 20_000;
    }
  }

  return { commentary: buildFallbackCommentary(ball), source: 'deterministic' };
}

// ---- M5: Chat moderation (fast rule filter + optional LLM pass) ----
const ABUSE_PATTERNS = [
  { regex: /\b(fuck|fucking|fucker|shit|bitch|asshole|bastard|dick|cunt|motherfucker|slut|whore|idiot|moron|retard)\b/i, reason: 'Profanity or abusive language' },
  { regex: /\b(kill yourself|kys|go die|i will kill|rape|terrorist|bomb threat)\b/i, reason: 'Violent threat or self-harm language' },
  { regex: /\b(scam|free crypto|guaranteed fix|match fixed dm|click here to win)\b/i, reason: 'Spam or fraudulent solicitation' },
  { regex: /\b(chutiya|madarchod|behenchod|bsdk|harami|kamina|gandu)\b/i, reason: 'Abusive slang' },
];

export async function moderateChatMessage(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) {
    return { allowed: false, reason: 'Message cannot be empty.', provider: 'rule' };
  }

  // Layer 1: Deterministic fast abuse/threat/spam detection (always works, zero latency)
  for (const rule of ABUSE_PATTERNS) {
    if (rule.regex.test(cleaned)) {
      return { allowed: false, reason: rule.reason, provider: 'rule' };
    }
  }

  // Repeated character spam check (e.g. "aaaaaaaaaaaaaaa" or excessive links)
  if (/(.)\1{11,}/.test(cleaned)) {
    return { allowed: false, reason: 'Spammy repeated characters detected.', provider: 'rule' };
  }

  // Layer 2: Optional LLM moderation for subtle harassment / toxicity
  if (getActiveAiProvider() !== 'deterministic') {
    const llm = await callLlm({
      systemPrompt:
        'You are a strict live-sports chat moderator. Reply ONLY with valid JSON: {"allowed":true} or {"allowed":false,"reason":"short reason"}. Block hate speech, slurs, harassment, threats, sexual abuse, scams, or severe toxicity. Allow normal cricket banter like "boom!", "that was a terrible shot", "come on India!", "oh no dropped it".',
      userPrompt: `Moderate this fan chat message:\n${JSON.stringify(cleaned)}`,
      temperature: 0,
      maxTokens: 60,
    });
    if (llm?.text) {
      try {
        const match = llm.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (parsed.allowed === false) {
            return {
              allowed: false,
              reason: parsed.reason || 'Flagged by AI moderation.',
              provider: llm.provider,
            };
          }
          if (parsed.allowed === true) {
            return { allowed: true, reason: null, provider: llm.provider };
          }
        }
      } catch {
        // fail open only to Layer 1 already passed
      }
    }
  }

  return { allowed: true, reason: null, provider: 'rule' };
}

// ---- M6(b): Grounded "Ask the match" Q&A with anti-hallucination guardrails ----
const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|rain|temperature|humidity|forecast|wind)\b/i,
  /\b(ticket|tickets|price|parking|seat|food|merch|jersey)\b/i,
  /\b(umpire|referee|commentator|broadcast|channel|tv|streaming|hotstar|jiocinema)\b/i,
  /\b(world cup|ipl|career|overall average|all[- ]time|last year|previous match|next match|ranking|icc)\b/i,
  /\b(who will win|predict|prediction|odds|bet|betting|guarantee|future)\b/i,
  /\b(toss|pitch report|coin|salary|net worth|age|wife|born|birthday|height)\b/i,
];

function extractAllowedNumbers(factSheet) {
  const allowed = new Set(['0', '1', '2', '3', '4', '5', '6']);
  const walk = (val) => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      allowed.add(String(val));
      allowed.add(String(Math.round(val)));
      allowed.add(val.toFixed(2));
      allowed.add(val.toFixed(1));
    } else if (typeof val === 'string') {
      const nums = val.match(/\d+(?:\.\d+)?/g);
      if (nums) nums.forEach((n) => allowed.add(n));
    } else if (Array.isArray(val)) {
      val.forEach(walk);
    } else if (val && typeof val === 'object') {
      Object.values(val).forEach(walk);
    }
  };
  walk(factSheet);
  return allowed;
}

function hasInventedNumbers(answerText, allowedNumbers) {
  const nums = answerText.match(/\b\d+(?:\.\d+)?\b/g) || [];
  for (const n of nums) {
    if (!allowedNumbers.has(n)) return n;
  }
  return null;
}

function answerDeterministically(question, facts) {
  const q = String(question || '').trim().toLowerCase();

  if (!q) {
    return {
      answer: 'Please ask a question about the current match — for example, "Who is the top scorer?" or "What is the run rate?"',
      grounded: true,
      refused: true,
      sources: [],
    };
  }

  for (const pat of OUT_OF_SCOPE_PATTERNS) {
    if (pat.test(q)) {
      return {
        answer:
          "I can't answer that because my data only contains recorded ball-by-ball statistics for this match (runs, wickets, overs, batters, bowlers, boundaries, and run rates). I won't guess or invent missing details.",
        grounded: true,
        refused: true,
        sources: ['guardrail:out_of_scope'],
      };
    }
  }

  if (facts.totalBallsRecorded === 0) {
    return {
      answer: 'No deliveries have been recorded in this match yet, so there are no stats to report yet.',
      grounded: true,
      refused: true,
      sources: ['match:empty'],
    };
  }

  const allBatters = facts.innings.flatMap((inn) =>
    inn.batters.map((b) => ({ ...b, team: inn.battingTeam, innings: inn.innings }))
  );
  const allBowlers = facts.innings.flatMap((inn) =>
    inn.bowlers.map((bw) => ({ ...bw, team: inn.bowlingTeam, innings: inn.innings }))
  );

  const activeInn = facts.innings.find((i) => i.innings === facts.currentInnings) || facts.innings[0];

  // Check for specific player name mentioned
  const matchedBatter = allBatters.find((b) => q.includes(b.name.toLowerCase()) || b.name.toLowerCase().split(' ').some((part) => part.length > 2 && q.includes(part)));
  const matchedBowler = allBowlers.find((bw) => q.includes(bw.name.toLowerCase()) || bw.name.toLowerCase().split(' ').some((part) => part.length > 2 && q.includes(part)));

  // Top scorer / most runs
  if (/(top scorer|highest scorer|most runs|leading run|best batter|best batsman|orange cap)/.test(q)) {
    const top = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
    if (!top) {
      return { answer: 'No batter has recorded a run yet.', grounded: true, refused: false, sources: ['batters'] };
    }
    return {
      answer: `The top scorer so far is ${top.name} (${top.team}) with ${top.runs} run${top.runs === 1 ? '' : 's'} off ${top.balls} ball${top.balls === 1 ? '' : 's'} (${top.fours} four${top.fours === 1 ? '' : 's'}, ${top.sixes} six${top.sixes === 1 ? '' : 'es'}, SR ${top.strikeRate}).`,
      grounded: true,
      refused: false,
      sources: [`innings:${top.innings}`, `batter:${top.name}`],
    };
  }

  // Leading wicket-taker / best bowler
  if (/(most wickets|top bowler|best bowler|leading wicket|highest wicket|wicket taker|purple cap)/.test(q)) {
    const top = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0];
    if (!top || top.wickets === 0) {
      return {
        answer: 'No bowler has taken a wicket yet in this match.',
        grounded: true,
        refused: false,
        sources: ['bowlers'],
      };
    }
    return {
      answer: `The leading wicket-taker is ${top.name} (${top.team}) with ${top.wickets} wicket${top.wickets === 1 ? '' : 's'} for ${top.runs} runs in ${top.overs} overs (economy ${top.economy}).`,
      grounded: true,
      refused: false,
      sources: [`innings:${top.innings}`, `bowler:${top.name}`],
    };
  }

  // Highest-scoring over
  if (/(highest over|biggest over|most expensive over|best over|runs in an over)/.test(q)) {
    if (!facts.highestOver) {
      return { answer: 'No overs have been bowled yet.', grounded: true, refused: false, sources: ['overs'] };
    }
    const ho = facts.highestOver;
    return {
      answer: `The highest-scoring over is Over ${ho.over} of Innings ${ho.innings} (${ho.team}), which produced ${ho.runs} runs and ${ho.wickets} wicket${ho.wickets === 1 ? '' : 's'}.`,
      grounded: true,
      refused: false,
      sources: [`innings:${ho.innings}`, `over:${ho.over}`],
    };
  }

  // Sixes / fours / boundaries
  if (/(how many six|total six|sixes|6s)/.test(q)) {
    const mostSixes = [...allBatters].sort((a, b) => b.sixes - a.sixes || b.runs - a.runs)[0];
    const extra = mostSixes && mostSixes.sixes > 0 ? ` ${mostSixes.name} leads with ${mostSixes.sixes}.` : '';
    return {
      answer: `There have been ${facts.totalSixes} six${facts.totalSixes === 1 ? '' : 'es'} hit in this match so far.${extra}`,
      grounded: true,
      refused: false,
      sources: ['boundaries:sixes'],
    };
  }
  if (/(how many four|total four|fours|4s|boundaries)/.test(q)) {
    return {
      answer: `So far the match has ${facts.totalFours} fours and ${facts.totalSixes} sixes (${facts.totalFours + facts.totalSixes} total boundaries).`,
      grounded: true,
      refused: false,
      sources: ['boundaries'],
    };
  }

  // Extras
  if (/(extra|wide|no.?ball)/.test(q)) {
    const totalExtras = facts.innings.reduce((acc, i) => acc + i.extras.total, 0);
    const totalWides = facts.innings.reduce((acc, i) => acc + i.extras.wides, 0);
    const totalNb = facts.innings.reduce((acc, i) => acc + i.extras.noBalls, 0);
    return {
      answer: `There have been ${totalExtras} total extras recorded (${totalWides} wides, ${totalNb} no-balls).`,
      grounded: true,
      refused: false,
      sources: ['extras'],
    };
  }

  // Target / required run rate / need to win
  if (/(target|need to win|required|rrr|chase)/.test(q)) {
    if (facts.target === null) {
      return {
        answer: `Innings 1 is still in progress (${activeInn.battingTeam} ${activeInn.runs}/${activeInn.wickets} in ${activeInn.overs} overs), so no target has been set yet.`,
        grounded: true,
        refused: false,
        sources: ['innings:1'],
      };
    }
    if (facts.status === 'completed') {
      return {
        answer: `Target was ${facts.target}. ${facts.resultText}.`,
        grounded: true,
        refused: false,
        sources: ['result'],
      };
    }
    return {
      answer: `The target is ${facts.target}. ${activeInn.battingTeam} need ${facts.runsRemaining} runs from ${facts.ballsRemaining} ball${facts.ballsRemaining === 1 ? '' : 's'} (required run rate ${facts.requiredRunRate}).`,
      grounded: true,
      refused: false,
      sources: ['innings:2', 'target'],
    };
  }

  // Specific player stats
  if (matchedBatter && (!matchedBowler || /(bat|score|run|strike|four|six)/.test(q))) {
    const status = matchedBatter.out ? `out (${matchedBatter.dismissal})` : 'not out';
    return {
      answer: `${matchedBatter.name} (${matchedBatter.team}, Innings ${matchedBatter.innings}): ${matchedBatter.runs} run${matchedBatter.runs === 1 ? '' : 's'} off ${matchedBatter.balls} ball${matchedBatter.balls === 1 ? '' : 's'} (${matchedBatter.fours} four${matchedBatter.fours === 1 ? '' : 's'}, ${matchedBatter.sixes} six${matchedBatter.sixes === 1 ? '' : 'es'}, SR ${matchedBatter.strikeRate}), ${status}.`,
      grounded: true,
      refused: false,
      sources: [`batter:${matchedBatter.name}`],
    };
  }
  if (matchedBowler) {
    return {
      answer: `${matchedBowler.name} (${matchedBowler.team}, Innings ${matchedBowler.innings}): ${matchedBowler.wickets} wicket${matchedBowler.wickets === 1 ? '' : 's'} for ${matchedBowler.runs} runs in ${matchedBowler.overs} overs (economy ${matchedBowler.economy}, ${matchedBowler.wides} wides, ${matchedBowler.noBalls} no-balls).`,
      grounded: true,
      refused: false,
      sources: [`bowler:${matchedBowler.name}`],
    };
  }

  // Last ball
  if (/(last ball|latest ball|previous ball|what happened)/.test(q) && facts.lastBall) {
    const lb = facts.lastBall;
    const desc = lb.isWicket
      ? `WICKET (${lb.wicketType || 'out'}) of ${lb.batter} bowled by ${lb.bowler}`
      : `${lb.totalRuns} run${lb.totalRuns === 1 ? '' : 's'} (${lb.label}) — ${lb.batter} vs ${lb.bowler}`;
    return {
      answer: `Last recorded delivery (seq #${lb.seq}, ${lb.over - 1}.${lb.ballInOver}): ${desc}.`,
      grounded: true,
      refused: false,
      sources: [`ball:${lb.seq}`],
    };
  }

  // Score / overs / run rate / summary / status
  if (/(score|run rate|crr|over|how many wickets|wickets|status|summary|who is winning|leading)/.test(q)) {
    const inn1 = facts.innings[0];
    const inn2 = facts.innings[1];
    const lines = [`Innings 1: ${inn1.battingTeam} ${inn1.runs}/${inn1.wickets} in ${inn1.overs} overs (RR ${inn1.runRate}).`];
    if (inn2.legalBalls > 0 || inn2.runs > 0) {
      lines.push(`Innings 2: ${inn2.battingTeam} ${inn2.runs}/${inn2.wickets} in ${inn2.overs} overs (RR ${inn2.runRate}).`);
    }
    if (facts.resultText) lines.push(facts.resultText);
    else if (facts.target !== null) lines.push(`Target ${facts.target}: need ${facts.runsRemaining} off ${facts.ballsRemaining} balls.`);
    return {
      answer: lines.join(' '),
      grounded: true,
      refused: false,
      sources: ['scorecard'],
    };
  }

  // Unknown question — refuse cleanly rather than inventing!
  return {
    answer:
      "I can't answer that from the stored match data. Try asking about the score, run rate, top scorer, leading wicket-taker, boundaries, extras, highest over, target, or a specific player in this match.",
    grounded: true,
    refused: true,
    sources: ['guardrail:insufficient_data'],
  };
}

export async function askTheMatch(question, scorecard) {
  const facts = buildFactSheet(scorecard);
  const q = String(question || '').trim();

  // Always check out-of-scope guardrail BEFORE calling any LLM
  for (const pat of OUT_OF_SCOPE_PATTERNS) {
    if (pat.test(q)) {
      return {
        answer:
          "I can't answer that because my data only contains recorded ball-by-ball statistics for this match (runs, wickets, overs, batters, bowlers, boundaries, and run rates). I won't guess or invent missing details.",
        grounded: true,
        refused: true,
        sources: ['guardrail:out_of_scope'],
        provider: 'guardrail',
      };
    }
  }

  if (facts.totalBallsRecorded > 0 && getActiveAiProvider() !== 'deterministic') {
    const allowedNumbers = extractAllowedNumbers(facts);
    const llm = await callLlm({
      systemPrompt: [
        'You are Krikbuzz Live Match Analyst. Answer the user question using ONLY the JSON match data below.',
        'STRICT RULES:',
        '1. NEVER invent, estimate, or extrapolate ANY statistic, name, score, weather, toss, venue detail, or future outcome.',
        '2. Every single number in your answer MUST appear verbatim in the JSON data.',
        '3. If the JSON data cannot answer the question, explicitly refuse with: "I cannot answer that from the recorded match data."',
        '4. Keep the answer concise (1-2 sentences).',
      ].join('\n'),
      userPrompt: `Match Data JSON:\n${JSON.stringify(facts)}\n\nQuestion: ${q}`,
      temperature: 0,
      maxTokens: 160,
    });

    if (llm?.text) {
      const invented = hasInventedNumbers(llm.text, allowedNumbers);
      if (!invented) {
        const refused = /cannot answer|can't answer|not available in the/i.test(llm.text);
        return {
          answer: llm.text,
          grounded: true,
          refused,
          sources: ['match:facts', `llm:${llm.provider}`],
          provider: llm.provider,
        };
      }
      console.warn(`[ai:ask] Blocked ungrounded number "${invented}" from LLM; using deterministic answer.`);
    }
  }

  const fallback = answerDeterministically(q, facts);
  return { ...fallback, provider: 'deterministic' };
}

// ---- G2: Innings summary with 3 verified highlights ----
export async function generateInningsSummary(scorecard, inningsNumber) {
  const inn = scorecard.innings.find((i) => i.innings === inningsNumber);
  if (!inn) return null;

  const topBatter = inn.batters[0] || null;
  const topBowler = inn.bowlers.filter((b) => b.wickets > 0).sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0] || inn.bowlers[0] || null;
  const bestOver = [...inn.oversBreakdown].sort((a, b) => b.runs - a.runs)[0] || null;

  const fallbackHighlights = [
    topBatter
      ? `Top knock: ${topBatter.name} smashed ${topBatter.runs} (${topBatter.balls}) with ${topBatter.fours} fours and ${topBatter.sixes} sixes.`
      : `Team total reached ${inn.runs}/${inn.wickets} in ${inn.overs} overs.`,
    topBowler
      ? `Standout spell: ${topBowler.name} returned ${topBowler.wickets}/${topBowler.runs} in ${topBowler.overs} overs (econ ${topBowler.economy}).`
      : `Extras conceded: ${inn.extras.total} (${inn.extras.wides} wides, ${inn.extras.noBalls} no-balls).`,
    bestOver
      ? `Big over: Over ${bestOver.over} yielded ${bestOver.runs} runs${bestOver.wickets ? ` and ${bestOver.wickets} wicket${bestOver.wickets > 1 ? 's' : ''}` : ''}.`
      : `Boundaries hit: ${inn.fours} fours and ${inn.sixes} sixes.`,
  ];

  const fallbackSummary = `${inn.battingTeamName} posted ${inn.runs}/${inn.wickets} in ${inn.overs} overs (RR ${inn.runRate}) against ${inn.bowlingTeamName}.`;

  if (getActiveAiProvider() !== 'deterministic') {
    const facts = {
      battingTeam: inn.battingTeamName,
      bowlingTeam: inn.bowlingTeamName,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: inn.overs,
      runRate: inn.runRate,
      fours: inn.fours,
      sixes: inn.sixes,
      topBatter,
      topBowler,
      bestOver,
    };
    const allowedNumbers = extractAllowedNumbers(facts);
    const llm = await callLlm({
      systemPrompt:
        'Summarize this completed cricket innings strictly from the JSON facts. Respond ONLY with JSON: {"summary":"1 sentence","highlights":["highlight 1","highlight 2","highlight 3"]}. Use ONLY numbers present in the JSON.',
      userPrompt: JSON.stringify(facts),
      temperature: 0.2,
      maxTokens: 200,
    });
    if (llm?.text) {
      try {
        const match = llm.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          const combined = `${parsed.summary || ''} ${(parsed.highlights || []).join(' ')}`;
          if (
            parsed.summary &&
            Array.isArray(parsed.highlights) &&
            parsed.highlights.length === 3 &&
            !hasInventedNumbers(combined, allowedNumbers)
          ) {
            return {
              summary: parsed.summary,
              highlights: parsed.highlights,
              provider: llm.provider,
            };
          }
        }
      } catch {
        // fall through
      }
    }
  }

  return {
    summary: fallbackSummary,
    highlights: fallbackHighlights,
    provider: 'deterministic',
  };
}
