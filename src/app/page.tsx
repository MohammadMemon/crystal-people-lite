'use client';

import { useState, useSyncExternalStore } from 'react';
import { ALL_USERS, EMPLOYEES, MANAGER, User } from '@/lib/users';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getInitials } from '@/lib/format';
import LoginView from '@/components/LoginView';
import ManagerView from '@/components/ManagerView';
import EmployeeView from '@/components/EmployeeView';

const STORAGE_KEY = 'crystal_people_user_id';
const emptySubscribe = () => () => {};

export default function Home() {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [user, setUser] = useState<User | null>(() => {
    if (typeof window === 'undefined') return null;
    const savedId = localStorage.getItem(STORAGE_KEY);
    return ALL_USERS.find((u) => u.id === savedId) ?? null;
  });
  const [menuOpen, setMenuOpen] = useState(false);

  function handleLogin(next: User) {
    localStorage.setItem(STORAGE_KEY, next.id);
    setUser(next);
    setMenuOpen(false);
  }

  function handleLogout() {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
    setMenuOpen(false);
  }

  const isLoginView = hydrated && !user;

  return (
    <div
      className={`min-h-screen bg-[#F8F8F7] text-slate-900 ${
        isLoginView ? 'dot-grid-bg' : ''
      }`}
    >
      {hydrated && user && (
        <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0F766E] text-xs font-semibold text-white">
                CP
              </span>
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                Crystal People
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
                Lite
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm transition hover:bg-slate-50"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0F766E] text-[11px] font-medium text-white">
                  {getInitials(user.name)}
                </span>
                <span className="hidden font-medium text-slate-800 sm:inline">{user.name}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                  {user.role}
                </span>
                <svg
                  className="h-3.5 w-3.5 text-slate-400"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {menuOpen && (
                <div className="absolute right-0 z-20 mt-1.5 w-52 rounded-lg border border-[#E2E8F0] bg-white py-1 shadow-md">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="text-xs font-medium text-slate-900">{user.name}</p>
                    <p className="text-[11px] text-slate-500">{user.title}</p>
                  </div>
                  {user.id !== MANAGER.id && (
                    <button
                      type="button"
                      onClick={() => handleLogin(MANAGER)}
                      className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
                    >
                      Switch to Manager ({MANAGER.name.split(' ')[0]})
                    </button>
                  )}
                  {user.id !== EMPLOYEES[0].id && (
                    <button
                      type="button"
                      onClick={() => handleLogin(EMPLOYEES[0])}
                      className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
                    >
                      Switch to {EMPLOYEES[0].name}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full border-t border-slate-100 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Sign out / All users
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      <main
        className={`mx-auto max-w-6xl px-4 sm:px-6 ${
          isLoginView ? 'flex min-h-screen flex-col items-center justify-center py-8' : 'py-6'
        }`}
      >
        {!isSupabaseConfigured && (
          <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Supabase env vars are missing. Copy <code>.env.example</code> to{' '}
            <code>.env.local</code>, add your Supabase URL/publishable key and Gemini API key, and
            run <code>supabase/schema.sql</code>.
          </div>
        )}

        {!hydrated ? null : !user ? (
          <LoginView onLogin={handleLogin} />
        ) : user.role === 'manager' ? (
          <ManagerView manager={user} />
        ) : (
          <EmployeeView key={user.id} employee={user} />
        )}
      </main>
    </div>
  );
}
