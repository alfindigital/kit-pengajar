// CSV dan tanggal. Murni, tanpa DOM.

export function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Cegah sel dijalankan sebagai rumus di Excel atau Sheets.
export function safeCell(v) {
  const s = String(v ?? '');
  return /^\s*[=+\-@]|^[\t\r\n]/.test(s) ? "'" + s : s;
}

export function csvEscape(v) {
  const s = safeCell(v);
  return /[",;\r\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export const toCsv = (rows) => '\uFEFF' + rows.map((r) => r.map(csvEscape).join(',')).join('\r\n') + '\r\n';
