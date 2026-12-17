() => {
  const W = window.innerWidth;
  const r = { sw: document.documentElement.scrollWidth, w: W, offenders: [], smallFont: 0, smallFontEx: [], smallTap: [], inputZoom: [], brokenImg: [], clipped: [] };
  const desc = (el) => (el.getAttribute('data-testid') ? '[' + el.getAttribute('data-testid') + ']' : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 3).join('.') : '')) + ' "' + (el.innerText || el.value || '').trim().slice(0, 25).replace(/\n/g, ' ') + '"';
  const visible = (el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const inScroller = (el) => { let p = el.parentElement; while (p && p !== document.body) { const s = getComputedStyle(p); if (['auto', 'scroll', 'hidden', 'clip'].includes(s.overflowX)) return true; p = p.parentElement; } return false; };
  document.querySelectorAll('body *').forEach((el) => {
    if (!visible(el)) return;
    const b = el.getBoundingClientRect();
    if ((b.right > W + 1 || b.left < -1) && !inScroller(el) && getComputedStyle(el).position !== 'fixed') { if (r.offenders.length < 8) r.offenders.push(desc(el) + ' L' + Math.round(b.left) + ' R' + Math.round(b.right)); }
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (hasText) {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 12) { r.smallFont++; if (r.smallFontEx.length < 4) r.smallFontEx.push(desc(el) + ' ' + fs + 'px'); }
      const s = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 2 && ['hidden', 'clip'].includes(s.overflowX) && s.textOverflow !== 'ellipsis' && r.clipped.length < 6) r.clipped.push(desc(el));
    }
  });
  document.querySelectorAll('a, button, input, select, textarea, [role=button], [role=tab]').forEach((el) => {
    if (!visible(el)) return;
    const b = el.getBoundingClientRect();
    if ((b.height < 32 || b.width < 32) && r.smallTap.length < 12) r.smallTap.push(desc(el) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) && !['checkbox', 'radio', 'hidden', 'range'].includes(el.type) && parseFloat(getComputedStyle(el).fontSize) < 16 && r.inputZoom.length < 6) r.inputZoom.push(desc(el) + ' ' + getComputedStyle(el).fontSize);
  });
  document.querySelectorAll('img').forEach((img) => { if (img.complete && img.naturalWidth === 0) r.brokenImg.push(img.src.slice(-60)); else if (img.naturalWidth && visible(img)) { const b = img.getBoundingClientRect(); const of = getComputedStyle(img).objectFit; const ar1 = img.naturalWidth / img.naturalHeight, ar2 = b.width / b.height; if (of === 'fill' && Math.abs(ar1 - ar2) / ar1 > 0.15) r.brokenImg.push('DISTORTED ' + img.src.slice(-40)); } });
  return r;
}
