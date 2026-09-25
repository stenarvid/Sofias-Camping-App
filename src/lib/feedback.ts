type Sound = 'tap' | 'success';
let listener: ((sound: Sound) => void) | null = null;
export function registerFeedback(next: typeof listener) { listener = next; }
export function playFeedback(sound: Sound = 'tap') { listener?.(sound); }
