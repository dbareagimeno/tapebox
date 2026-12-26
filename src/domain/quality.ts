/** `auto` saves data only on a mobile connection, where the browser can tell. */
export type QualitySetting = 'original' | 'saver' | 'auto';

export type StreamQuality = 'original' | 'saver';

/** `isCellular` is null when the browser does not say, as in Safari. */
export function resolveQuality(setting: QualitySetting, isCellular: boolean | null): StreamQuality {
  if (setting === 'auto') return isCellular ? 'saver' : 'original';
  return setting;
}
