import { NextRequest, NextResponse } from 'next/server';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

interface Scores {
  output_quality: number;
  attendance: number;
  teamwork: number;
}

interface ReviewSummary {
  review_month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
}

export interface DigestResult {
  strengths: string;
  trend: string;
  nextFocus: string;
}

export interface TeamPulseResult {
  needsAttention: string;
  standouts: string;
  teamPattern: string;
}

interface TeamPulseEntry {
  employeeName: string;
  title: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  prevAvg?: number | null;
}

function buildPrompt(body: Record<string, unknown>): string | null {
  if (body.mode === 'coach') {
    const employeeName = String(body.employeeName || '');
    const scores = body.scores as Scores | undefined;
    const draftComment = String(body.draftComment || '').trim();
    const prev = body.previousReview as ReviewSummary | null | undefined;
    if (!employeeName || !scores) return null;

    const prevLine = prev
      ? `Previous review (${prev.review_month}): Output ${prev.output_quality}/5, Attendance ${prev.attendance}/5, Teamwork ${prev.teamwork}/5. Comment: "${prev.comment}"`
      : 'No prior review on record.';

    return [
      `You are helping a manager at Crystal Group (a cold-chain logistics company) write a monthly performance check-in.`,
      `Employee: ${employeeName}`,
      `This month's scores (1-5): Output Quality ${scores.output_quality}/5, Attendance ${scores.attendance}/5, Teamwork ${scores.teamwork}/5.`,
      prevLine,
      draftComment
        ? `Manager's rough notes/draft: "${draftComment}"`
        : 'Manager has not written notes yet.',
      `Write a clear, constructive, specific 2-3 sentence review comment grounded in the scores (and month-over-month change if relevant). Avoid generic corporate fluff. Return only plain text.`,
    ].join('\n');
  }

  if (body.mode === 'digest') {
    const employeeName = String(body.employeeName || '');
    const reviews = body.reviews as ReviewSummary[] | undefined;
    if (!employeeName || !Array.isArray(reviews) || reviews.length === 0) return null;

    const history = reviews
      .slice(0, 6)
      .map(
        (r) =>
          `- ${r.review_month}: Output ${r.output_quality}/5, Attendance ${r.attendance}/5, Teamwork ${r.teamwork}/5 | "${r.comment}"`
      )
      .join('\n');

    return [
      `Summarize monthly performance check-ins for ${employeeName} at Crystal Group.`,
      `Review history (newest first):\n${history}`,
      `Return ONLY valid JSON with these 3 plain-text string keys (no markdown, no asterisks):`,
      `{"strengths":"1-2 sentences on consistent strengths","trend":"1-2 sentences on how scores/feedback moved over time","nextFocus":"1 concrete action for next month"}`,
    ].join('\n');
  }

  if (body.mode === 'team_pulse') {
    const month = String(body.month || '');
    const entries = body.entries as TeamPulseEntry[] | undefined;
    if (!month || !Array.isArray(entries) || entries.length === 0) return null;

    const lines = entries.map((e) => {
      const avg = (e.output_quality + e.attendance + e.teamwork) / 3;
      const deltaStr =
        typeof e.prevAvg === 'number'
          ? `, prev avg ${e.prevAvg.toFixed(1)}, delta ${(avg - e.prevAvg >= 0 ? '+' : '') + (avg - e.prevAvg).toFixed(1)}`
          : '';
      return `- ${e.employeeName} (${e.title}): Output ${e.output_quality}/5, Attendance ${e.attendance}/5, Teamwork ${e.teamwork}/5 (avg ${avg.toFixed(1)}${deltaStr}) | "${e.comment}"`;
    });

    return [
      `Create a concise monthly leadership briefing for Crystal Group (cold-chain logistics) for ${month} based on ${entries.length} employee check-ins.`,
      `Check-ins:\n${lines.join('\n')}`,
      `Return ONLY valid JSON with these 3 plain-text string keys (no markdown, no asterisks):`,
      `{"needsAttention":"Employees whose scores dropped from last month or scored <= 2 on any dimension, with the likely reason from their comments (or 'None flagged this month.' if none).","standouts":"Top performers or biggest month-over-month improvers to recognize, naming specific people.","teamPattern":"1-2 sentences on cross-cutting operational or dimension trends across the team."}`,
    ].join('\n');
  }

  if (body.mode === 'chat') {
    const role = body.role === 'manager' ? 'manager' : 'employee';
    const userName = String(body.userName || '').trim();
    const month = String(body.month || '').trim();
    const context = String(body.context || '').trim();
    const messages = body.messages as Array<{ role?: string; text?: string }> | undefined;
    if (!Array.isArray(messages) || messages.length === 0) return null;

    const transcript = messages
      .slice(-8)
      .map((m) => `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${String(m.text || '').trim()}`)
      .join('\n');

    return [
      `You are Crystal Assistant, a concise HR & performance check-in assistant for Crystal Group (cold-chain logistics).`,
      `Current user: ${userName || 'Team Member'} (${role})${month ? `, viewing month ${month}` : ''}.`,
      context
        ? `Grounded check-in data (use ONLY this data when citing scores or people):\n${context}`
        : 'No check-in records are loaded yet.',
      `Conversation:\n${transcript}`,
      `Reply to the latest User message in 2-5 concise, plain-text sentences (no markdown **asterisks**). If asked about data not present above, say so clearly.`,
    ].join('\n\n');
  }

  return null;
}

