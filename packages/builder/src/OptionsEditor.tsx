import { MESSAGES, type FieldAddress } from '@form-builder/core';
import type { Actions } from './controller.js';
import { CommitInput } from './props.js';
import { strings } from './strings.js';
import { uniqueSlug } from './slug.js';

interface Option {
  value: string;
  label: string;
}

/** Daftar opsi untuk field pilihan: label, nilai, urutan, tambah, dan hapus. */
export function OptionsEditor({ field, address, actions }: { field: { options: Option[] }; address: FieldAddress; actions: Actions }) {
  const options = field.options;
  const set = (next: Option[]) => actions.update(address, { options: next });

  const swap = (i: number, j: number) => {
    if (j < 0 || j >= options.length) return;
    const next = [...options];
    [next[i], next[j]] = [next[j]!, next[i]!];
    set(next);
  };

  const add = () => {
    const label = MESSAGES.defaults.option(options.length + 1);
    set([...options, { label, value: uniqueSlug(label, new Set(options.map((o) => o.value))) }]);
  };

  // Selama nilai opsi masih mengikuti label (hasil slug), mengubah label ikut mengubah nilainya.
  const changeLabel = (i: number, option: Option, label: string) => {
    const others = new Set(options.filter((_, j) => j !== i).map((o) => o.value));
    const followsLabel = option.value === uniqueSlug(option.label, others);
    actions.updateOption(address, option.value, followsLabel ? { label, value: uniqueSlug(label, others) } : { label });
  };

  return (
    <div class="fbb-group">
      <h4 class="fbb-heading">{strings.options}</h4>
      <ul class="fbb-options">
        {options.map((o, i) => (
          <li class="fbb-option" key={i}>
            <input
              class="fb-input"
              type="text"
              aria-label={strings.optionLabel(i + 1)}
              value={o.label}
              onInput={(e) => changeLabel(i, o, e.currentTarget.value)}
            />
            <div class="fbb-col">
              {/* key = nilai: draf direset bila nilai berubah dari luar (mengikuti label). */}
              <CommitInput
                key={o.value}
                id={`fbp-optval-${i}`}
                ariaLabel={strings.optionValue(i + 1)}
                value={o.value}
                onCommit={(v) => actions.updateOption(address, o.value, { value: v })}
              />
              <button type="button" class="fb-btn" aria-label={strings.moveUp} onClick={() => swap(i, i - 1)}>
                ↑
              </button>
              <button type="button" class="fb-btn" aria-label={strings.moveDown} onClick={() => swap(i, i + 1)}>
                ↓
              </button>
              <button
                type="button"
                class="fb-btn fb-btn-danger"
                aria-label={strings.remove}
                disabled={options.length <= 1}
                onClick={() => set(options.filter((_, j) => j !== i))}
              >
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" class="fb-btn" onClick={add}>
        {strings.addOption}
      </button>
    </div>
  );
}
