'use client';

import { useEffect, useMemo, useState } from 'react';
import { User } from '@/lib/users';
import { Review, supabase } from '@/lib/supabase';
import { formatMonth } from '@/lib/format';
import ChatWidget from '@/components/ChatWidget';

interface EmployeeViewProps {
  employee: User;
}

interface Digest {
  strengths: string;
  trend: string;
  nextFocus: string;
  generatedAt: string;
}

function scoreTone(score: number): string {
  if (score >= 4) return 'bg-emerald-50 text-emerald-800 ring-emerald-200/70';
  if (score === 3) return 'bg-slate-100 text-slate-700 ring-slate-200';
  return 'bg-amber-50 text-amber-800 ring-amber-200';
}

export default function EmployeeView({ employee }: EmployeeViewProps) {
  const [prevEmployeeId, setPrevEmployeeId] = useState(employee.id);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);
  const [digest, setDigest] = useState<Digest | null>(null);
  const [digestLoading, setDigestLoading] = useState(false);

  if (prevEmployeeId !== employee.id) {
    setPrevEmployeeId(employee.id);
    setReviews([]);
    setLoading(Boolean(supabase));
    setError(null);
    setDigest(null);
    setDigestLoading(false);
  }

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase
      .from('reviews')
      .select('*')
      .eq('employee_id', employee.id)
      .order('review_month', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) {
          setError(err.message);
        } else {
          setReviews((data as Review[]) ?? []);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [employee.id]);

  const kpi = useMemo(() => {
    if (reviews.length === 0) return null;
    const avgOf = (r: Review) => (r.output_quality + r.attendance + r.teamwork) / 3;
    const latest = reviews[0];
    const latestVal = avgOf(latest);

    const windowReviews = reviews.slice(0, 6).slice().reverse();
    const first = windowReviews[0];
    const firstVal = avgOf(first);
    const delta = windowReviews.length > 1 ? latestVal - firstVal : null;

    const dims = [
      {
        label: 'Output Quality',
        avg: reviews.reduce((s, r) => s + r.output_quality, 0) / reviews.length,
      },
      {
        label: 'Attendance',
        avg: reviews.reduce((s, r) => s + r.attendance, 0) / reviews.length,
      },
      {
        label: 'Teamwork',
        avg: reviews.reduce((s, r) => s + r.teamwork, 0) / reviews.length,
      },
    ];
    const strongest = dims.reduce((best, cur) => (cur.avg > best.avg ? cur : best), dims[0]);

    const points = windowReviews.map((r) => ({
      label: formatMonth(r.review_month, 'short'),
      val: Number(avgOf(r).toFixed(1)),
    }));

    return {
      latestAvg: latestVal.toFixed(1),
      delta,
      sinceLabel: formatMonth(first.review_month, 'short').split(' ')[0],
      strongest,
      points,
    };
  }, [reviews]);

  const chatContext = useMemo(() => {
    if (reviews.length === 0) return 'No monthly reviews on record yet.';
    return reviews
      .slice(0, 6)
      .map(
        (r) =>
          `- ${r.review_month}: Output ${r.output_quality}/5, Attendance ${r.attendance}/5, Teamwork ${r.teamwork}/5 | "${r.comment}"`
      )
      .join('\n');
  }, [reviews]);

  async function handleDigest() {
    setDigestLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'digest',
          employeeName: employee.name,
          reviews,
        }),
      });
      const data = (await res.json()) as {
        digest?: { strengths: string; trend: string; nextFocus: string };
        error?: string;
      };
      if (!res.ok || !data.digest) {
        setError(data.error || 'Summary request failed.');
      } else {
        setDigest({
          ...data.digest,
          generatedAt: new Date().toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          }),
        });
      }
    } catch {
      setError('Could not reach AI endpoint.');
    } finally {
      setDigestLoading(false);
    }
  }

  return (
    <div>
      {/* Unboxed page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-4">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">
            {employee.name} — Score History
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {employee.title} · {reviews.length} monthly check-in{reviews.length === 1 ? '' : 's'}
            {kpi && (
              <>
                {' '}
                · Latest avg{' '}
                <span className="tabular-nums font-semibold text-slate-800">{kpi.latestAvg}</span>
                <span className="text-slate-400">/5</span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDigest}
          disabled={digestLoading || reviews.length === 0}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
        >
          <svg
            className="h-4 w-4 text-[#0F766E]"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h4a1 1 0 100-2H7z"
              clipRule="evenodd"
            />
          </svg>
          {digestLoading ? 'Generating…' : 'Performance Summary'}
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          {error}
        </p>
      )}

      {digest && (
        <section className="mt-6 rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-medium text-slate-900">Performance Summary</h2>
            <span className="text-xs text-slate-400">Generated {digest.generatedAt}</span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Strengths
              </h3>
              <p className="mt-1.5 text-sm leading-[1.6] text-slate-700">{digest.strengths}</p>
            </div>
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Trend
              </h3>
              <p className="mt-1.5 text-sm leading-[1.6] text-slate-700">{digest.trend}</p>
            </div>
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Next Month Focus
              </h3>
              <p className="mt-1.5 text-sm leading-[1.6] text-slate-700">{digest.nextFocus}</p>
            </div>
          </div>
        </section>
      )}

      {kpi && (
        <section className="mt-6 grid grid-cols-1 divide-y divide-slate-100 rounded-lg border border-[#E2E8F0] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Latest Average
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
                {kpi.latestAvg}
                <span className="text-sm font-normal text-slate-400">/5</span>
              </span>
              {kpi.delta !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 tabular-nums text-[11px] font-medium ${
                    kpi.delta > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : kpi.delta < 0
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {kpi.delta > 0 ? `+${kpi.delta.toFixed(1)}` : kpi.delta.toFixed(1)} since{' '}
                  {kpi.sinceLabel}
                </span>
              )}
            </div>
          </div>

          <div className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Strongest Area
            </p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">{kpi.strongest.label}</span>
              <span className="tabular-nums text-xs font-medium text-slate-600">
                {kpi.strongest.avg.toFixed(1)} avg
              </span>
            </div>
            <div className="mt-2.5 flex gap-1" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((seg) => (
                <span
                  key={seg}
                  className={`h-1.5 flex-1 rounded-full ${
                    seg <= Math.round(kpi.strongest.avg) ? 'bg-[#0F766E]' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {kpi.points.length}-Month Trajectory
              </p>
              {kpi.points.length > 1 && (
                <span className="tabular-nums text-[11px] text-slate-400">
                  {kpi.points.map((p) => p.val.toFixed(1)).join(' → ')}
                </span>
              )}
            </div>
            {kpi.points.length > 1 ? (
              <svg
                viewBox="0 0 180 40"
                className="mt-2 h-10 w-full overflow-visible"
                aria-label="Score trajectory sparkline"
              >
                {(() => {
                  const w = 180;
                  const h = 32;
                  const padX = 6;
                  const padY = 4;
                  const step = (w - padX * 2) / (kpi.points.length - 1);
                  const coords = kpi.points.map((p, i) => {
                    const x = padX + i * step;
                    const y = padY + ((5 - p.val) / 4) * (h - padY * 2);
                    return { x, y, val: p.val };
                  });
                  const d = coords
                    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
                    .join(' ');
                  return (
                    <>
                      <path
                        d={d}
                        fill="none"
                        stroke="#0F766E"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {coords.map((c, i) => (
                        <circle
                          key={i}
                          cx={c.x}
                          cy={c.y}
                          r={i === coords.length - 1 ? 3.5 : 2.5}
                          fill={i === coords.length - 1 ? '#0F766E' : '#ffffff'}
                          stroke="#0F766E"
                          strokeWidth="1.75"
                        />
                      ))}
                    </>
                  );
                })()}
              </svg>
            ) : (
              <p className="mt-2.5 text-xs text-slate-500">
                Add another monthly review to plot trend.
              </p>
            )}
          </div>
        </section>
      )}

      <section className="mt-6 rounded-lg border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-sm font-medium text-slate-900">Monthly Timeline</h2>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Loading timeline…</p>
        ) : reviews.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No reviews yet. Ask your manager to submit your first monthly check-in.
          </p>
        ) : (
          <ol className="relative ml-1.5 mt-5 space-y-8 border-l border-slate-200 pl-6">
            {reviews.map((r, idx) => {
              const avg = ((r.output_quality + r.attendance + r.teamwork) / 3).toFixed(1);
              const isLatest = idx === 0;
              return (
                <li key={r.id} className="relative">
                  <span
                    className={`absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full ${
                      isLatest
                        ? 'bg-[#0F766E] ring-4 ring-white'
                        : 'border-2 border-slate-300 bg-white'
                    }`}
                  />

                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {formatMonth(r.review_month, 'long')}
                    </span>
                    <span className="tabular-nums text-sm">
                      <span className="font-semibold text-slate-900">{avg}</span>
                      <span className="text-slate-400">/5 avg</span>
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                    <span
                      className={`rounded-md px-2 py-1 ring-1 ${scoreTone(r.output_quality)}`}
                    >
                      Output Quality:{' '}
                      <strong className="tabular-nums">{r.output_quality}/5</strong>
                    </span>
                    <span className={`rounded-md px-2 py-1 ring-1 ${scoreTone(r.attendance)}`}>
                      Attendance: <strong className="tabular-nums">{r.attendance}/5</strong>
                    </span>
                    <span className={`rounded-md px-2 py-1 ring-1 ${scoreTone(r.teamwork)}`}>
                      Teamwork: <strong className="tabular-nums">{r.teamwork}/5</strong>
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-[1.6] text-slate-700">{r.comment}</p>
                  <p className="mt-3 text-xs text-slate-400">
                    Reviewed by {r.manager_name} ·{' '}
                    {new Date(r.created_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <ChatWidget
        role="employee"
        userName={employee.name}
        context={chatContext}
      />
    </div>
  );
}
