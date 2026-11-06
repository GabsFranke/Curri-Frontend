import { useCallback, useRef, type ChangeEvent, type ReactElement } from "react";

export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * The system file picker for a photo: render `input` once, call `open()` from
 * a click (browsers refuse to open the picker otherwise). `onPick` gets the
 * chosen file; the input is emptied so the same file can be picked twice.
 */
export function usePhotoPicker(onPick: (file: File) => void): { input: ReactElement; open: () => void } {
  const inputRef = useRef<HTMLInputElement>(null);
  const open = useCallback(() => inputRef.current?.click(), []);
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onPick(file);
  };
  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={PHOTO_ACCEPT}
      hidden
      onChange={handleChange}
    />
  );
  return { input, open };
}
