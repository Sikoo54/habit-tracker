/**
 * Time Picker Helper
 * Opens the native clock face as soon as the field is clicked, so scheduling a
 * habit never requires typing digits by hand.
 */

/** Shows the native time picker when supported; older browsers keep typing. */
export function openTimePicker(input: HTMLInputElement): void {
  try {
    input.showPicker();
  } catch {
    // Unsupported or blocked: the input still accepts manual entry as a fallback.
  }
}
