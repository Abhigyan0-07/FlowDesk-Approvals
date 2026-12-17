"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { toast } from "sonner";
import {
  LayoutDashboard,
  History,
  Plus,
  Search,
  RefreshCw,
  ChevronRight,
  LogOut,
  FileText,
  Clock3,
  CircleCheck,
  CircleX,
  X,
  Inbox,
  SlidersHorizontal,
  Files,
} from "lucide-react";
import {
  available,
  actions,
  statuses,
  type Ticket,
  type EventRow,
  type Profile,
  type Status,
} from "@/domain/workflow";
import { Brand, api } from "../../shared";
import Editor from "../editor";
const pretty = (s: string) => s[0] + s.slice(1).toLowerCase();
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function Badge({ value }: { value: Status }) {
  return <span className={"badge " + value}>{pretty(value)}</span>;
}
type Detail = Ticket & { history: EventRow[] };
export default function Desk() {
  const [data, set] = useState<{ profile: Profile; items: Ticket[] }>();
  const [busy, lock] = useState(false),
    [past, tab] = useState(false),
    [query, search] = useState(""),
    [filter, select] = useState("");
  const [item, open] = useState<Detail | null>(),
    [comment, note] = useState(""),
    [error, warn] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const run = useCallback(async (fn: () => Promise<void>) => {
    lock(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }, []);
  async function refresh() {
    set(await api("requests"));
  }
  useEffect(() => {
    api("requests").then(set).catch((e) => warn(e.message));
  }, []);
  function show(row: Detail | null) {
    warn("");
    open(row);
    note("");
    dialog.current?.showModal();
  }
  async function done() {
    dialog.current?.close();
    toast.success(item ? "Request updated" : "Draft saved");
    await run(refresh);
  }
  if (!data)
    return (
      <main className="login">
        {error ? (
          <button onClick={() => location.reload()}>{error} Retry</button>
        ) : (
          "Loading workspace…"
        )}
      </main>
    );
  const { profile, items } = data,
    creator = profile.role === "CREATOR";
  const scope = items.filter((r) =>
    past
      ? ["APPROVED", "REJECTED", "CANCELLED"].includes(r.status)
      : creator || r.status === "SUBMITTED",
  );
  const results = scope.filter(
    (r) =>
      (!filter || r.status === filter) &&
      [r.title, r.description, r.author, r.id]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const title = past ? "History" : creator ? "My requests" : "Review queue";
  const stats = [
    ["Total requests", "", Files],
    ["Submitted", "SUBMITTED", Clock3],
    ["Approved", "APPROVED", CircleCheck],
    ["Rejected", "REJECTED", CircleX],
  ] as const;
  function switchTab(history: boolean) {
    tab(history);
    select("");
    search("");
    void run(refresh);
  }
  const alert = error && <p role="alert">{error}</p>;
  return (
    <div className="shell">
      <aside>
        <Brand />
        <nav>
          <small>Workspace</small>
          <button aria-current={!past} onClick={() => switchTab(false)}>
            {creator ? <LayoutDashboard /> : <Inbox />}
            {creator ? "My requests" : "Review queue"}
          </button>
          <button aria-current={past} onClick={() => switchTab(true)}>
            <History />
            History
          </button>
        </nav>
        <footer>
          <b className="avatar">
            {profile.full_name
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)}
          </b>
          <div>
            {profile.full_name}
            <p>{pretty(profile.role)}</p>
          </div>
          <button
            aria-label="Sign out"
            className="icon"
            onClick={() =>
              run(async () => {
                await api("logout", {});
                location.replace("/login");
              })
            }
          >
            <LogOut />
          </button>
        </footer>
      </aside>
      <section>
        <header>
          Workspace <ChevronRight /> <b>{title}</b>
          <span className="ml-auto">{pretty(profile.role)}</span>
        </header>
        <main className="desk stack">
          <div className="row">
            <div>
              <h1>{title}</h1>
              <p>
                {past
                  ? "View completed requests and outcomes."
                  : creator
                    ? "Create and track your requests in one place."
                    : "Review incoming requests and record a decision."}
              </p>
            </div>
            {creator && !past && (
              <button onClick={() => show(null)}>
                <Plus />
                New request
              </button>
            )}
          </div>
          {!past && (
            <div className="stats">
              {stats.map(([label, status, Icon]) => (
                <div key={label} className="panel">
                  <i className={status || "total"}>
                    <Icon />
                  </i>
                  <div>
                    {label}
                    <strong>
                      {
                        items.filter((r) => !status || r.status === status)
                          .length
                      }
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          )}
          {alert}
          <div className="panel tablebox">
            <div className="tools">
              <div>
                <Search />
                <input
                  aria-label="Search requests"
                  placeholder="Search requests…"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              {(creator || past) && (
                <div>
                  <SlidersHorizontal />
                  <select
                    aria-label="Status"
                    value={filter}
                    onChange={(e) => select(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {statuses.options
                      .filter(
                        (s) =>
                          (creator || s !== "CANCELLED") &&
                          (!past || !["SUBMITTED", "DRAFT"].includes(s)),
                      )
                      .map((s) => (
                        <option key={s} value={s}>
                          {pretty(s)}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <button
                disabled={busy}
                className="outline"
                aria-label="Refresh"
                onClick={() => run(refresh)}
              >
                <RefreshCw className={busy ? "animate-spin" : ""} />
              </button>
            </div>
            <div className="entry headings">
              <span>Request</span>
              <span>Status</span>
              <span>Last updated</span>
            </div>
            {results.map((r) => (
              <button
                className="entry"
                key={r.id}
                disabled={busy}
                onClick={() =>
                  run(async () => show(await api("requests/" + r.id)))
                }
              >
                <span className="subject">
                  <i>
                    <FileText />
                  </i>
                  <span>
                    {r.title}
                    <p>
                      {creator
                        ? "REQ-" + r.id.slice(0, 8).toUpperCase()
                        : r.author}
                    </p>
                  </span>
                </span>
                <Badge value={r.status} />
                <time>{date(r.updated_at)}</time>
                <ChevronRight />
              </button>
            ))}
            {!results.length && (
              <div className="p-14 text-center">
                <Inbox className="mx-auto" />
                <h2>
                  {query || filter ? "No matching requests" : "No requests yet"}
                </h2>
                <p>
                  {query || filter
                    ? "Try another search or status."
                    : creator && !past
                      ? "Start with a new request."
                      : "Requests will appear here."}
                </p>
              </div>
            )}
            <p className="px-6 py-4">
              {results.length} request{results.length === 1 ? "" : "s"}
            </p>
          </div>
        </main>
      </section>
      <dialog
        ref={dialog}
        onClose={() => open(undefined)}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="stack">
          <div className="row">
            <h2>{item ? "Request details" : "New request"}</h2>
            <button
              className="icon"
              disabled={busy}
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {item ? (
            <>
              <div>
                <Badge value={item.status} />
                <h2 className="mt-3">{item.title}</h2>
                <p>
                  {item.author} · {date(item.created_at)}
                </p>
              </div>
              <div className="whitespace-pre-wrap">{item.description}</div>
              <div className="timeline">
                <b>Activity</b>
                {item.history.map((h) => (
                  <div key={h.id}>
                    {pretty(h.new_status)} · {h.actor}
                    <p>{new Date(h.changed_at).toLocaleString()}</p>
                    {h.comment}
                  </div>
                ))}
              </div>
              {!creator && item.status === "SUBMITTED" && (
                <label>
                  Review comment (optional)
                  <textarea
                    maxLength={1000}
                    value={comment}
                    onChange={(e) => note(e.target.value)}
                  />
                </label>
              )}
              <div className="flex gap-3">
                {available(profile.role, item.status).map((target) => (
                  <button
                    key={target}
                    disabled={busy}
                    className={
                      ["REJECTED", "CANCELLED"].includes(target)
                        ? "outline danger"
                        : ""
                    }
                    onClick={() => {
                      if (confirm(actions[target] + " — " + item.title + "?"))
                        void run(async () => {
                          await api("requests/" + item.id, {
                            version: item.version,
                            target,
                            comment,
                          });
                          await done();
                        });
                    }}
                  >
                    {actions[target]}
                  </button>
                ))}
              </div>
            </>
          ) : item === null ? (
            <Editor done={done} />
          ) : null}
          {alert}
        </div>
      </dialog>
    </div>
  );
}

