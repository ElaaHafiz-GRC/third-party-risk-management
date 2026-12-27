import { useState } from "react";
import {
  Shell,
  Stats,
  useLab,
  Queue,
  Facts,
  Choose,
  Input,
  Badge,
  Bar,
  Props,
  pct,
} from "./lab";
const questions = [
    "MFA enforced",
    "Backups tested",
    "Incident notification agreed",
  ],
  clauses = ["Breach clause", "Exit deletion clause", "Right to audit"],
  today = "2026-12-31";
export default function Supplier(p: Props) {
  const lab = useLab(1),
    { id, get, update } = lab,
    [provider, F] = useState(""),
    [view, V] = useState("Assurance"),
    [why, W] = useState(""),
    [draft, D] = useState("");
  const outage = get("outage").provider;
  const vs = p.rows
    .filter((v) => v.kind === "Vendors")
    .map((v) => {
      const a = v.data,
        b = get(v.id),
        host = a["Hosting dependency"];
      const q = p.rows
        .filter(
          (t) =>
            t.kind === "Questionnaires" &&
            +t.data["Vendor ID"] === v.id &&
            t.data.Reviewed <= today,
        )
        .sort(
          (l, r) =>
            r.data.Reviewed.localeCompare(l.data.Reviewed) || r.id - l.id,
        )[0]?.data;
      const tier = b.tier || a.Tier,
        inherent =
          (tier === "Critical" ? 60 : tier === "Important" ? 40 : 20) +
          (a.Data === "Restricted" ? 40 : a.Data === "Internal" ? 25 : 10);
      const expiry =
        b.expires ||
        (q
          ? new Date(Date.parse(q.Reviewed) + 365 * 86400000)
              .toISOString()
              .slice(0, 10)
          : "");
      const stale = !expiry || expiry < today,
        late = (b.next || a["Next review"]) < today;
      const answer = (k: string) => b[k] || q?.[k] || a[k] || "Unknown";
      const safeguards = stale
          ? 0
          : 15 * questions.filter((k) => answer(k) === "Yes").length,
        terms = 5 * clauses.filter((k) => answer(k) === "Yes").length;
      const down = outage === host,
        score = Math.min(
          100,
          Math.max(0, inherent - safeguards - terms) +
            (late ? 10 : 0) +
            (down ? 20 : 0),
        );
      const status = down
        ? "Disrupted"
        : stale
          ? "Evidence gap"
          : score >= 60
            ? "High"
            : score >= 30
              ? "Moderate"
              : "Low";
      return {
        id: v.id,
        name: a.Name,
        a,
        b,
        q,
        host,
        tier,
        inherent,
        expiry,
        late,
        stale,
        answer,
        safeguards,
        terms,
        down,
        rank: score,
        status,
        meta: a.Service + " · " + host + " · " + score + "/100 · " + tier,
      };
    });
  const x = vs.find((z) => z.id === id)!,
    { a, b, q, host, rank, expiry, stale, down } = x;
  const groups = [...new Set(vs.map((z) => z.host))];
  const impacted = vs.filter((z) => z.down);
  const gate = stale || x.late || down || x.terms < 15 || rank >= 60;
  function change(d: Record<string, string>, note: string) {
    update(
      id,
      { ...d, decision: "Reassess", reason: "" },
      x.name + " · " + note,
    );
  }
  function decide(s: string) {
    if (!why.trim()) return lab.fail("Record a decision rationale.");
    if (s === "Approve" && gate)
      return lab.fail(
        "Approval blocked. Address evidence, overdue reviews, clauses, disruption or high exposure.",
      );
    if (s === "Accept risk" && (down || stale || rank >= 60))
      return lab.fail("No delegated acceptance. Escalate to the committee.");
    update(
      id,
      { decision: s, reason: why.trim() },
      x.name + " · " + s + " · " + why,
    );
  }
  const record = {
    Supplier: x.name,
    Owner: a.Owner,
    Service: a.Service,
    Data: a.Data,
    Criticality: x.tier,
    Dependency: host,
    "Inherent / 100": String(x.inherent),
    "Safeguard credit": String(x.safeguards),
    "Contract credit": String(x.terms),
    "Late adjustment": x.late ? "10" : "0",
    "Disruption adjustment": down ? "20" : "0",
    "Residual / 100": String(rank),
    "Evidence expires": expiry || "Missing",
    "Review due": b.next || a["Next review"],
    Evidence: b.proof || q?.["Evidence notes"] || "Missing",
    ...Object.fromEntries(
      [...questions, ...clauses].map((k) => [k, x.answer(k)]),
    ),
    Stage: b.stage || (!q ? "Onboarding" : "Renewal"),
    Decision: down ? "Escalate outage" : b.decision || "Pending",
    Rationale: b.reason || "Pending",
    Remediation: a.Remediation,
  };
  return (
    <Shell
      {...p}
      lab={lab}
      title="Supplier assurance"
      area="sourcing"
      record={record}
      report="Supplier assessment"
      guide="Inspect Aster Ledger and its deletion clause. Test a Cirrus disruption, note the number of critical suppliers affected and restore service. Confirm the MFA evidence and record a renewal decision."
    >
      <Stats
        items={[
          [
            "Critical suppliers",
            vs.filter((t) => t.tier === "Critical").length,
            vs.length + " in scope",
          ],
          [
            "Evidence gaps",
            vs.filter((t) => t.stale).length,
            "Missing or expired",
          ],
          ["Overdue reviews", vs.filter((t) => t.late).length, today],
          [
            "Disrupted",
            impacted.length,
            impacted.filter((t) => t.tier === "Critical").length + " critical",
          ],
        ]}
      />
      <div className="trio">
        <div className="stack">
          <article>
            <h2>Fourth-party concentration</h2>
            <small>Share of inventory · click a provider to filter</small>
            {groups.map((g) => (
              <Bar
                key={g}
                label={
                  g +
                  " · " +
                  pct(vs.filter((t) => t.host === g).length, vs.length) +
                  "%"
                }
                value={vs.filter((t) => t.host === g).length}
                total={vs.length}
                on={() => F(provider === g ? "" : g)}
                pressed={g === provider}
              />
            ))}
            <Choose
              name="Disruption scenario"
              value={outage || "Normal"}
              options={["Normal", ...groups.filter((g) => g !== "On site")]}
              on={(s) =>
                update("outage", { provider: s }, "Provider status " + s)
              }
            />
            <p>
              {impacted.length
                ? "Impacted services · " +
                  [...new Set(impacted.map((t) => t.a.Service))].join(", ")
                : "No active disruption. On site represents internal hosting."}
            </p>
          </article>
          <Queue
            title={provider || "Suppliers"}
            list={vs.filter((t) => !provider || t.host === provider)}
            id={id}
            select={(i) => {
              lab.select(i);
              D("");
              W("");
              lab.fail("");
            }}
          />
        </div>
        <article id="inspect" tabIndex={-1}>
          <section>
            <h2>{x.name}</h2>
            <Badge text={x.status} />
          </section>
          <div className="flow card">
            <b>{a.Owner}</b>→<b>{a.Service}</b>→<b>{host}</b>
          </div>
          <p>
            {a["Due diligence"]} · {a.Data} information
          </p>
          <nav className="labnav">
            {["Assurance", "Contract", "Decision"].map((t) => (
              <button key={t} aria-pressed={view === t} onClick={() => V(t)}>
                {t}
              </button>
            ))}
          </nav>
          {view === "Decision" ? (
            <>
              <Choose
                name="Review stage"
                value={record.Stage}
                options={["Onboarding", "Renewal"]}
                on={(s) => change({ stage: s }, s)}
              />
              <Input name="Decision rationale" value={why} on={W} />
              <div className="tools3">
                {["Approve", "Accept risk", "Escalate", "Decline"].map((t) => (
                  <button key={t} onClick={() => decide(t)}>
                    {t}
                  </button>
                ))}
              </div>
              <p>
                {record.Decision} · {record.Rationale}
              </p>
              <p>{a.Remediation}</p>
            </>
          ) : (
            <>
              {view === "Assurance" && (
                <Choose
                  name="Supplier tier"
                  value={x.tier}
                  options={["Critical", "Important", "Standard"]}
                  on={(s) => change({ tier: s }, s)}
                />
              )}
              {(view === "Contract" ? clauses : questions).map((k) => (
                <Choose
                  key={k}
                  name={k}
                  value={x.answer(k)}
                  options={["Yes", "No", "Unknown"]}
                  on={(s) => change({ [k]: s }, k + " " + s)}
                />
              ))}
              {view === "Assurance" && (
                <>
                  <p>{record.Evidence}</p>
                  <Input
                    name="New attestation reference"
                    value={draft}
                    on={D}
                  />
                  <button
                    className="go"
                    onClick={() =>
                      draft?.trim()
                        ? change(
                            {
                              expires: "2027-12-31",
                              next: "2027-12-31",
                              proof: draft,
                            },
                            "Reassessed " + draft,
                          )
                        : lab.fail("Enter a new evidence reference.")
                    }
                  >
                    Reassess for one year
                  </button>
                </>
              )}
            </>
          )}
        </article>
        <article>
          <h2>Renewal assessment</h2>
          <div className="tally">
            <b>{x.inherent}</b> inherent → <b>{rank}</b> residual
          </div>
          <Facts
            data={{
              Questionnaire: "−" + x.safeguards,
              Contract: "−" + x.terms,
              Overdue: "+" + record["Late adjustment"],
              Disruption: "+" + record["Disruption adjustment"],
              Expires: record["Evidence expires"],
              Reassess: record["Review due"],
              Decision: record.Decision,
            }}
          />
          <p className="notice">
            {gate
              ? "Escalate or address open requirements"
              : "Eligible for analyst approval"}
          </p>
          <small>
            Tier 20/40/60 + sensitivity 10/25/40. Each evidenced Yes subtracts
            15, each clause 5. Floor 0 before late and outage adjustments.
            Maximum 100. V3 scenario scores differ from the original register
            index.
          </small>
        </article>
      </div>
    </Shell>
  );
}
