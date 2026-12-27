from datetime import date

title = "Third-party risk"
accent = "#92491b"
base = {"Name": "text", "Owner": "text"}
yes = ["Yes", "No", "Unknown"]
forms = {
    "Vendors": {
        **base,
        "Tier": ["Critical", "Important", "Standard"],
        "Service": "text",
        "Data": ["Restricted", "Internal", "Public"],
        "Next review": "date",
        "Due diligence": "memo",
        "Remediation": "memo",
        "Action": ["Open", "In progress", "Verified"],
    },
    "Questionnaires": {
        **base,
        "Vendor ID": (1, 999999),
        "Reviewed": "date",
        "MFA enforced": yes,
        "Backups tested": yes,
        "Incident notification agreed": yes,
        "Evidence notes": "memo",
    },
}
seed = [
    ("Vendors", n, o, t, s, data, dt, review, m, status)
    for n, o, t, s, data, dt, review, m, status in [
        (
            "Aster Ledger",
            "Finance",
            "Critical",
            "Payroll",
            "Restricted",
            "2025-01-10",
            "Contract review overdue",
            "Obtain new attestation",
            "Open",
        ),
        (
            "Blueleaf Freight",
            "Logistics",
            "Important",
            "Delivery",
            "Internal",
            "2028-03-14",
            "Insurance reviewed",
            "Validate restore logs",
            "In progress",
        ),
        (
            "Elm Print",
            "Marketing",
            "Standard",
            "Printing",
            "Public",
            "2029-02-20",
            "No sensitive access",
            "Annual check",
            "Verified",
        ),
        (
            "Finch Vault",
            "IT",
            "Critical",
            "Archival",
            "Restricted",
            "2027-04-10",
            "Pending onboarding",
            "Issue questionnaire",
            "Open",
        ),
        (
            "Linden Desk",
            "Operations",
            "Important",
            "Support",
            "Internal",
            "2025-03-02",
            "Review SLA",
            "Renew agreement",
            "Open",
        ),
    ]
]
seed += [
    (
        "Questionnaires",
        "Annual assessment " + str(i),
        "Procurement",
        str(i),
        "2026-01-10",
        a,
        b,
        c,
        e,
    )
    for i, a, b, c, e in [
        (1, "No", "Unknown", "Yes", "Exception for legacy staff"),
        (2, "Yes", "Unknown", "Yes", "Awaiting logs"),
        (3, "Yes", "Yes", "Yes", "Reviewed sample"),
        (5, "Yes", "Yes", "No", "Terms under negotiation"),
    ]
]


def baseline(rows):
    vendors = {x["id"]: x for x in rows if x["kind"] == "Vendors"}
    latest = {}
    for x in rows:
        if x["kind"] == "Vendors":
            continue
        a = x["data"]
        i = int(a["Vendor ID"])
        if i not in vendors:
            raise ValueError("Unknown vendor")
        if date.fromisoformat(a["Reviewed"]) > date.today():
            raise ValueError("Future assessment")
        gaps = sum(a[k] != "Yes" for k in list(forms["Questionnaires"])[4:7])
        x.update(
            label=f"{gaps} gaps" if gaps else "Clear",
            score=gaps * 15,
            note=vendors[i]["data"]["Name"] + " · " + a["Reviewed"],
        )
        latest[i] = max(latest.get(i, ("", 0, 0)), (a["Reviewed"], x["id"], gaps))
    overdue = 0
    for i, x in vendors.items():
        a = x["data"]
        late = date.fromisoformat(a["Next review"]) < date.today()
        overdue += late
        gaps = latest.get(i, ("", 0, 3))[2]
        score = (
            {"Critical": 30, "Important": 15, "Standard": 5}[a["Tier"]]
            + {"Restricted": 15, "Internal": 5, "Public": 0}[a["Data"]]
            + 15 * gaps
            + 10 * late
        )
        x.update(
            score=score,
            label="High" if score >= 60 else "Moderate" if score >= 30 else "Low",
            note=a["Tier"]
            + " · "
            + ("Overdue" if late else a["Next review"])
            + " · "
            + (str(gaps) + " gaps" if i in latest else "Unassessed")
            + " · "
            + a["Action"],
        )
    return {
        "High exposure": sum(x["label"] == "High" for x in vendors.values()),
        "Overdue reviews": overdue,
        "Awaiting assessment": len(vendors) - len(latest),
        "Unverified actions": sum(
            x["data"]["Action"] != "Verified" for x in vendors.values()
        ),
    }


