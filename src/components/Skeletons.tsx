import React from 'react';

export function ViewSkeleton() {
  return (
    <div
      className="space-y-5 animate-pulse"
      aria-busy="true"
      aria-label="Loading view"
    >
      <div className="space-y-2">
        <div className="h-7 w-52 rounded-lg bg-slate-200 dark:bg-slate-800/80" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200/80 dark:bg-slate-800/60" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11182C]"
          >
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-4 h-7 w-16 rounded bg-slate-200 dark:bg-slate-700/80" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C] space-y-3">
        <div className="h-4 w-40 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-3 w-full rounded bg-slate-200/70 dark:bg-slate-800/60" />
        <div className="h-3 w-5/6 rounded bg-slate-200/70 dark:bg-slate-800/60" />
        <div className="h-3 w-2/3 rounded bg-slate-200/70 dark:bg-slate-800/60" />
      </div>
    </div>
  );
}

export function WorkspaceShellSkeleton({ label }: { label?: string }) {
  return (
    <div
      className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090D1A] dark:text-slate-100"
      aria-busy="true"
      aria-label={label || 'Loading workspace'}
    >
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0D1326]">
        <div className="animate-pulse space-y-3">
          <div className="h-7 w-36 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-8 w-full rounded-lg bg-slate-200/70 dark:bg-slate-800/60" />
          <div className="space-y-1.5 pt-2">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-8 w-full rounded-lg bg-slate-200/60 dark:bg-slate-800/50" />
            ))}
          </div>
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3 dark:border-slate-800/90 dark:bg-[#0D1326]">
          <div className="h-5 w-44 rounded bg-slate-200 animate-pulse dark:bg-slate-800" />
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {label || 'Loading workspace...'}
          </span>
        </header>
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-5 sm:p-6">
          <ViewSkeleton />
        </main>
      </div>
    </div>
  );
}

export function MeetingHistorySkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading meeting history">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-64 rounded bg-slate-200/70 dark:bg-slate-800/60" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-9 w-36 rounded-lg bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5 xl:col-span-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-[#11182C]"
            >
              <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-1/2 rounded bg-slate-200/70 dark:bg-slate-800/60" />
              <div className="h-8 w-full rounded bg-slate-200/50 dark:bg-slate-800/40" />
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-[#11182C] lg:col-span-7 xl:col-span-8">
          <div className="h-6 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-1/2 rounded bg-slate-200/70 dark:bg-slate-800/60" />
          <div className="space-y-2 pt-3">
            <div className="h-3 w-full rounded bg-slate-200/70 dark:bg-slate-800/60" />
            <div className="h-3 w-5/6 rounded bg-slate-200/70 dark:bg-slate-800/60" />
            <div className="h-3 w-4/5 rounded bg-slate-200/70 dark:bg-slate-800/60" />
          </div>
          <div className="h-32 w-full rounded-lg bg-slate-200/50 dark:bg-slate-800/40" />
        </div>
      </div>
    </div>
  );
}
