import { inject, type InjectionKey, type Ref } from 'vue';

/**
 * What UiFormField gives the control inside it. UiInput/UiTextarea read it so the
 * caller never wires id / aria-describedby / aria-invalid by hand.
 * Custom controls can use it too: `const field = useFormField()`.
 */
export interface FormFieldContext {
  id: Ref<string>;
  describedBy: Ref<string | undefined>;
  invalid: Ref<boolean>;
  required: Ref<boolean>;
}

export const formFieldKey: InjectionKey<FormFieldContext> = Symbol('UiFormField');

/** The surrounding UiFormField's context, or null when the control stands alone. */
export function useFormField() {
  return inject(formFieldKey, null);
}

/** Shared look for text controls. Border uses content-400: ≥3:1 non-text contrast in both modes. */
export const fieldControlClass = [
  'block w-full rounded-md border border-content-400 bg-surface-0 px-3 py-2 text-content-0',
  'placeholder:text-content-400',
  'aria-[invalid=true]:border-error-700',
  'disabled:cursor-not-allowed disabled:bg-surface-100 disabled:text-content-400',
].join(' ');
