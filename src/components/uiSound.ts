export type UiSoundKind = 'hover' | 'click' | 'select' | 'open' | 'close';

type UiSoundHandler = (kind: UiSoundKind) => void;

let handler: UiSoundHandler | null = null;

export function registerUiSoundHandler(fn: UiSoundHandler | null): void {
  handler = fn;
}

export function playUiSound(kind: UiSoundKind): void {
  handler?.(kind);
}
