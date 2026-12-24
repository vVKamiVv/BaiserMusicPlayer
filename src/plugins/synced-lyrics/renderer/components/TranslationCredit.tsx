import { Show } from 'solid-js';

import { t } from '@/i18n';

import { translationCredit } from '../translation';

export const TranslationCredit = () => (
  <div class="translation-credit">
    {t('plugins.synced-lyrics.translation-credit.label')}{' '}
    <Show when={translationCredit()?.geniusUrl}>
      {(url) => (
        <a href={url()} rel="noreferrer" target="_blank">
          {t('plugins.synced-lyrics.translation-credit.genius')}
        </a>
      )}
    </Show>
    <Show when={translationCredit()?.geniusUrl && translationCredit()?.google}>
      {', '}
    </Show>
    <Show when={translationCredit()?.google}>
      {t('plugins.synced-lyrics.translation-credit.google')}
    </Show>
  </div>
);
