import type { QualitySetting } from '../domain/quality';
import { useNavigation } from '../state/NavigationContext';
import { useSettings } from '../state/SettingsContext';
import { SHORTCUTS } from '../state/useKeyboardShortcuts';
import { Sheet } from './Sheet';

const QUALITIES: { value: QualitySetting; label: string; detail: string }[] = [
  { value: 'original', label: 'Original', detail: 'El fichero tal cual, sin pérdida de calidad.' },
  {
    value: 'saver',
    label: 'Ahorro de datos',
    detail: 'MP3 a 160 kbps: gasta varias veces menos.',
  },
  { value: 'auto', label: 'Automática', detail: 'Ahorro con datos móviles y original con Wi-Fi.' },
];

const HEADING = 'px-2 pb-1 text-xs font-semibold tracking-wider text-muted uppercase';

export function SettingsSheet() {
  const { closeOverlay } = useNavigation();
  const { quality, canDetectCellular, update } = useSettings();
  // Only offered where the browser can tell the connection apart
  const options = QUALITIES.filter(({ value }) => value !== 'auto' || canDetectCellular);

  return (
    <Sheet title="Ajustes" onClose={() => closeOverlay('settings')}>
      <fieldset>
        <legend className={HEADING}>Calidad de sonido</legend>
        {options.map(({ value, label, detail }) => (
          <label
            key={value}
            className="flex cursor-pointer items-center justify-between gap-4 rounded-xl px-2 py-3 hover:bg-white/5"
          >
            <span>
              <span className="block text-[15px]">{label}</span>
              <span className="block text-xs text-muted">{detail}</span>
            </span>
            <input
              type="radio"
              name="quality"
              checked={quality === value}
              onChange={() => update({ quality: value })}
              className="h-5 w-5 shrink-0 accent-accent"
            />
          </label>
        ))}
        <p className="px-2 text-xs text-muted">El cambio se nota en la siguiente canción.</p>
      </fieldset>

      <section className="mt-6 hidden md:block">
        <h3 className={HEADING}>Atajos de teclado</h3>
        <dl className="px-2">
          {SHORTCUTS.map(({ keys, action }) => (
            <div key={keys} className="flex justify-between gap-4 py-1.5 text-sm">
              <dt className="text-muted">{action}</dt>
              <dd>
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-sans text-xs">{keys}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </Sheet>
  );
}
