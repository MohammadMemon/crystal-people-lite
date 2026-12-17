'use client';

import { useState } from 'react';
import { ALL_USERS, EMPLOYEES, MANAGER, User } from '@/lib/users';
import { getAvatarTone, getInitials } from '@/lib/format';

interface LoginViewProps {
  onLogin: (user: User) => void;
}

const DEMO_CARDS = [
  {
    user: MANAGER,
    badge: 'Manager View',
    preview: 'Review 20 team members, score performance, and draft feedback.',
  },
  {
    user: EMPLOYEES[0],
    badge: 'Employee View',
    preview: 'View monthly score history, trends, and performance summary.',
  },
];

export default function LoginView({ onLogin }: LoginViewProps) {
  const [selectedId, setSelectedId] = useState(MANAGER.id);
  const selectedUser = ALL_USERS.find((u) => u.id === selectedId) ?? MANAGER;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onLogin(selectedUser);
  }

  return (
    <div className="w-full max-w-md">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E] text-xs font-semibold text-white">
            CP
          </span>
          <div>
            <h1 className="text-lg font-semibold leading-tight text-slate-900">
              Sign in to Crystal People
            </h1>
            <p className="text-xs text-slate-500">Monthly check-ins for operations teams</p>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          {DEMO_CARDS.map(({ user: demoUser, badge, preview }) => (
            <button
              key={demoUser.id}
              type="button"
              onClick={() => onLogin(demoUser)}
              className="group flex w-full items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-left transition hover:border-teal-600/50 hover:bg-teal-50/30"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ${getAvatarTone(
                    demoUser.id
                  )}`}
                >
                  {getInitials(demoUser.name)}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{demoUser.name}</span>
                    <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-[#0F766E]">
                      {badge}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{preview}</p>
                </div>
              </div>
              <span className="shrink-0 text-sm text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0F766E]">
                →
              </span>
            </button>
          ))}
        </div>

        <div className="my-5 flex items-center">
          <div className="flex-1 border-t border-slate-200" />
          <span className="mx-3 shrink-0 text-xs text-slate-400">
            or sign in as another team member
          </span>
          <div className="flex-1 border-t border-slate-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="user-select" className="sr-only">
              Team Member
            </label>
            <select
              id="user-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:outline-none"
            >
              <optgroup label="Manager">
                <option value={MANAGER.id}>
                  {MANAGER.name} — {MANAGER.title}
                </option>
              </optgroup>
              <optgroup label="Employees (20)">
                {EMPLOYEES.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.title}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <button
            type="submit"
            className="w-full rounded-md bg-[#0F766E] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#115E59]"
          >
            Continue as {selectedUser.name.split(' ')[0]} →
          </button>
        </form>
      </div>

      <p className="mt-4 text-center text-xs text-slate-400">
        Interactive demo · No password required · Switch roles anytime from the top bar
      </p>
    </div>
  );
}
