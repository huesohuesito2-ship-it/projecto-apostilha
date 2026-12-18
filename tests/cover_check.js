() => {
  const out = [];
  const norm = (s) => s.replace(/\s+/g, " ").trim();
  document.querySelectorAll('[data-testid="cover-title"]').forEach((t, idx) => {
    const root = t.closest('[role="img"]');
    if (!root) return;
    const rr = root.getBoundingClientRect();
    if (rr.width < 5) return;
    const frame = [...root.children].find((c) => c.style.inset && c.style.border);
    const fr = frame ? frame.getBoundingClientRect() : rr;
    const content = root.querySelector('.justify-between');
    const top = content.children[0].getBoundingClientRect();
    const bottom = content.children[content.children.length - 1].getBoundingClientRect();
    const role = root.querySelector('[data-testid="cover-role"]');
    const textRect = (el) => {
      let l = 1e9, r = -1e9, tp = 1e9, b = -1e9;
      el.querySelectorAll("div").forEach((d) => {
        const rg = document.createRange(); rg.selectNodeContents(d);
        const x = rg.getBoundingClientRect();
        if (x.width) { l = Math.min(l, x.left); r = Math.max(r, x.right); tp = Math.min(tp, x.top); b = Math.max(b, x.bottom); }
      });
      return { l, r, t: tp, b };
    };
    const tr = textRect(t);
    const ro = role ? textRect(role) : null;
    const label = root.getAttribute("title") || "";
    const [org, roleTxt] = label.split(" — ");
    const issues = [];
    const tol = 0.5;
    if (tr.l < fr.left - tol || tr.r > fr.right + tol) issues.push(`title outside frame x (${tr.l.toFixed(1)}-${tr.r.toFixed(1)} vs ${fr.left.toFixed(1)}-${fr.right.toFixed(1)})`);
    if (tr.t < top.bottom - tol) issues.push(`title touches EDICAO (${tr.t.toFixed(1)} < ${top.bottom.toFixed(1)})`);
    if (ro) {
      if (ro.l < fr.left - tol || ro.r > fr.right + tol) issues.push(`role outside frame x (${ro.l.toFixed(1)}-${ro.r.toFixed(1)} vs ${fr.left.toFixed(1)}-${fr.right.toFixed(1)})`);
      if (ro.b > bottom.top + tol) issues.push(`role touches GUIA (${ro.b.toFixed(1)} > ${bottom.top.toFixed(1)})`);
    } else if (tr.b > bottom.top + tol) issues.push("title touches GUIA");
    const shownTitle = norm(t.textContent.replace(/…/g, ""));
    if (t.textContent.includes("…")) issues.push("title ellipsized");
    if (role && roleTxt && norm(role.textContent).toUpperCase() !== norm(roleTxt).toUpperCase()) issues.push(`role words differ: "${norm(role.textContent)}"`);
    const linesT = [...t.querySelectorAll("div")].map((d) => d.textContent);
    const linesR = role ? [...role.querySelectorAll("div")].map((d) => d.textContent) : [];
    out.push({ idx, coverW: Math.round(rr.width), org, shownTitle, linesT, linesR,
      titleFs: getComputedStyle(t).fontSize, roleFs: role ? getComputedStyle(role).fontSize : null, issues });
  });
  return out;
}
