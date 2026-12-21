import type { Issue } from '@form-builder/core';
import { defaultStrings, type Strings } from './strings.js';

/** Daftar masalah saat skema form tidak valid. */
export function SchemaError({ issues, strings = defaultStrings }: { issues: readonly Issue[]; strings?: Strings }) {
  return (
    <div class="fb-schema-error" role="alert">
      <h3>{strings.schemaErrorTitle}</h3>
      <ul>
        {issues.map((i, n) => (
          <li key={n}>
            {i.path ? <code>{i.path}</code> : null} {i.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
