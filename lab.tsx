import React, { useState, useRef } from "react";
import { save, writePDF } from "./report";
import "./lab.css";
export type Fields = Record<string, string>;
export type Row = {
  id: number;
  kind: string;
  data: Fields;
  score: number;
  note: string;
  label: string;
};
export type Props = { rows: Row[]; demo: boolean; registers: () => void };
export type Entry = {
  id: number;
  name: string;
  status: string;
  rank: number;
  meta: string;
};
export const num = (n: number) => n.toLocaleString("en-US");
export const pct = (n: number, total: number) =>
  total ? Math.round((n * 1000) / total) / 10 : 0;
export function useLab(start: number) {
  const [id, select] = useState(start),
    [patch, set] = useState<Record<string, Fields>>({}),
    [log, record] = useState<string[]>([]),
    [error, fail] = useState("");
  const get = (key: number | string) => patch[key] || {};
  function update(key: number | string, values: Fields, reason: string) {
    set((o) => ({ ...o, [key]: { ...o[key], ...values } }));
    record((o) => [String(o.length + 1) + " / " + reason, ...o]);
    fail("");
  }
  return { id, select, get, update, log, error, fail };
}
export function Badge({ text }: { text: string }) {
  const tone =
    /expired|critical|blocked|breach|overdue|urgent|escalat|failed|conflict|orphan|above tolerance|high|rejected/i.test(
      text,
    )
      ? "bad"
      : /passed|ready|approved|within|resolved|certified|cleared|recovered|closed|low|healthy|revoked|accepted/i.test(
            text,
          )
        ? "good"
        : /pending|review|medium|moderate|due|missing|gap|stale|privileged|dormant|partial|exception/i.test(
              text,
            )
          ? "warn"
          : "neutral";
  return <span className={"pill " + tone}>{text}</span>;
}
export function Stats({
  items,
}: {
  items: [string, string | number, string][];
}) {
  return (
    <div className="kpis">
      {items.map(([k, v, t]) => (
        <div key={k}>
          <span>{k}</span>
          <b>{v}</b>
          <small>{t}</small>
        </div>
      ))}
    </div>
  );
}
export function Choose({
  name,
  value,
  options,
  on,
}: {
  name: string;
  value: string;
  options: (number | string)[];
  on: (s: string) => void;
}) {
  return (
    <label>
      {name}
      <select
        aria-label={name}
        value={value}
        onChange={(e) => on(e.target.value)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Input({
  name,
  value,
  on,
  type = "text",
}: {
  name: string;
  value: string;
  on: (s: string) => void;
  type?: string;
}) {
  return (
    <label>
      {name}
      <input
        aria-label={name}
        type={type}
        maxLength={180}
        value={value}
        onChange={(e) => on(e.target.value)}
      />
    </label>
  );
}
export function Facts({ data }: { data: Fields }) {
  return (
    <dl className="facts">
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Bar({
  label,
  value,
  total,
  on,
  pressed = false,
}: {
  label: string;
  value: number;
  total: number;
  on: () => void;
  pressed?: boolean;
}) {
  return (
    <button className="meter" onClick={on} aria-pressed={pressed}>
      <span>{label}</span>
      <span className="rail">
        <i style={{ width: Math.min(100, pct(value, total)) + "%" }} />
      </span>
      <b>
        {value}/{total}
      </b>
    </button>
  );
}
export function Queue({
  list,
  id,
  select,
  title = "Review queue",
}: {
  list: Entry[];
  id: number;
  select: (n: number) => void;
  title?: string;
}) {
  const [q, Q] = useState(""),
    [sort, S] = useState("Priority"),
    [status, F] = useState("All"),
    [page, P] = useState(0);
  const statuses = ["All", ...new Set(list.map((x) => x.status))];
  const active = statuses.includes(status) ? status : "All";
  const matches = list
    .filter(
      (x) =>
        (active === "All" || x.status === active) &&
        [x.id, x.name, x.meta, x.status]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Priority"
        ? b.rank - a.rank
        : sort === "Name"
          ? a.name.localeCompare(b.name)
          : a.id - b.id,
    );
  const max = Math.max(0, Math.ceil(matches.length / 6) - 1),
    p = Math.min(page, max);
  return (
    <article className="queue">
      <section>
        <h2>
          {title} · {matches.length}
        </h2>
        <button
          onClick={() => {
            Q("");
            F("All");
            S("Priority");
            P(0);
          }}
        >
          Clear
        </button>
      </section>
      <input
        type="search"
        aria-label="Find records"
        placeholder="Find by name, ID or detail"
        value={q}
        onChange={(e) => {
          Q(e.target.value);
          P(0);
        }}
      />
      <div className="pair">
        <Choose
          name="Outcome"
          value={active}
          options={statuses}
          on={(s) => {
            F(s);
            P(0);
          }}
        />
        <Choose
          name="Sort"
          value={sort}
          options={["Priority", "Name", "ID"]}
          on={(s) => {
            S(s);
            P(0);
          }}
        />
      </div>
      {matches.slice(p * 6, p * 6 + 6).map((x) => (
        <button
          key={x.id}
          className="item"
          aria-pressed={x.id === id}
          onClick={() => {
            select(x.id);
            if (matchMedia("(max-width:850px)").matches)
              document.getElementById("inspect")?.focus();
          }}
        >
          <span>
            <b>
              #{x.id} · {x.name}
            </b>
            <small>{x.meta}</small>
          </span>
          <Badge text={x.status} />
        </button>
      ))}
      {!matches.length && (
        <p>
          No matching records. Clear the filters or change the chart selection.
        </p>
      )}
      {max > 0 && (
        <section>
          <button disabled={!p} onClick={() => P(p - 1)}>
            Previous
          </button>
          <span>
            {p + 1} / {max + 1}
          </span>
          <button disabled={p >= max} onClick={() => P(p + 1)}>
            Next
          </button>
        </section>
      )}
    </article>
  );
}
type ShellProps = Props & {
  title: string;
  area: string;
  guide: string;
  record: Fields;
  lab: ReturnType<typeof useLab>;
  children: React.ReactNode;
  report: string;
};
export function Shell({
  title,
  area,
  record,
  lab,
  guide,
  children,
  demo,
  registers,
  report,
}: ShellProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const exportData = (type: string) => {
    const data = {
      Dataset: "Northstar Paper / Synthetic",
      Report: report,
      ...record,
      "Session trail": lab.log.join(" | ") || "No simulated changes",
    };
    if (type === "PDF") return writePDF(report, data);
    const esc = (s: string) =>
      '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
    if (type === "CSV")
      save(
        "assessment.csv",
        "Field,Value\r\n" +
          Object.entries(data)
            .map(([k, v]) => esc(k) + "," + esc(String(v)))
            .join("\r\n"),
        "text/csv",
      );
    else
      save(
        "assessment.json",
        JSON.stringify(data, null, 2),
        "application/json",
      );
  };
  return (
    <div className={"lab " + area}>
      <header>
        <b>
          <i>◈</i> Northstar <span>/ {area.toUpperCase()}</span>
        </b>
        <small>SYNTHETIC · {demo ? "BROWSER LAB" : "LOCAL LAB"}</small>
        <div className="actions">
          <button
            onClick={(e) => {
              e.currentTarget.focus({ preventScroll: true });
              dialog.current?.showModal();
            }}
          >
            Guided demo
          </button>
          <button onClick={registers}>Registers</button>
          <button onClick={() => location.reload()}>Reset demo</button>
        </div>
      </header>
      <main>
        <section className="intro">
          <div>
            <strong>ANALYST WORKSPACE &nbsp; / &nbsp; SESSION ONLY</strong>
            <h1>{title}</h1>
          </div>
          <div className="actions">
            {["PDF", "CSV", "JSON"].map((t) => (
              <button
                key={t}
                className={t === "PDF" ? "go" : ""}
                onClick={() => exportData(t)}
              >
                Export {t}
              </button>
            ))}
          </div>
        </section>
        <div role="alert">{lab.error}</div>
        {children}
        <details>
          <summary>Session trail · {lab.log.length}</summary>
          <ol>
            {lab.log.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </details>
        <p>
          Exports reflect the selected case and session trail. Simulations stay
          in this tab. Registers{" "}
          {demo
            ? "show the original snapshot."
            : "support persistent edits separately."}{" "}
          Reset discards simulations.
        </p>
      </main>
      <dialog ref={dialog} aria-label="Guided demo">
        <section>
          <h2>One-minute investigation</h2>
          <button onClick={() => dialog.current?.close()}>Close guide</button>
        </section>
        <p>{guide}</p>
        <p>
          Use the workspace controls to test a decision, then export the
          selected case. Reset to return to the original data.
        </p>
      </dialog>
    </div>
  );
}