def dashboard(title, caption, scope, group, flag, chart, series, guidance):
    buckets = {}
    for x in scope:
        k = group(x)
        item = buckets.setdefault(k, dict(name=k, ids=[], total=0))
        item["total"] += 1
        if flag(x):
            item["ids"].append(x["id"])
    return dict(
        title=title,
        caption=caption,
        buckets=sorted(buckets.values(), key=lambda b: -len(b["ids"])),
        chart=chart,
        series=series,
        guidance=guidance,
    )


providers = ["Cirrus", "Mesa", "Pine", "Delta", "On site"]
forms["Vendors"].update(
    {
        "Hosting dependency": providers,
        "Breach clause": yes,
        "Exit deletion clause": yes,
        "Right to audit": yes,
    }
)
for i, row in enumerate(seed):
    if row[0] == "Vendors":
        seed[i] = (
            *row,
            providers[i % 5],
            "Yes",
            "Unknown" if i in (0, 3) else "Yes",
            "Yes",
        )
services = ["Payroll", "Transport", "Managed support", "Records", "Payments"]
for j, company in enumerate(
    "Acorn Birch Crest Dune Ember Forge Grove Heron Iris Juniper Kite Lagoon Meadow Noble Orbit Prairie Quartz Reed Solace Timber Umber Vale Willow Xenon Yarrow".split()
):
    s = j % 5
    i = len(seed) + 1
    seed.append(
        (
            "Vendors",
            company + " " + services[s],
            ["Finance", "Logistics", "IT", "Privacy", "Treasury"][s],
            ["Critical", "Standard", "Important", "Important", "Critical"][s],
            services[s],
            ["Restricted", "Public", "Internal", "Restricted", "Restricted"][s],
            f"{2025 if j % 6 == 0 else 2027}-0{1 + j % 9}-15",
            "Assurance review packet " + str(i) + " / verify subcontractors",
            "Request renewed terms and dated evidence",
            ["Open", "In progress", "Verified"][j % 3],
            providers[0 if j % 3 == 0 else j % 5],
            "No" if j % 6 == 0 else "Yes",
            "Unknown" if j % 4 == 0 else "Yes",
            "Yes" if j % 3 else "No",
        )
    )
    seed.append(
        (
            "Questionnaires",
            company + " review",
            "Supplier assurance",
            str(i),
            "2025-03-18",
            "Yes" if j % 4 else "No",
            "Yes" if j % 3 else "Unknown",
            "Yes" if j % 5 else "No",
            "Verify annual controls sample " + str(i),
        )
    )


def analyze(rows):
    summary = baseline(rows)
    for x in rows:
        if x["kind"] != "Vendors":
            continue
        a = x["data"]
        gaps = sum(
            a[k] != "Yes"
            for k in ("Breach clause", "Exit deletion clause", "Right to audit")
        )
        raw = x["score"] + gaps * 5
        score = max(0, raw - 10 * (a["Action"] == "Verified"))
        x.update(
            score=score,
            label="High" if score >= 60 else "Moderate" if score >= 30 else "Low",
            note=x["note"] + f" · {gaps} clause gaps · {raw} → {score} residual",
        )
    summary["High exposure"] = sum(x["label"] == "High" for x in rows)
    return summary


def insight(rows):
    vs = [x for x in rows if x["kind"] == "Vendors"]

    def group(x):
        return x["data"]["Hosting dependency"]

    return dashboard(
        "Supplier dependency review",
        "High or overdue suppliers / provider inventory",
        vs,
        group,
        lambda x: (
            x["label"] == "High"
            or date.fromisoformat(x["data"]["Next review"]) < date.today()
        ),
        "Concentration · % of suppliers",
        [
            (k, round(100 * sum(group(x) == k for x in vs) / len(vs), 1))
            for k in providers
        ],
        "Check exit and recovery alternatives for the largest provider before renewing critical suppliers.",
    )
