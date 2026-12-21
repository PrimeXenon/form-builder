import { defineComponent, h, onBeforeUnmount, onMounted, ref, toRaw, watch, type PropType } from 'vue';
import type { Issue, Values } from '@form-builder/core';
import { defineRenderer, type CustomControls, type FbRendererElement } from '@form-builder/renderer';

if (typeof customElements !== 'undefined') defineRenderer();

const EVENTS = ['fb-change', 'fb-submit', 'fb-invalid', 'fb-schema-error'] as const;

/**
 * Pembungkus `<fb-renderer>`.
 *
 * Event: `change`, `submit`, `invalid`, `schema-error`, serta `update:values` untuk `v-model:values`.
 * Metode lewat ref: `validate()`, `submit()`, `reset()`, `getValues()`, dan `element`.
 */
export const FormRenderer = defineComponent({
  name: 'FormRenderer',
  props: {
    /** Skema JSON. Ganti dengan objek baru untuk memuat skema lain (perubahan di dalam objek tidak terdeteksi). */
    schema: { type: Object as PropType<object>, default: undefined },
    values: { type: Object as PropType<Values>, default: undefined },
    disabled: { type: Boolean, default: false },
    hideSubmit: { type: Boolean, default: false },
    submitLabel: { type: String, default: undefined },
    customControls: { type: Object as PropType<CustomControls>, default: undefined },
  },
  emits: {
    change: (_detail: { values: Values; errors: Record<string, string> }) => true,
    submit: (_detail: { values: Values }) => true,
    invalid: (_detail: { errors: Record<string, string> }) => true,
    'schema-error': (_detail: { issues: Issue[] }) => true,
    'update:values': (_values: Values) => true,
  },
  setup(props, { emit, expose }) {
    const el = ref<FbRendererElement | null>(null);
    let echoed: Values | undefined;

    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      switch (e.type) {
        case 'fb-change':
          echoed = detail.values;
          emit('change', detail);
          emit('update:values', detail.values);
          break;
        case 'fb-submit':
          emit('submit', detail);
          break;
        case 'fb-invalid':
          emit('invalid', detail);
          break;
        default:
          emit('schema-error', detail);
      }
    };

    const applyOptions = () => {
      const node = el.value;
      if (!node) return;
      node.disabled = props.disabled;
      node.toggleAttribute('no-submit', props.hideSubmit);
      if (props.submitLabel === undefined) node.removeAttribute('submit-label');
      else node.setAttribute('submit-label', props.submitLabel);
      node.customControls = props.customControls && toRaw(props.customControls);
    };

    onMounted(() => {
      const node = el.value!;
      for (const type of EVENTS) node.addEventListener(type, handler);
      applyOptions();
      if (props.schema !== undefined) node.schema = toRaw(props.schema);
      if (props.values !== undefined) node.values = toRaw(props.values);
    });
    onBeforeUnmount(() => {
      for (const type of EVENTS) el.value?.removeEventListener(type, handler);
    });

    watch(() => props.schema, (schema) => {
      if (schema !== undefined && el.value) el.value.schema = toRaw(schema);
    });
    watch(() => props.values, (values) => {
      const raw = values && toRaw(values);
      if (raw !== undefined && raw !== echoed && el.value) el.value.values = raw;
    });
    watch(() => [props.disabled, props.hideSubmit, props.submitLabel, props.customControls], applyOptions);

    expose({
      get element() {
        return el.value;
      },
      validate: () => el.value!.validate(),
      submit: () => el.value!.submit(),
      reset: () => el.value!.reset(),
      getValues: () => el.value!.getValues(),
    });

    return () => h('fb-renderer', { ref: el });
  },
});
