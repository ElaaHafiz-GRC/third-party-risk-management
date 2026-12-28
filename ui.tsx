import Workspace from "./workspace";
import { brief } from "./brief";
const snapshot = document.getElementById("snapshot");
const demo = Boolean(snapshot);
import { useState, useEffect, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";
import "./ui.css";
type Data = Record<string, string>;
type Row = {
  timeline?: string[];
  id: number;
  kind: string;
  version: number;
  data: Data;
  label: string;
  score: number;
  note: string;
  history: [string, Data][];
};
type Report = {
  examples?: Record<string, { text: string; ids: number[] }>;
  insight: {
    title: string;
    caption: string;
    buckets: { name: string; ids: number[]; total: number }[];
    chart: string;
    series: [string, number][];
    guidance: string;
  };

  title: string;
  accent: string;
  forms: Record<string, Record<string, string | string[] | number[]>>;
  rows: Row[];
  summary: Data;
  answer: null | { text: string; ids: number[] };
};
// Keep ISO dates intact without changing searchable or exported values.
function dated(text: string) {
  return text.split(/(\d{4}-\d{2}-\d{2})/).map((part, i) =>
    i % 2 ? (
      <time key={i} dateTime={part}>
        {part}
      </time>
    ) : (
      part
    ),
  );
}
function App() {
  const record = useRef<HTMLDialogElement | null>(null);
  const showRecord = useCallback((node: HTMLDialogElement | null) => {
    record.current = node;
    if (node && !node.open) node.showModal();
  }, []);
  const [registers, toggle] = useState(false);
  const [segment, choose] = useState(""),
    [page, turn] = useState(0),
    [decisions, review] = useState<Record<number, string>>({});

  const [r, set] = useState<Report>(),
    [tab, T] = useState(""),
    [query, Q] = useState(""),
    [filter, F] = useState(""),
    [cell, C] = useState(""),
    [edit, E] = useState<Row>(),
    [err, X] = useState(""),
    [ask, A] = useState(""),
    [fatal, B] = useState("");
  useEffect(() => turn(0), [segment, tab, query, filter, cell]);
  async function load(question = ask) {
    if (snapshot) {
      const data: Report = JSON.parse(snapshot.textContent!);
      if (question)
        data.answer = data.examples?.[question] || {
          text: "Choose a sample question to inspect its recorded result.",
          ids: [],
        };
      set(data);
      document.title = data.title;
      document.documentElement.style.setProperty("--brand", data.accent);
      return;
    }

    try {
      const res = await fetch("/report?q=" + encodeURIComponent(question));
      if (!res.ok) throw Error();
      const obj: Report = await res.json();
      set(obj);
      document.title = obj.title;
      document.documentElement.style.setProperty("--brand", obj.accent);
      B("");
    } catch {
      B("Unable to refresh. Check the local service and reload.");
    }
  }
  useEffect(() => {
    void load();
  }, []);
  if (!r) return <p>{fatal || "Opening workspace…"}</p>;
  const kinds = Object.keys(r.forms),
    k = tab || kinds[0],
    all = r.rows.filter((x) => x.kind === k).sort((a, b) => b.score - a.score);
  const labels = Array.from(new Set(all.map((x) => x.label)));
  const point = (x: Row) => x.data.Likelihood + "," + x.data.Impact;
  const insight = r.insight,
    subset = insight.buckets.find((b) => b.name === segment);
  const rows = all.filter(
    (x) =>
      (!subset || subset.ids.includes(x.id)) &&
      (!cell || point(x) === cell) &&
      (!filter || filter === x.label) &&
      [x.id, x.note, x.label, ...Object.values(x.data)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function reset(t: string) {
    choose("");
    turn(0);
    T(t);
    F("");
    Q("");
    C("");
  }
  function open(trigger: HTMLButtonElement, x: Row) {
    trigger.focus({ preventScroll: true });
    X("");
    E(x);
  }
  function download() {
    const u = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              synthetic: true,
              scope: k,
              generated: new Date(),
              portfolio: r?.summary,
              records: rows.map((x) => ({
                ...x,
                review: decisions[x.id] || "Unreviewed",
              })),
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = u;
    a.download = k + "-report.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 500);
  }
  return (
    <>
      <div hidden={registers}>
        <Workspace
          rows={r.rows}
          demo={demo}
          registers={() => {
            toggle(true);
            scrollTo(0, 0);
          }}
        />
      </div>
      {registers && (
        <>
          <header>
            <button
              onClick={() => {
                toggle(false);
                scrollTo(0, 0);
              }}
            >
              Analyst workspace
            </button>
            <b>
              <i>◈</i> Northstar <span>/ Assurance</span>
            </b>
            <small>
              ● &nbsp; SYNTHETIC DATA ·{" "}
              {demo ? "BROWSER LAB" : "LOCAL DATABASE"}
            </small>
          </header>
          <main>
            <section>
              <div>
                <strong>ELAAHAFIZ-GRC &nbsp; / &nbsp; WORKSPACE</strong>
                <h1>{r.title}</h1>
              </div>
              <div className="tools">
                <button
                  onClick={() => {
                    review({});
                    reset(kinds[0]);
                    A("");
                    void load("");
                  }}
                >
                  {demo ? "Reset demo" : "Reset filters & flags"}
                </button>
                <button
                  className="primary"
                  onClick={() =>
                    brief(
                      r.title,
                      k + " / " + insight.title,
                      r.summary,
                      rows,
                      insight.guidance,
                      insight.buckets,
                      decisions,
                    )
                  }
                >
                  Export PDF
                </button>
                <button onClick={() => print()}>Print brief</button>{" "}
                <button onClick={download}>Export JSON ↓</button>
              </div>
            </section>
            {fatal}
            <div className="stats">
              {Object.entries(r.summary).map(([a, b]) => (
                <article key={a}>
                  {a}
                  <b>{b}</b>
                </article>
              ))}
            </div>
            <div className="analytics">
              <article>
                <section>
                  <h2>{insight.title}</h2>
                  <strong>DRILL DOWN</strong>
                </section>
                <p>{insight.caption}</p>
                <div className="segments">
                  {insight.buckets.map((b) => (
                    <button
                      key={b.name}
                      disabled={!b.ids.length}
                      aria-pressed={segment === b.name}
                      onClick={() => {
                        reset(kinds[0]);
                        choose(segment === b.name ? "" : b.name);
                      }}
                    >
                      <span>{b.name}</span>
                      <span className="track">
                        <span
                          style={{
                            width: (b.ids.length / b.total) * 100 + "%",
                          }}
                        />
                      </span>
                      <b>
                        {b.ids.length}/{b.total}
                      </b>
                    </button>
                  ))}
                </div>
              </article>
              <article>
                <h2>{insight.chart}</h2>
                <div className="columns">
                  {insight.series.map(([t, v]) => (
                    <div key={t}>
                      <b>{v}</b>
                      <div
                        style={
                          {
                            "--share":
                              (v /
                                Math.max(
                                  1,
                                  ...insight.series.map((s) => s[1]),
                                )) *
                                100 +
                              "%",
                            height:
                              Math.round(
                                (+v /
                                  Math.max(
                                    1,
                                    ...insight.series.map((s) => +s[1]),
                                  )) *
                                  80,
                              ) + "px",
                          } as React.CSSProperties
                        }
                      />
                      <span>{t}</span>
                    </div>
                  ))}
                </div>
                <p>{insight.guidance}</p>
              </article>
            </div>
            <nav aria-label="Registers">
              {kinds.map((t) => (
                <button key={t} aria-pressed={t === k} onClick={() => reset(t)}>
                  {t} <span>{r.rows.filter((x) => x.kind === t).length}</span>
                </button>
              ))}
            </nav>
            {k === kinds[0] && (
              <article className="special">
                <h3>Review calendar · earliest first</h3>
                <div className="strip">
                  {[...all]
                    .sort((a, b) =>
                      a.data["Next review"].localeCompare(
                        b.data["Next review"],
                      ),
                    )
                    .slice(0, 5)
                    .map((x) => (
                      <button
                        key={x.id}
                        onClick={(e) => open(e.currentTarget, x)}
                      >
                        <strong>{x.data["Next review"]}</strong>
                        <p>{x.data.Name}</p>
                        {x.data.Tier}
                      </button>
                    ))}
                </div>
              </article>
            )}
            <div className="grid">
              <aside>
                <article>
                  <h3>{k} by outcome</h3>
                  {labels.map((l, i) => {
                    const n = all.filter((x) => x.label === l).length;
                    return (
                      <button
                        className="bar"
                        key={l}
                        aria-pressed={filter === l}
                        onClick={() => {
                          F(l === filter ? "" : l);
                          C("");
                        }}
                      >
                        {l}
                        <b>{n}</b>
                        <div>
                          <div
                            style={{
                              width: (n / all.length) * 100 + "%",
                              background: [
                                "var(--brand)",
                                "#db9454",
                                "#7185bd",
                                "#59a69a",
                              ][i % 4],
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </article>
                <article>
                  <h3>Highest priority</h3>
                  {all.slice(0, 3).map((x) => (
                    <button
                      className="rank"
                      key={x.id}
                      onClick={(e) => open(e.currentTarget, x)}
                    >
                      <b>{x.score}</b>
                      {x.data.Name}
                    </button>
                  ))}
                </article>
              </aside>
              <article className="list">
                <section>
                  <input
                    aria-label="Search records"
                    type="search"
                    placeholder="Search records…"
                    value={query}
                    onChange={(e) => Q(e.target.value)}
                  />
                  {demo ? (
                    <span className="navtip">
                      Select a record to review · tab only
                    </span>
                  ) : (
                    <button
                      className="primary"
                      onClick={(e) =>
                        open(e.currentTarget, {
                          kind: k,
                          id: 0,
                          version: 0,
                          data: {},
                          history: [],
                          label: "",
                          score: 0,
                          note: "",
                        } as Row)
                      }
                    >
                      ＋ Add record
                    </button>
                  )}
                </section>
                <section className="head">
                  <b>
                    {rows.length} results · {segment}{" "}
                    {filter || cell || "All outcomes"}
                  </b>
                  <button onClick={() => reset(k)}>Clear filters</button>
                </section>
                {rows.slice(page * 10, page * 10 + 10).map((x) => (
                  <button
                    className="row"
                    key={x.id}
                    onClick={(e) => open(e.currentTarget, x)}
                  >
                    <span className="num">
                      #{String(x.id).padStart(2, "0")}
                    </span>
                    <div>
                      <b>{x.data.Name}</b>
                      {decisions[x.id] && (
                        <span className="flag"> · {decisions[x.id]}</span>
                      )}
                      <p>
                        {x.data.Owner} · {dated(x.note)}
                      </p>
                    </div>
                    <em>{x.label}</em>
                    <b>{x.score}</b>
                  </button>
                ))}
                <section className="pager">
                  <button disabled={!page} onClick={() => turn(page - 1)}>
                    Previous
                  </button>
                  <span aria-live="polite">
                    {page + 1} / {Math.max(1, Math.ceil(rows.length / 10))} ·{" "}
                    {Object.keys(decisions).length} reviewed
                  </span>
                  <button
                    disabled={(page + 1) * 10 >= rows.length}
                    onClick={() => turn(page + 1)}
                  >
                    Next
                  </button>
                </section>
                {!rows.length && <p>No matching records</p>}
              </article>
            </div>
            <footer>
              Northstar Paper · Fictional case study &nbsp; / &nbsp; Scores
              indicate review priority
            </footer>
          </main>
          {edit && (
            <dialog
              aria-label={edit.kind}
              className="record"
              ref={showRecord}
              onClose={() => E(undefined)}
            >
              <section>
                <h2>
                  {edit.kind} / {edit.id ? "#" + edit.id : "New"}
                </h2>
                <button onClick={() => record.current?.close()}>Close</button>
              </section>
              <p>{edit.note}</p>
              {edit.timeline && (
                <>
                  <h3>Case timeline · UTC</h3>
                  <ol>
                    {edit.timeline.map((line, i) => (
                      <li key={i}>{dated(line)}</li>
                    ))}
                  </ol>
                </>
              )}
              {edit.id > 0 && (
                <label>
                  Analyst disposition · this tab only
                  <select
                    value={decisions[edit.id] || ""}
                    onChange={(e) => {
                      const next = { ...decisions };
                      if (e.target.value) next[edit.id] = e.target.value;
                      else delete next[edit.id];
                      review(next);
                    }}
                  >
                    <option value="">Unreviewed</option>
                    <option>Escalate</option>
                    <option>Follow up</option>
                    <option>Reviewed</option>
                  </select>
                </label>
              )}
              {demo ? (
                <dl>
                  {Object.entries(edit.data).map(([key, value]) => (
                    <div key={key} style={{ display: "contents" }}>
                      <dt>{key}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const { id, version, kind } = edit;
                    try {
                      let resp = await fetch("/records", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          "X-Lab": "1",
                        },
                        body: JSON.stringify({
                          id,
                          version,
                          kind,
                          data: Object.fromEntries(
                            new FormData(e.currentTarget),
                          ),
                        }),
                      });
                      if (!resp.ok) {
                        const problem = await resp.json();
                        return X(
                          typeof problem.detail === "string"
                            ? problem.detail
                            : "Check input",
                        );
                      }
                      record.current?.close();
                      await load();
                    } catch {
                      X("Save could not be confirmed. Reload to verify.");
                    }
                  }}
                >
                  {Object.entries(r.forms[edit.kind]).map(([name, opt]) => {
                    let props = {
                      name,
                      required: true,
                      defaultValue: edit.data[name],
                    };
                    return (
                      <label key={name}>
                        {name}
                        {Array.isArray(opt) ? (
                          typeof opt[0] === "number" ? (
                            <input
                              {...props}
                              type="number"
                              min={opt[0]}
                              max={opt[1]}
                            />
                          ) : (
                            <select {...props}>
                              {opt.map((o) => (
                                <option key={o}>{o}</option>
                              ))}
                            </select>
                          )
                        ) : opt === "memo" ? (
                          <textarea {...props} rows={4} maxLength={6000} />
                        ) : (
                          <input {...props} type={opt} maxLength={140} />
                        )}
                      </label>
                    );
                  })}
                  <div role="alert">{err}</div>
                  <button className="primary">Save record</button>
                </form>
              )}
              {!demo && (
                <details>
                  <summary>Revision history ({edit.history.length})</summary>
                  {edit.history.map(([date, data], i) => (
                    <p key={i}>
                      {date} UTC ·{" "}
                      {Object.entries(data)
                        .map(([k, v]) => k + " — " + v)
                        .join(" · ")}
                    </p>
                  ))}
                </details>
              )}
            </dialog>
          )}
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
