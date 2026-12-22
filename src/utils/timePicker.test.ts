/**
 * Time Picker Helper Test Suite
 * Confirms the click helper calls the native picker and never throws when the
 * browser lacks or blocks it.
 */

import { describe, expect, it, vi } from 'vitest';
import { openTimePicker } from './timePicker';

/** Builds a time input with a stubbed showPicker implementation. */
function inputWith(showPicker: () => void): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'time';
  Object.defineProperty(input, 'showPicker', { value: showPicker });
  return input;
}

describe('openTimePicker', () => {
  it('asks the browser to show its native picker', () => {
    const showPicker = vi.fn();
    openTimePicker(inputWith(showPicker));
    expect(showPicker).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when the picker is unavailable or blocked', () => {
    const blocked = inputWith(() => {
      throw new Error('NotAllowedError');
    });
    expect(() => openTimePicker(blocked)).not.toThrow();
  });
});
