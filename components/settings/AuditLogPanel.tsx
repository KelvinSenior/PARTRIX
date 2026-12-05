"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import type { ActivityLogDTO } from "@/services/audit";
import { appBtnGhost, appInput, appTable, appTableWrap, appTd, appTh } from "@/lib/appStyles";
import { formatDateTime } from "@/lib/branding";
import StatusBadge, { humanizeStatus } from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import type { SettingsDTO } from "@/types/settings";

const levelTone = { INFO: "neutral", WARNING: "warning", ERROR: "danger" } as const;

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.map(formatValue).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function DetailList({ details }: { details: Record<string, unknown> }) {
  const entries = Object.entries(details ?? {});
  if (entries.length === 0) return <p className="text-xs text-slate-500 dark:text-slate-400">No additional details.</p>;
  return (
    <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
      {entries.map(([key, value]) => (
        <div key={key} className="min-w-0">
          <dt className="font-medium text-slate-500 dark:text-slate-400">{humanizeStatus(key.replace(/([a-z])([A-Z])/g, "$1_$2"))}</dt>
          <dd className="mt-0.5 break-words font-mono text-slate-800 dark:text-slate-200">{formatValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function AuditLogPanel({ logs, settings }: { logs: ActivityLogDTO[]; settings: SettingsDTO }) {
  const [query, setQuery] = useState("");
  const [user, setUser] = useState("all");
  const [action, setAction] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const users = useMemo(() => Array.from(new Set(logs.map((log) => log.userName ?? "System"))).sort(), [logs]);
  const actions = useMemo(() => Array.from(new Set(logs.map((log) => log.action))).sort(), [logs]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return logs.filter((log) =>
      (!needle || [log.action, log.entity, log.userName ?? "System", JSON.stringify(log.details)].some((value) => value.toLowerCase().includes(needle))) &&
      (user === "all" || (log.userName ?? "System") === user) &&
      (action === "all" || log.action === action),
    );
  }, [action, logs, query, user]);

  const filtering = Boolean(query.trim()) || user !== "all" || action !== "all";

  if (logs.length === 0) {
    return <EmptyState title="No activity yet" description="Changes to bookings, stock, money and settings will be listed here." compact />;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} className={`${appInput} pl-9`} placeholder="Search this page" aria-label="Search activity on this page" />
        </div>
        <select value={user} onChange={(event) => setUser(event.target.value)} className={appInput} aria-label="Filter by person">
          <option value="all">Everyone</option>
          {users.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select value={action} onChange={(event) => setAction(event.target.value)} className={appInput} aria-label="Filter by action">
          <option value="all">All actions</option>
          {actions.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>

      {filtering ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Showing {filtered.length} of {logs.length} entries on this page.{" "}
          <button type="button" onClick={() => { setQuery(""); setUser("all"); setAction("all"); }} className="font-medium text-cyan-700 hover:underline dark:text-cyan-300">
            Clear filters
          </button>
        </p>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState title="No matching activity" description="Try another search or clear the filters." compact />
      ) : (
        <>
        {/* Phones: stacked list */}
        <ul className="divide-y divide-slate-100 sm:hidden dark:divide-white/5">
          {filtered.map((log) => (
            <li key={log.id}>
              <details className="group py-3">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                      {log.action}
                      {log.level !== "INFO" ? <StatusBadge status={log.level} label={humanizeStatus(log.level)} tone={levelTone[log.level]} size="sm" /> : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                      {log.userName ?? "System"} · {log.entity} · <span className="tabular-nums">{formatDateTime(log.createdAt, settings)}</span>
                    </span>
                  </span>
                  <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
                </summary>
                <div className="mt-3 rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
                  <DetailList details={log.details} />
                </div>
              </details>
            </li>
          ))}
        </ul>

        <div className={`${appTableWrap} hidden sm:block`}>
          <table className={`${appTable} !min-w-[600px]`}>
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10">
                <th className={`${appTh} w-40`}>When</th>
                <th className={appTh}>Who</th>
                <th className={appTh}>What</th>
                <th className={appTh}>Record</th>
                <th className={`${appTh} w-10`}><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log) => {
                const isOpen = expanded === log.id;
                return (
                  <Fragment key={log.id}>
                    <tr
                      className={`border-b border-slate-100 transition-colors dark:border-white/5 ${isOpen ? "bg-slate-50 dark:bg-white/[0.03]" : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"}`}
                    >
                      <td className={`${appTd} whitespace-nowrap text-xs tabular-nums text-slate-500 dark:text-slate-400`}>{formatDateTime(log.createdAt, settings)}</td>
                      <td className={`${appTd} whitespace-nowrap`}>{log.userName ?? "System"}</td>
                      <td className={appTd}>
                        <span className="flex flex-wrap items-center gap-2 font-medium text-slate-900 dark:text-white">
                          {log.action}
                          {log.level !== "INFO" ? <StatusBadge status={log.level} label={humanizeStatus(log.level)} tone={levelTone[log.level]} size="sm" /> : null}
                        </span>
                      </td>
                      <td className={`${appTd} text-xs text-slate-500 dark:text-slate-400`}>{log.entity}</td>
                      <td className={`${appTd} py-1.5`}>
                        <button
                          type="button"
                          onClick={() => setExpanded(isOpen ? null : log.id)}
                          className={`${appBtnGhost} min-h-9 px-2 sm:min-h-9`}
                          aria-expanded={isOpen}
                          aria-controls={`log-${log.id}`}
                          aria-label={isOpen ? "Hide details" : "Show details"}
                        >
                          <ChevronDown className={`h-4 w-4 transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                        </button>
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr id={`log-${log.id}`} className="border-b border-slate-100 bg-slate-50 dark:border-white/5 dark:bg-white/[0.03]">
                        <td colSpan={5} className="px-3 pb-4 pt-1">
                          <DetailList details={log.details} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}
