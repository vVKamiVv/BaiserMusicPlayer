import { For } from 'solid-js';

import { t } from '@/i18n';

import { isNormal, PRESETS, REVERBS, type Preset, type Sound } from '../songs';

export interface SoundExtrasProps {
  sound: Sound;
  onChange: (change: Partial<Sound>) => void;
}

const isActive = (preset: Preset, sound: Sound) =>
  preset === 'normal'
    ? isNormal(sound)
    : sound.pitchFollows && sound.speed === PRESETS[preset].speed;

/** The presets and the reverb, below the slider */
export const SoundExtras = (props: SoundExtrasProps) => (
  <div
    // The menu would use the keys for its own entries. `on:`, as `onKeyDown`
    // would only be called after the menu.
    on:keydown={(event) => event.key !== 'Escape' && event.stopPropagation()}
  >
    <div
      aria-label={t('plugins.playback-speed.templates.presets.label')}
      class="playback-speed-presets"
      role="group"
    >
      <For each={Object.keys(PRESETS) as Preset[]}>
        {(preset) => (
          <button
            aria-pressed={isActive(preset, props.sound)}
            onClick={() => props.onChange(PRESETS[preset])}
            type="button"
          >
            {t(`plugins.playback-speed.templates.presets.${preset}`)}
          </button>
        )}
      </For>
    </div>
    <label class="playback-speed-reverb">
      <span>{t('plugins.playback-speed.templates.reverb.label')}</span>
      <select
        onChange={({ currentTarget }) =>
          props.onChange({ reverb: REVERBS[currentTarget.selectedIndex] })
        }
      >
        <For each={REVERBS}>
          {(reverb) => (
            <option selected={props.sound.reverb === reverb}>
              {t(`plugins.playback-speed.templates.reverb.${reverb}`)}
            </option>
          )}
        </For>
      </select>
    </label>
  </div>
);
