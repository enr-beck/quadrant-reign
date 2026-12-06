/** Bietet Daten als JSON-Datei zum Herunterladen an (nur im Browser). */
export function downloadJson(fileName: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // erst nach dem Klick freigeben, sonst bricht der Download in manchen Browsern ab
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
