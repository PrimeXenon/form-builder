import { defineComponent, h, onBeforeUnmount, onMounted, ref, toRaw, watch, type PropType } from 'vue';
import type { FieldAddress, FormDefinition, Issue } from '@form-builder/core';
import { defineBuilder, type FbBuilderElement } from '@form-builder/builder';

if (typeof customElements !== 'undefined') defineBuilder();

const EVENTS = ['fb-change', 'fb-select', 'fb-schema-error'] as const;

/**
 * Pembungkus `<fb-builder>`.
 *
 * Event: `change` {schema, valid, issues}, `select`, `schema-error`, serta `update:schema` untuk
 * `v-model:schema`. `update:schema` hanya dikirim bila skema valid, supaya skema setengah jadi
 * (mis. regex rusak) tidak tersimpan tanpa sengaja. Metode lewat ref: `getSchema()`, `undo()`, `redo()`, `element`.
 */
export const FormBuilder = defineComponent({
  name: 'FormBuilder',
  props: {
    /** Skema yang dimuat. Skema yang berasal dari event `change` (objek yang sama) diabaikan, jadi riwayat undo aman. */
    schema: { type: Object as PropType<object>, default: undefined },
  },
  emits: {
    change: (_detail: { schema: FormDefinition; valid: boolean; issues: Issue[] }) => true,
    select: (_detail: { address: FieldAddress | null }) => true,
    'schema-error': (_detail: { issues: Issue[] }) => true,
    'update:schema': (_schema: FormDefinition) => true,
  },
  setup(props, { emit, expose }) {
    const el = ref<FbBuilderElement | null>(null);
    let echoed: unknown;

    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (e.type === 'fb-change') {
        echoed = detail.schema;
        emit('change', detail);
        if (detail.valid) emit('update:schema', detail.schema);
      } else if (e.type === 'fb-select') emit('select', detail);
      else emit('schema-error', detail);
    };

    onMounted(() => {
      const node = el.value!;
      for (const type of EVENTS) node.addEventListener(type, handler);
      if (props.schema !== undefined) node.schema = toRaw(props.schema);
    });
    onBeforeUnmount(() => {
      for (const type of EVENTS) el.value?.removeEventListener(type, handler);
    });

    watch(() => props.schema, (schema) => {
      const raw = schema && toRaw(schema);
      if (raw !== undefined && raw !== echoed && el.value) el.value.schema = raw;
    });

    expose({
      get element() {
        return el.value;
      },
      getSchema: () => el.value!.getSchema(),
      undo: () => el.value!.undo(),
      redo: () => el.value!.redo(),
    });

    return () => h('fb-builder', { ref: el });
  },
});
