import { useState, useEffect } from "react";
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
  title: string;
  accent: string;
  forms: Record<string, Record<string, string | string[] | number[]>>;
  rows: Row[];
  summary: Data;
  answer: null | { text: string; ids: number[] };
};
function App() {
  const [r, set] = useState<Report>(),
    [tab, T] = useState(""),
    [query, Q] = useState(""),
    [filter, F] = useState(""),
    [cell, C] = useState(""),
    [edit, E] = useState<Row>(),
    [err, X] = useState(""),
    [ask, A] = useState(""),
    [fatal, B] = useState("");
  async function load(question = ask) {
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
  const rows = all.filter(
    (x) =>
      (!cell || point(x) === cell) &&
      (!filter || filter === x.label) &&
      [x.id, x.note, x.label, ...Object.values(x.data)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function reset(t: string) {
    T(t);
    F("");
    Q("");
    C("");
  }
  function open(x: Row) {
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
              records: rows,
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
      <header>
        <b>
          <i>◈</i> Northstar <span>/ Assurance</span>
        </b>
        <small>● &nbsp; SYNTHETIC DATA</small>
      </header>
      <main>
        <section>
          <div>
            <strong>ELAAHAFIZ-GRC &nbsp; / &nbsp; WORKSPACE</strong>
            <h1>{r.title}</h1>
          </div>
          <div>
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
        <nav>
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
                  a.data["Next review"].localeCompare(b.data["Next review"]),
                )
                .slice(0, 5)
                .map((x) => (
                  <button key={x.id} onClick={() => open(x)}>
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
                <button className="rank" key={x.id} onClick={() => open(x)}>
                  <b>{x.score}</b>
                  {x.data.Name}
                </button>
              ))}
            </article>
          </aside>
          <article className="list">
            <section>
              <input
                type="search"
                placeholder="Search records…"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              <button
                className="primary"
                onClick={() =>
                  open({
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
            </section>
            <section className="head">
              <b>
                {rows.length} results · {filter || cell || "All outcomes"}
              </b>
              <button onClick={() => reset(k)}>Clear filters</button>
            </section>
            {rows.map((x) => (
              <button className="row" key={x.id} onClick={() => open(x)}>
                <span className="num">#{String(x.id).padStart(2, "0")}</span>
                <div>
                  <b>{x.data.Name}</b>
                  <p>
                    {x.data.Owner} · {x.note}
                  </p>
                </div>
                <em>{x.label}</em>
                <b>{x.score}</b>
              </button>
            ))}
            {!rows.length && <p>No matching records</p>}
          </article>
        </div>
        <footer>
          Northstar Paper · Fictional case study &nbsp; / &nbsp; Scores indicate
          review priority
        </footer>
      </main>
      {edit && (
        <div className="shade" role="presentation">
          <dialog
            aria-label={edit.kind}
            open
            onKeyDown={(e) => {
              if (e.key === "Escape") E(undefined);
            }}
          >
            <section>
              <h2>
                {edit.kind} / {edit.id ? "#" + edit.id : "New"}
              </h2>
              <button onClick={() => E(undefined)}>Close</button>
            </section>
            <p>{edit.note}</p>
            {edit.timeline && (
              <>
                <h3>Case timeline · UTC</h3>
                <ol>
                  {edit.timeline.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
              </>
            )}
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
                      data: Object.fromEntries(new FormData(e.currentTarget)),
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
                  E(undefined);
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
          </dialog>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
