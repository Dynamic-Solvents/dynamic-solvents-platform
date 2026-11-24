# Field

Labelled native form controls. The components are `TextField`, `SelectField`, `TextAreaField`, `CheckboxGroup` and `FieldGrid`.

- **Labels:** every control is wrapped in its `<label>`, so the accessible name is the visible label. A checkbox group uses `<fieldset>` with a `<legend>`.
- **`hint`:** shown under the control and linked with `aria-describedby`.
- **`error`:** sets `aria-invalid` and shows a text message, also linked with `aria-describedby`. A red border alone is never the only signal.
- **Native constraints stay** (`required`, `maxLength`). The create-job form's validation and recovery are unchanged (D-016).
- **`FieldGrid`:** two columns that collapse to one at 760 px or narrower. Pass `wide` to make a field span both columns.
- **Mobile sizing:** controls are 36 px tall, or 44 px at 760 px or narrower. Mobile input text is 16 px, so iOS does not zoom in.

## States

The colours are `--ds-state-field-*`. The `pending` state does not apply to a field; the submit button shows it instead.

## Don't

- Use placeholder text instead of a label.
- Clear the user's entries after a failed save.
