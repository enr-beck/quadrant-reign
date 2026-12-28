/** Lizenztext und die Bibliotheken, für die er gilt (Phase 171); gesammelt beim Build (`build/licenses.ts`) */
export interface LicenseGroup {
  /** Kurzname laut package.json, z. B. „MIT“ */
  license: string;
  text: string;
  packages: { name: string; version: string }[];
}
