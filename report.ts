export function save(name: string, body: string, type: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// Plain-text, paginated brief. ASCII fallback keeps byte offsets deterministic.
export function writePDF(title: string, fields: Record<string, string>) {
  const printable = (s: string) =>
    s
      .replace(/[→]/g, " -> ")
      .replace(/[–—·]/g, " - ")
      .replace(/[^ -~]/g, " ");
  const escape = (s: string) => printable(s).replace(/[()\\]/g, "\\$&");
  const pages: string[] = [];
  let stream = "",
    y = 0;
  function line(
    s: string,
    x: number,
    at: number,
    size: number,
    bold = false,
    color = "0.09 0.16 0.24",
  ) {
    stream +=
      color +
      " rg BT /" +
      (bold ? "B" : "R") +
      " " +
      size +
      " Tf " +
      x +
      " " +
      at +
      " Td (" +
      escape(s) +
      ") Tj ET\n";
  }
  function next() {
    if (stream) pages.push(stream);
    stream = "0.05 0.13 0.22 rg 0 704 612 88 re f\n";
    line(
      "NORTHSTAR PAPER    /    SYNTHETIC DATA",
      35,
      763,
      10,
      true,
      "0.5 0.95 0.85",
    );
    line(title, 35, 726, 19, true, "1 1 1");
    line(
      "Analyst simulation     /     " +
        new Date().toISOString().slice(0, 10) +
        " UTC     /     Page " +
        (pages.length + 1),
      35,
      24,
      9,
    );
    y = 677;
  }
  next();
  for (const [key, value] of Object.entries(fields)) {
    if (y < 92) next();
    line(key.toUpperCase(), 35, y, 9, true, "0.02 0.37 0.34");
    y -= 16;
    let s = printable(value || "-");
    while (s) {
      if (y < 50) next();
      let end = Math.min(81, s.length);
      if (s.length > end && s.lastIndexOf(" ", end) > 38)
        end = s.lastIndexOf(" ", end);
      line(s.slice(0, end), 35, y, 10);
      s = s.slice(end).trimStart();
      y -= 14;
    }
    y -= 8;
  }
  pages.push(stream);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [" +
      pages.map((_, i) => 5 + 2 * i + " 0 R").join(" ") +
      "] /Count " +
      pages.length +
      " >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];
  pages.forEach((s, i) =>
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents " +
        (6 + 2 * i) +
        " 0 R >>",
      "<< /Length " + s.length + " >>\nstream\n" + s + "endstream",
    ),
  );
  let body = "%PDF-1.4\n",
    xref = "0000000000 65535 f \n";
  objects.forEach((o, i) => {
    xref += String(body.length).padStart(10, "0") + " 00000 n \n";
    body += i + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  body +=
    "xref\n0 " +
    (objects.length + 1) +
    "\n" +
    xref +
    "trailer\n<< /Root 1 0 R /Size " +
    (objects.length + 1) +
    " >>\nstartxref\n" +
    body.length +
    "\n%%EOF\n";
  save("assessment.pdf", body, "application/pdf");
}
