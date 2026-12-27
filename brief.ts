// One-page executive brief. Built-in PDF fonts use a printable ASCII fallback.
type Entry = {
  id: number;
  data: Record<string, string>;
  score: number;
  label: string;
  note: string;
};
export function brief(
  title: string,
  scope: string,
  summary: Record<string, string>,
  records: Entry[],
  guidance: string,
  groups: { name: string; ids: number[]; total: number }[],
  decisions: Record<number, string>,
) {
  const safe = (s: string, n: number) =>
    s
      .replace(/[—–→]/g, "-")
      .replace(/[^ -~]/g, " ")
      .slice(0, n)
      .replace(/[()\\]/g, "\\$&");
  let stream = "";
  const navy = "0.065 0.13 0.22",
    teal = "0.02 0.39 0.36",
    muted = "0.30 0.37 0.46";
  function rect(x: number, y: number, w: number, h: number, c: string) {
    stream += c + " rg " + [x, y, w, h].join(" ") + " re f\n";
  }
  function line(
    s: string,
    x: number,
    y: number,
    size = 10,
    c = navy,
    b = false,
    n = 90,
  ) {
    stream +=
      c +
      " rg BT /" +
      (b ? "B" : "R") +
      " " +
      size +
      " Tf " +
      x +
      " " +
      y +
      " Td (" +
      safe(s, n) +
      ") Tj ET\n";
  }
  rect(0, 718, 612, 74, navy);
  line(
    "NORTHSTAR PAPER     /     EXECUTIVE REVIEW                                   SYNTHETIC DATA",
    34,
    769,
    9,
    "1 1 1",
    true,
  );
  line(title, 34, 737, 20, "1 1 1", true, 46);
  line("Portfolio overview", 34, 689, 14, teal, true);
  Object.entries(summary)
    .slice(0, 4)
    .forEach(([k, v], i) => {
      let x = 34 + i * 138;
      rect(x, 614, 132, 60, "0.93 0.96 0.97");
      line(k, x + 6, 655, 8, muted, false, 27);
      line(String(v), x + 6, 629, 17, navy, true, 13);
    });
  line("Decision focus", 34, 586, 13, teal, true);
  const words = guidance.split(" ");
  let str = "",
    y = 566;
  for (const word of words) {
    if (str.length + word.length > 88) {
      line(str, 34, y);
      str = "";
      y -= 14;
    }
    str += word + " ";
  }
  line(str, 34, y);
  line(
    "Portfolio focus groups   /   selected condition vs total",
    34,
    515,
    12,
    teal,
    true,
  );
  groups.slice(0, 4).forEach((g, i) => {
    let h = 491 - 18 * i;
    line(g.name, 34, h, 9, navy, false, 28);
    rect(215, h, 278, 7, "0.88 0.92 0.94");
    rect(215, h, (278 * g.ids.length) / g.total, 7, teal);
    line(g.ids.length + " / " + g.total, 505, h, 9);
  });
  line(
    scope + "   /   " + records.length + " in selection",
    34,
    398,
    13,
    teal,
    true,
    62,
  );
  line(
    "Top records by priority     |     ID, name, outcome, score and analyst disposition",
    34,
    379,
    9,
    muted,
  );
  records.slice(0, 7).forEach((r, i) => {
    let h = 349 - i * 40;
    line("#" + r.id + "  " + r.data.Name, 34, h, 10, navy, true, 47);
    line(r.label + " / " + r.score, 313, h, 9, teal, true, 25);
    line(decisions[r.id] || "Unreviewed", 481, h, 9, muted, false, 17);
    line(r.data.Owner + "  -  " + r.note, 34, h - 15, 8, muted, false, 106);
  });
  line(
    "Generated " +
      new Date().toISOString().slice(0, 10) +
      " UTC    /    Illustrative analysis only    /    See JSON for the full selection.",
    34,
    37,
    9,
    muted,
    false,
    105,
  );
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /R 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
  ];
  let pdf = "%PDF-1.4\n",
    offsets = "0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    offsets += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  pdf +=
    "xref\n0 7\n" +
    offsets +
    "trailer\n<< /Root 1 0 R /Size 7 >>\nstartxref\n" +
    pdf.length +
    "\n%%EOF\n";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  a.download = "executive-review.pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
