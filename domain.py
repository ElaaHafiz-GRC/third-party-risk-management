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


def analyze(rows):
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
