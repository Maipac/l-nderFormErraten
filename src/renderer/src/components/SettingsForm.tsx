import { DIFFICULTY_HINT, DIFFICULTY_LABEL } from '../../../shared/countries'
import { ATTEMPT_OPTIONS, ROUND_OPTIONS, type Difficulty, type Settings } from '../../../shared/types'
import { Segmented } from './Segmented'

interface Props {
  settings: Settings
  editable: boolean
  onChange: (s: Settings) => void
}

export function SettingsForm({ settings, editable, onChange }: Props) {
  return (
    <div className="settings">
      <Segmented<Difficulty>
        legend="Schwierigkeit"
        hint={DIFFICULTY_HINT[settings.difficulty]}
        disabled={!editable}
        value={settings.difficulty}
        options={(['leicht', 'mittel', 'schwer'] as const).map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))}
        onChange={(difficulty) => onChange({ ...settings, difficulty })}
      />
      <Segmented<number>
        legend="Runden"
        disabled={!editable}
        value={settings.rounds}
        options={ROUND_OPTIONS.map((r) => ({ value: r, label: String(r) }))}
        onChange={(rounds) => onChange({ ...settings, rounds })}
      />
      <Segmented<number | null>
        legend="Versuche pro Land"
        hint={
          settings.maxAttempts === null
            ? 'Raten, bis es stimmt. Aufgeben zählt 12 Punkte.'
            : `Nicht erraten zählt ${settings.maxAttempts + 2} Punkte.`
        }
        disabled={!editable}
        value={settings.maxAttempts}
        options={ATTEMPT_OPTIONS.map((a) => ({ value: a, label: a === null ? 'Unbegrenzt' : String(a) }))}
        onChange={(maxAttempts) => onChange({ ...settings, maxAttempts })}
      />
    </div>
  )
}
