'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { EMPLOYEES, User } from '@/lib/users';
import { isSupabaseConfigured, Review, supabase } from '@/lib/supabase';
import { formatMonth, getAvatarTone, getInitials } from '@/lib/format';
import ChatWidget from '@/components/ChatWidget';

interface ManagerViewProps {
  manager: User;
}

interface TeamPulse {
  needsAttention: string;
  standouts: string;
  teamPattern: string;
  month: string;
  generatedAt: string;
}

const DIMENSIONS = [
  { key: 'output_quality', label: 'Output Quality' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'teamwork', label: 'Teamwork' },
] as const;

type DimensionKey = (typeof DIMENSIONS)[number]['key'];

const DEFAULT_SCORES: Record<DimensionKey, number> = {
  output_quality: 4,
  attendance: 4,
  teamwork: 4,
};

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function ManagerView({ manager }: ManagerViewProps) {
  const [month, setMonth] = useState(currentMonth);
  const [search, setSearch] = useState('');
  const [employeeId, setEmployeeId] = useState(EMPLOYEES[0].id);
  const [scores, setScores] = useState<Record<DimensionKey, number>>(DEFAULT_SCORES);
  const [comment, setComment] = useState('');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [overrideForm, setOverrideForm] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pulse, setPulse] = useState<TeamPulse | null>(null);
  const [pulseOpen, setPulseOpen] = useState(false);
  const [pulseLoading, setPulseLoading] = useState(false);
  const [pulseError, setPulseError] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [rosterFilter, setRosterFilter] = useState<'all' | 'pending' | 'flagged'>('all');

  const selectedEmployee = useMemo(
    () => EMPLOYEES.find((e) => e.id === employeeId) ?? EMPLOYEES[0],
    [employeeId]
  );

  const loadReviews = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .order('review_month', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      setStatus({ type: 'err', text: `Failed to load reviews: ${error.message}` });
    } else {
      setReviews((data as Review[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase
      .from('reviews')
      .select('*')
      .order('review_month', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setStatus({ type: 'err', text: `Failed to load reviews: ${error.message}` });
        } else {
          setReviews((data as Review[]) ?? []);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const reviewedByEmployee = useMemo(() => {
    const map = new Map<string, Review>();
    for (const r of reviews) {
      if (r.review_month === month && !map.has(r.employee_id)) {
        map.set(r.employee_id, r);
      }
    }
    return map;
  }, [reviews, month]);

  const previousByEmployee = useMemo(() => {
    const map = new Map<string, Review>();
    for (const r of reviews) {
      if (r.review_month < month && !map.has(r.employee_id)) {
        map.set(r.employee_id, r);
      }
    }
    return map;
  }, [reviews, month]);

  const dashboard = useMemo(() => {
    const avgOf = (r: Review) => (r.output_quality + r.attendance + r.teamwork) / 3;
    const currentList = Array.from(reviewedByEmployee.values());
    const flaggedIds = new Set<string>();

    let topPerformer: { name: string; avg: number } | null = null;
    for (const r of currentList) {
      const avg = avgOf(r);
      const prev = previousByEmployee.get(r.employee_id);
      const lowScore = r.output_quality <= 2 || r.attendance <= 2 || r.teamwork <= 2;
      const bigDrop = prev ? avgOf(prev) - avg >= 0.5 : false;
      if (lowScore || bigDrop) flaggedIds.add(r.employee_id);
      if (!topPerformer || avg > topPerformer.avg) {
        topPerformer = { name: r.employee_name, avg };
      }
    }

    const teamAvg =
      currentList.length > 0
        ? currentList.reduce((sum, r) => sum + avgOf(r), 0) / currentList.length
        : null;

    const prevList = currentList
      .map((r) => previousByEmployee.get(r.employee_id))
      .filter((r): r is Review => Boolean(r));
    const prevAvg =
      prevList.length > 0
        ? prevList.reduce((sum, r) => sum + avgOf(r), 0) / prevList.length
        : null;
    const teamDelta = teamAvg !== null && prevAvg !== null ? teamAvg - prevAvg : null;

    const dimAvgs = DIMENSIONS.map(({ key, label }) => ({
      key,
      label,
      avg:
        currentList.length > 0
          ? currentList.reduce((sum, r) => sum + r[key], 0) / currentList.length
          : 0,
    }));

    return { flaggedIds, teamAvg, teamDelta, topPerformer, dimAvgs };
  }, [reviewedByEmployee, previousByEmployee]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EMPLOYEES.filter((e) => {
      if (rosterFilter === 'pending' && reviewedByEmployee.has(e.id)) return false;
      if (rosterFilter === 'flagged' && !dashboard.flaggedIds.has(e.id)) return false;
      if (!q) return true;
      return e.name.toLowerCase().includes(q) || e.title.toLowerCase().includes(q);
    });
  }, [search, rosterFilter, reviewedByEmployee, dashboard.flaggedIds]);

  const chatContext = useMemo(() => {
    const lines = EMPLOYEES.map((e) => {
      const cur = reviewedByEmployee.get(e.id);
      const prev = previousByEmployee.get(e.id);
      if (!cur) {
        return prev
          ? `- ${e.name} (${e.title}): Pending this month (prev avg ${((prev.output_quality + prev.attendance + prev.teamwork) / 3).toFixed(1)})`
          : `- ${e.name} (${e.title}): Pending this month`;
      }
      const avg = ((cur.output_quality + cur.attendance + cur.teamwork) / 3).toFixed(1);
      const prevStr = prev
        ? `, prev avg ${((prev.output_quality + prev.attendance + prev.teamwork) / 3).toFixed(1)}`
        : '';
      return `- ${e.name} (${e.title}): Output ${cur.output_quality}/5, Attendance ${cur.attendance}/5, Teamwork ${cur.teamwork}/5 (avg ${avg}${prevStr}) | "${cur.comment}"`;
    });
    return `Month: ${month} (${reviewedByEmployee.size}/${EMPLOYEES.length} reviewed)\n${lines.join('\n')}`;
  }, [month, reviewedByEmployee, previousByEmployee]);

  const currentReview = reviewedByEmployee.get(employeeId) ?? null;

  const previousReview = useMemo(
    () => reviews.find((r) => r.employee_id === employeeId && r.review_month < month) ?? null,
    [reviews, employeeId, month]
  );

  function resetDraft() {
    setScores(DEFAULT_SCORES);
    setComment('');
    setOverrideForm(false);
    setStatus(null);
  }

  const progressPct = Math.round((reviewedByEmployee.size / EMPLOYEES.length) * 100);

  const nextEmployee = useMemo(() => {
    const idx = EMPLOYEES.findIndex((e) => e.id === employeeId);
    const ordered = [...EMPLOYEES.slice(idx + 1), ...EMPLOYEES.slice(0, idx)];
    return ordered.find((e) => !reviewedByEmployee.has(e.id)) ?? ordered[0] ?? null;
  }, [employeeId, reviewedByEmployee]);

  async function handleAiCoach() {
    setAiLoading(true);
    setStatus(null);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'coach',
          employeeName: selectedEmployee.name,
          scores,
          draftComment: comment,
          previousReview,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        setStatus({ type: 'err', text: data.error || 'AI request failed.' });
      } else {
        setComment(data.text);
      }
    } catch {
      setStatus({ type: 'err', text: 'Could not reach AI endpoint.' });
    } finally {
      setAiLoading(false);
    }
  }

  async function handleTeamPulse() {
    if (reviewedByEmployee.size === 0) return;
    setPulseLoading(true);
    setPulseError(null);

    const entries = EMPLOYEES.flatMap((emp) => {
      const cur = reviewedByEmployee.get(emp.id);
      if (!cur) return [];
      const prev = reviews.find((r) => r.employee_id === emp.id && r.review_month < month);
      const prevAvg = prev
        ? (prev.output_quality + prev.attendance + prev.teamwork) / 3
        : null;
      return [
        {
          employeeName: emp.name,
          title: emp.title,
          output_quality: cur.output_quality,
          attendance: cur.attendance,
          teamwork: cur.teamwork,
          comment: cur.comment,
          prevAvg,
        },
      ];
    });

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'team_pulse',
          month: formatMonth(month, 'long'),
          entries,
        }),
      });
      const data = (await res.json()) as {
        pulse?: { needsAttention: string; standouts: string; teamPattern: string };
        error?: string;
      };
      if (!res.ok || !data.pulse) {
        setPulseError(data.error || 'Team Pulse request failed.');
      } else {
        setPulse({
          ...data.pulse,
          month,
          generatedAt: new Date().toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          }),
        });
      }
    } catch {
      setPulseError('Could not reach AI endpoint.');
    } finally {
      setPulseLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setStatus({ type: 'err', text: 'Supabase is not configured.' });
      return;
    }
    if (!comment.trim()) {
      setStatus({ type: 'err', text: 'Please add a written comment before submitting.' });
      return;
    }

    setSaving(true);
    setStatus(null);
    const payload = {
      employee_id: selectedEmployee.id,
      employee_name: selectedEmployee.name,
      manager_name: manager.name,
      review_month: month,
      output_quality: scores.output_quality,
      attendance: scores.attendance,
      teamwork: scores.teamwork,
      comment: comment.trim(),
    };
    // ponytail: update by PK id / insert instead of upsert onCompositeKey so saves work even if unique index wasn't applied in Supabase
    const { error } = currentReview
      ? await supabase.from('reviews').update(payload).eq('id', currentReview.id)
      : await supabase.from('reviews').insert(payload);

    if (error) {
      setStatus({ type: 'err', text: `Save failed: ${error.message}` });
    } else {
      setScores(DEFAULT_SCORES);
      setComment('');
      setOverrideForm(false);
      setStatus({
        type: 'ok',
        text: `Saved ${formatMonth(month, 'short')} check-in for ${selectedEmployee.name}.`,
      });
      await loadReviews();
    }
    setSaving(false);
  }

  const showForm = !currentReview || overrideForm;

  return (
    <div>
      {/* Unboxed page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-4">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">
            Manager Check-In Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Monthly performance check-ins · {formatMonth(month, 'long')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (pulse && pulse.month === month) {
                setPulseOpen((o) => !o);
              } else {
                setPulseOpen(true);
                handleTeamPulse();
              }
            }}
            disabled={pulseLoading || reviewedByEmployee.size === 0}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 ${
              pulseOpen
                ? 'border-[#0F766E] bg-teal-50/70 text-[#0F766E]'
                : 'border-[#E2E8F0] bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <svg
              className="h-4 w-4 text-[#0F766E]"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
            {pulseLoading ? 'Analyzing…' : 'Team Pulse'}
          </button>

          <button
            type="button"
            onClick={() => setChatOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition ${
              chatOpen
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-[#E2E8F0] bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <svg
              className={`h-4 w-4 ${chatOpen ? 'text-white' : 'text-[#0F766E]'}`}
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 2c-4.418 0-8 3.134-8 7 0 1.88.85 3.588 2.238 4.844l-.657 2.628a.75.75 0 00.985.887l2.927-1.097A8.93 8.93 0 0010 16c4.418 0 8-3.134 8-7s-3.582-7-8-7z"
                clipRule="evenodd"
              />
            </svg>
            Ask about team
          </button>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <span className="font-medium">Month</span>
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setPulse(null);
                setPulseError(null);
                setPulseOpen(false);
                resetDraft();
              }}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#0F766E] focus:outline-none"
            />
          </label>
        </div>
      </div>

      {/* Team Pulse Slide-Over Drawer */}
      {pulseOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/20 backdrop-blur-[1px]"
            onClick={() => setPulseOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-label="Team Pulse"
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Team Pulse · {formatMonth(month, 'long')}
                </h2>
                <p className="text-xs text-slate-400">
                  Based on {reviewedByEmployee.size} check-in
                  {reviewedByEmployee.size === 1 ? '' : 's'}
                  {pulse && pulse.month === month ? ` · Generated ${pulse.generatedAt}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTeamPulse}
                  disabled={pulseLoading || reviewedByEmployee.size === 0}
                  className="rounded px-2 py-1 text-xs font-medium text-[#0F766E] hover:bg-teal-50 disabled:opacity-50"
                >
                  {pulseLoading ? 'Analyzing…' : 'Refresh'}
                </button>
                <button
                  type="button"
                  onClick={() => setPulseOpen(false)}
                  aria-label="Close Team Pulse"
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto p-5">
              {pulseLoading && (
                <p className="text-sm text-slate-500">Analyzing team check-ins…</p>
              )}
              {pulseError && (
                <p className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                  {pulseError}
                </p>
              )}
              {!pulseLoading && pulse && pulse.month === month && (
                <>
                  <div className="rounded-lg border border-amber-200/70 bg-amber-50/40 p-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                      Needs Attention
                    </h3>
                    <p className="mt-1.5 text-sm leading-[1.6] text-slate-700">
                      {pulse.needsAttention}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/40 p-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      Standouts to Recognize
                    </h3>
                    <p className="mt-1.5 text-sm leading-[1.6] text-slate-700">{pulse.standouts}</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Team-Wide Pattern
                    </h3>
                    <p className="mt-1.5 text-sm leading-[1.6] text-slate-700">
                      {pulse.teamPattern}
                    </p>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Manager KPI Overview Strip */}
      <section className="mt-4 rounded-lg border border-[#E2E8F0] bg-white">
        <div className="grid grid-cols-2 divide-y divide-slate-100 md:grid-cols-4 md:divide-x md:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Completion
            </p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
                {reviewedByEmployee.size}
                <span className="text-sm font-normal text-slate-400">/{EMPLOYEES.length}</span>
              </span>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 tabular-nums text-[11px] font-medium text-[#0F766E]">
                {progressPct}%
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#0F766E] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Team Average
            </p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
                {dashboard.teamAvg !== null ? dashboard.teamAvg.toFixed(1) : '—'}
                {dashboard.teamAvg !== null && (
                  <span className="text-sm font-normal text-slate-400">/5</span>
                )}
              </span>
              {dashboard.teamDelta !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 tabular-nums text-[11px] font-medium ${
                    dashboard.teamDelta > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : dashboard.teamDelta < 0
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {dashboard.teamDelta > 0
                    ? `+${dashboard.teamDelta.toFixed(1)}`
                    : dashboard.teamDelta.toFixed(1)}{' '}
                  MoM
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRosterFilter((f) => (f === 'flagged' ? 'all' : 'flagged'))}
            className={`p-4 text-left transition hover:bg-slate-50/80 ${
              rosterFilter === 'flagged' ? 'bg-amber-50/50' : ''
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Needs Attention
            </p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                className={`tabular-nums text-2xl font-semibold tracking-tight ${
                  dashboard.flaggedIds.size > 0 ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {dashboard.flaggedIds.size}
              </span>
              <span className="text-xs text-slate-500">
                {rosterFilter === 'flagged' ? 'Filtering roster' : 'Click to filter'}
              </span>
            </div>
          </button>

          <div className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Top Performer
            </p>
            {dashboard.topPerformer ? (
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-semibold text-slate-900">
                  {dashboard.topPerformer.name}
                </span>
                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 tabular-nums text-[11px] font-medium text-emerald-700">
                  {dashboard.topPerformer.avg.toFixed(1)}/5
                </span>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-400">No reviews yet</p>
            )}
          </div>
        </div>

        {reviewedByEmployee.size > 0 && (
          <div className="grid grid-cols-1 divide-y divide-slate-100 border-t border-slate-100 bg-slate-50/50 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {dashboard.dimAvgs.map((d) => (
              <div key={d.key} className="px-4 py-2.5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">{d.label}</span>
                  <span className="tabular-nums font-semibold text-slate-800">
                    {d.avg.toFixed(1)}
                    <span className="font-normal text-slate-400">/5</span>
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#0F766E] transition-all"
                    style={{ width: `${(d.avg / 5) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2-column master-detail workspace */}
      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        {/* Left rail: 20-employee roster */}
        <aside className="flex flex-col rounded-lg border border-[#E2E8F0] bg-white">
          <div className="border-b border-slate-100 p-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter team members..."
              className="w-full rounded-md border border-[#E2E8F0] bg-[#F8F8F7] px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
            <div className="mt-2.5 flex gap-1">
              {(
                [
                  { id: 'all', label: `All (${EMPLOYEES.length})` },
                  { id: 'pending', label: `Pending (${EMPLOYEES.length - reviewedByEmployee.size})` },
                  { id: 'flagged', label: `Flagged (${dashboard.flaggedIds.size})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRosterFilter(tab.id)}
                  className={`flex-1 rounded px-2 py-1 text-[11px] font-medium transition ${
                    rosterFilter === tab.id
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <ul className="scrollbar-thin max-h-[520px] divide-y divide-slate-100 overflow-y-auto">
            {loading ? (
              <li className="px-3 py-4 text-xs text-slate-500">Loading roster…</li>
            ) : filteredEmployees.length === 0 ? (
              <li className="px-3 py-4 text-xs text-slate-500">No matching employees.</li>
            ) : (
              filteredEmployees.map((emp) => {
                const done = reviewedByEmployee.has(emp.id);
                const active = emp.id === employeeId;
                return (
                  <li key={emp.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setEmployeeId(emp.id);
                        resetDraft();
                      }}
                      className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition ${
                        active
                          ? 'border-l-2 border-[#0F766E] bg-teal-50/40'
                          : 'border-l-2 border-transparent hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ${getAvatarTone(
                            emp.id
                          )}`}
                        >
                          {getInitials(emp.name)}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm ${
                              active ? 'font-semibold text-slate-900' : 'font-medium text-slate-800'
                            }`}
                          >
                            {emp.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">{emp.title}</p>
                        </div>
                      </div>
                      {done ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          {(() => {
                            const r = reviewedByEmployee.get(emp.id)!;
                            const avg = (r.output_quality + r.attendance + r.teamwork) / 3;
                            const flagged = dashboard.flaggedIds.has(emp.id);
                            return (
                              <span
                                className={`rounded px-1.5 py-0.5 tabular-nums text-[11px] font-medium ${
                                  flagged
                                    ? 'bg-amber-50 text-amber-700'
                                    : avg >= 4
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {avg.toFixed(1)}
                              </span>
                            );
                          })()}
                          <svg
                            className="h-4 w-4 text-emerald-600"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            aria-label="Reviewed"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                      ) : (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-slate-300"
                          aria-label="Pending"
                        />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </aside>

        {/* Right workspace */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ${getAvatarTone(
                  selectedEmployee.id
                )}`}
              >
                {getInitials(selectedEmployee.name)}
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">{selectedEmployee.name}</h2>
                <p className="text-xs text-slate-500">{selectedEmployee.title}</p>
              </div>
            </div>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                currentReview
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {currentReview ? `Reviewed · ${formatMonth(month, 'short')}` : 'Pending review'}
            </span>
          </div>

          {previousReview ? (
            <div className="mt-4 border-l-2 border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
              <span className="font-semibold text-slate-800">
                Last check-in ({formatMonth(previousReview.review_month, 'short')}):
              </span>{' '}
              Output {previousReview.output_quality}/5 · Attendance {previousReview.attendance}/5 ·
              Teamwork {previousReview.teamwork}/5 — &ldquo;{previousReview.comment}&rdquo;
            </div>
          ) : (
            <div className="mt-4 border-l-2 border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">Last check-in:</span> No prior month on
              record (first check-in).
            </div>
          )}

          {currentReview && !showForm ? (
            <div className="mt-5 space-y-5">
              <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-md border border-[#E2E8F0] bg-[#F8F8F7] py-3.5">
                {DIMENSIONS.map(({ key, label }) => {
                  const val = currentReview[key];
                  const prevVal = previousReview ? previousReview[key] : null;
                  const delta = prevVal !== null ? val - prevVal : null;
                  return (
                    <div key={key} className="px-4 text-center">
                      <p className="text-xs text-slate-500">{label}</p>
                      <div className="mt-1 flex items-baseline justify-center gap-1.5">
                        <span className="tabular-nums text-lg font-semibold text-slate-900">
                          {val}
                          <span className="text-xs font-normal text-slate-400">/5</span>
                        </span>
                        <span
                          title={delta === null ? 'No prior check-in to compare' : undefined}
                          className={`tabular-nums text-[11px] font-medium ${
                            delta !== null && delta > 0
                              ? 'text-emerald-700'
                              : delta !== null && delta < 0
                                ? 'text-amber-700'
                                : 'text-slate-400'
                          }`}
                        >
                          {delta === null
                            ? '—'
                            : delta > 0
                              ? `↑ ${delta}`
                              : delta < 0
                                ? `↓ ${Math.abs(delta)}`
                                : '—'}
                        </span>
                      </div>
                      <div className="mx-auto mt-2 flex max-w-[100px] gap-1" aria-hidden="true">
                        {[1, 2, 3, 4, 5].map((seg) => (
                          <span
                            key={seg}
                            className={`h-1.5 flex-1 rounded-full ${
                              seg <= val
                                ? val <= 2
                                  ? 'bg-amber-500'
                                  : 'bg-[#0F766E]'
                                : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700">Written Feedback</p>
                <p className="mt-1.5 text-sm leading-[1.6] text-slate-700">
                  {currentReview.comment}
                </p>
                <p className="mt-3 text-xs text-slate-400">
                  Submitted by {currentReview.manager_name} ·{' '}
                  {new Date(currentReview.created_at).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setScores({
                      output_quality: currentReview.output_quality,
                      attendance: currentReview.attendance,
                      teamwork: currentReview.teamwork,
                    });
                    setComment(currentReview.comment);
                    setOverrideForm(true);
                    setStatus(null);
                  }}
                  className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-[#0F766E] hover:underline"
                >
                  Edit check-in
                </button>
                {nextEmployee && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmployeeId(nextEmployee.id);
                      resetDraft();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#115E59]"
                  >
                    Review next: {nextEmployee.name} →
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              {/* De-boxed rating controls with segmented bars */}
              <div className="divide-y divide-slate-100">
                {DIMENSIONS.map(({ key, label }) => (
                  <div
                    key={key}
                    className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="text-sm font-medium text-slate-800">{label}</span>
                    <div>
                      <div
                        role="group"
                        aria-label={label}
                        className="inline-flex rounded-md border border-[#E2E8F0] bg-slate-100 p-0.5"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setScores((s) => ({ ...s, [key]: n }))}
                            className={`h-8 w-10 rounded-[5px] tabular-nums text-sm transition ${
                              scores[key] === n
                                ? 'bg-[#0F766E] font-semibold text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                        <span>Needs support</span>
                        <span>Exceeds</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Integrated textarea with bottom toolbar */}
              <div>
                <label htmlFor="comment-box" className="block text-sm font-medium text-slate-800">
                  Written Feedback
                </label>
                <div className="mt-1.5 overflow-hidden rounded-md border border-[#E2E8F0] focus-within:border-[#0F766E]">
                  <textarea
                    id="comment-box"
                    rows={4}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add rough notes or full feedback..."
                    className="block w-full resize-y border-0 bg-white px-3 py-2.5 text-sm leading-[1.6] text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-3 py-1.5">
                    <span className="tabular-nums text-xs text-slate-400">
                      {comment.length} chars
                    </span>
                    <button
                      type="button"
                      onClick={handleAiCoach}
                      disabled={aiLoading}
                      className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 disabled:opacity-50"
                    >
                      <svg
                        className="h-3.5 w-3.5 text-slate-500"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                      </svg>
                      {aiLoading
                        ? 'Drafting…'
                        : comment.trim()
                          ? 'Polish notes'
                          : 'Draft from scores'}
                    </button>
                  </div>
                </div>
              </div>

              {status && (
                <p
                  className={`rounded-md px-3 py-2 text-sm ${
                    status.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-rose-50 text-rose-800'
                  }`}
                >
                  {status.text}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                {currentReview && (
                  <button
                    type="button"
                    onClick={resetDraft}
                    className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving || !isSupabaseConfigured}
                  className="rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#115E59] disabled:opacity-50"
                >
                  {saving ? 'Submitting…' : currentReview ? 'Update Review' : 'Submit Review'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      <ChatWidget
        role="manager"
        userName={manager.name}
        month={month}
        context={chatContext}
        open={chatOpen}
        onOpenChange={setChatOpen}
      />
    </div>
  );
}