function extractJsonStringField(raw: string, key: string): string {
  const match = raw.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)(?:"|$)`, 'i'));
  if (!match) return '';
  return match[1].replace(/\\"/g, '"').replace(/\\n/g, ' ').replace(/\*\*/g, '').trim();
}

function parseStructuredJson<K extends string>(
  raw: string,
  keys: readonly K[],
  linePrefixes: Record<K, RegExp>
): Record<K, string> {
  const cleaned = raw.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  const jsonCandidate = cleaned.match(/\{[\s\S]*\}/)?.[0] ?? cleaned;
  const cleanText = (v: unknown) => String(v ?? '').replace(/\*\*/g, '').trim();

  try {
    const parsed = JSON.parse(jsonCandidate) as Partial<Record<K, unknown>>;
    if (keys.some((k) => parsed[k])) {
      return Object.fromEntries(keys.map((k) => [k, cleanText(parsed[k])])) as Record<K, string>;
    }
  } catch {
    // Fallback: extract JSON key/value strings or labeled lines if truncated/non-JSON
  }

  const fromJsonFields = Object.fromEntries(
    keys.map((k) => [k, extractJsonStringField(cleaned, k)])
  ) as Record<K, string>;
  if (keys.some((k) => fromJsonFields[k])) {
    return fromJsonFields;
  }

  const strip = (s: string) => s.replace(/\*\*/g, '').replace(/^[-*]\s*/, '').trim();
  const lines = cleaned
    .split('\n')
    .map(strip)
    .filter((l) => l && l !== '{' && l !== '}');

  return Object.fromEntries(
    keys.map((k, idx) => {
      const prefix = linePrefixes[k];
      const match = lines.find((l) => prefix.test(l));
      return [k, match ? match.replace(prefix, '').trim() : (lines[idx] ?? '')];
    })
  ) as Record<K, string>;
}

function parseDigest(raw: string): DigestResult {
  return parseStructuredJson(raw, ['strengths', 'trend', 'nextFocus'] as const, {
    strengths: /^strengths:\s*/i,
    trend: /^trend:\s*/i,
    nextFocus: /^next\s*month\s*focus:\s*/i,
  });
}

function parseTeamPulse(raw: string): TeamPulseResult {
  return parseStructuredJson(raw, ['needsAttention', 'standouts', 'teamPattern'] as const, {
    needsAttention: /^needs\s*attention:\s*/i,
    standouts: /^standouts(?:\s*to\s*recognize)?:\s*/i,
    teamPattern: /^team(?:-wide)?\s*pattern:\s*/i,
  });
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured on the server.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const prompt = body ? buildPrompt(body) : null;
  if (!prompt || !body) {
    return NextResponse.json({ error: 'Invalid AI request payload.' }, { status: 400 });
  }

  const isJsonMode = body.mode === 'digest' || body.mode === 'team_pulse';
  const generationConfig: Record<string, unknown> = {
    temperature: 0.3,
    maxOutputTokens: isJsonMode ? 700 : body.mode === 'chat' ? 450 : 280,
  };
  if (isJsonMode) {
    generationConfig.responseMimeType = 'application/json';
  }

  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return NextResponse.json(
      { error: `Gemini API error (${res.status}): ${errText.slice(0, 200)}` },
      { status: 502 }
    );
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    return NextResponse.json({ error: 'Empty response from Gemini.' }, { status: 502 });
  }

  if (body.mode === 'digest') {
    return NextResponse.json({ digest: parseDigest(text) });
  }

  if (body.mode === 'team_pulse') {
    return NextResponse.json({ pulse: parseTeamPulse(text) });
  }

  return NextResponse.json({ text });
}
