import { availableLanguages, languageLabels } from 'virtual:i18n';

import * as appConfig from '@/config';
import { t } from '@/i18n';

import { providerNames } from './providers';

import type {
  SyncedLyricsPluginConfig,
  TextAlignment,
  TextSize,
  TranslationSource,
} from './types';
import type { MenuContext } from '@/types/contexts';
import type { MenuItemConstructorOptions } from 'electron';

const textSizes: TextSize[] = ['small', 'normal', 'large', 'very-large'];
const textAlignments: TextAlignment[] = ['left', 'center', 'right'];
const translationSources: TranslationSource[] = [
  'genius-then-google',
  'only-genius',
];

export const menu = async (
  ctx: MenuContext<SyncedLyricsPluginConfig>,
): Promise<MenuItemConstructorOptions[]> => {
  const config = await ctx.getConfig();
  const translationLanguage =
    config.translationLanguage ?? appConfig.get('options.language') ?? 'en';

  return [
    {
      label: t('plugins.synced-lyrics.menu.preferred-provider.label'),
      toolTip: t('plugins.synced-lyrics.menu.preferred-provider.tooltip'),
      type: 'submenu',
      submenu: [
        {
          label: t('plugins.synced-lyrics.menu.preferred-provider.none.label'),
          toolTip: t(
            'plugins.synced-lyrics.menu.preferred-provider.none.tooltip',
          ),
          type: 'radio',
          checked: !config.preferredProvider,
          click() {
            // Not undefined: that keeps the saved provider
            ctx.setConfig({ preferredProvider: null });
          },
        },
        ...providerNames.map(
          (provider) =>
            ({
              label: provider,
              type: 'radio',
              checked: config.preferredProvider === provider,
              click() {
                ctx.setConfig({ preferredProvider: provider });
              },
            }) as const,
        ),
      ],
    },
    {
      label: t('plugins.synced-lyrics.menu.precise-timing.label'),
      toolTip: t('plugins.synced-lyrics.menu.precise-timing.tooltip'),
      type: 'checkbox',
      checked: config.preciseTiming,
      click(item) {
        ctx.setConfig({
          preciseTiming: item.checked,
        });
      },
    },
    {
      label: t('plugins.synced-lyrics.menu.word-by-word.label'),
      toolTip: t('plugins.synced-lyrics.menu.word-by-word.tooltip'),
      type: 'checkbox',
      checked: config.wordByWord,
      click(item) {
        ctx.setConfig({ wordByWord: item.checked });
      },
    },
    {
      label: t('plugins.synced-lyrics.menu.line-effect.label'),
      toolTip: t('plugins.synced-lyrics.menu.line-effect.tooltip'),
      type: 'submenu',
      submenu: [
        {
          label: t(
            'plugins.synced-lyrics.menu.line-effect.submenu.fancy.label',
          ),
          toolTip: t(
            'plugins.synced-lyrics.menu.line-effect.submenu.fancy.tooltip',
          ),
          type: 'radio',
          checked: config.lineEffect === 'fancy',
          click() {
            ctx.setConfig({
              lineEffect: 'fancy',
            });
          },
        },
        {
          label: t(
            'plugins.synced-lyrics.menu.line-effect.submenu.scale.label',
          ),
          toolTip: t(
            'plugins.synced-lyrics.menu.line-effect.submenu.scale.tooltip',
          ),
          type: 'radio',
          checked: config.lineEffect === 'scale',
          click() {
            ctx.setConfig({
              lineEffect: 'scale',
            });
          },
        },
        {
          label: t(
            'plugins.synced-lyrics.menu.line-effect.submenu.offset.label',
          ),
          toolTip: t(
            'plugins.synced-lyrics.menu.line-effect.submenu.offset.tooltip',
          ),
          type: 'radio',
          checked: config.lineEffect === 'offset',
          click() {
            ctx.setConfig({
              lineEffect: 'offset',
            });
          },
        },
        {
          label: t(
            'plugins.synced-lyrics.menu.line-effect.submenu.focus.label',
          ),
          toolTip: t(
            'plugins.synced-lyrics.menu.line-effect.submenu.focus.tooltip',
          ),
          type: 'radio',
          checked: config.lineEffect === 'focus',
          click() {
            ctx.setConfig({
              lineEffect: 'focus',
            });
          },
        },
      ],
    },
    {
      label: t('plugins.synced-lyrics.menu.text-size.label'),
      type: 'submenu',
      submenu: textSizes.map((textSize) => ({
        label: t(`plugins.synced-lyrics.menu.text-size.submenu.${textSize}`),
        type: 'radio',
        checked: config.textSize === textSize,
        click() {
          ctx.setConfig({ textSize });
        },
      })),
    },
    {
      label: t('plugins.synced-lyrics.menu.text-alignment.label'),
      type: 'submenu',
      submenu: textAlignments.map((textAlignment) => ({
        label: t(
          `plugins.synced-lyrics.menu.text-alignment.submenu.${textAlignment}`,
        ),
        type: 'radio',
        checked: config.textAlignment === textAlignment,
        click() {
          ctx.setConfig({ textAlignment });
        },
      })),
    },
    {
      label: t('plugins.synced-lyrics.menu.default-text-string.label'),
      toolTip: t('plugins.synced-lyrics.menu.default-text-string.tooltip'),
      type: 'submenu',
      submenu: [
        { label: '♪', value: '♪' },
        { label: '" "', value: ' ' },
        { label: '...', value: ['.', '..', '...'] },
        { label: '•••', value: ['•', '••', '•••'] },
        { label: '———', value: '———' },
      ].map(({ label, value }) => ({
        label,
        type: 'radio',
        checked:
          typeof value === 'string'
            ? config.defaultTextString === value
            : JSON.stringify(config.defaultTextString) ===
              JSON.stringify(value),
        click() {
          ctx.setConfig({ defaultTextString: value });
        },
      })),
    },
    {
      label: t('plugins.synced-lyrics.menu.romanization.label'),
      toolTip: t('plugins.synced-lyrics.menu.romanization.tooltip'),
      type: 'checkbox',
      checked: config.romanization,
      click(item) {
        ctx.setConfig({
          romanization: item.checked,
        });
      },
    },
    {
      label: t('plugins.synced-lyrics.menu.furigana.label'),
      toolTip: t('plugins.synced-lyrics.menu.furigana.tooltip'),
      type: 'checkbox',
      checked: config.furigana,
      click(item) {
        ctx.setConfig({ furigana: item.checked });
      },
    },
    {
      label: t('plugins.synced-lyrics.menu.translation.label'),
      toolTip: t('plugins.synced-lyrics.menu.translation.tooltip'),
      type: 'checkbox',
      checked: config.translation,
      click(item) {
        ctx.setConfig({ translation: item.checked });
      },
    },
    {
      label: t('plugins.synced-lyrics.menu.translation-source.label'),
      toolTip: t('plugins.synced-lyrics.menu.translation-source.tooltip'),
      type: 'submenu',
      submenu: translationSources.map((translationSource) => ({
        label: t(
          `plugins.synced-lyrics.menu.translation-source.submenu.${translationSource}`,
        ),
        type: 'radio',
        checked: config.translationSource === translationSource,
        click() {
          ctx.setConfig({ translationSource });
        },
      })),
    },
    {
      label: t('plugins.synced-lyrics.menu.translation-language.label'),
      toolTip: t('plugins.synced-lyrics.menu.translation-language.tooltip'),
      type: 'submenu',
      submenu: availableLanguages
        .map((language): MenuItemConstructorOptions => ({
          label: `${languageLabels[language].name} (${languageLabels[language].localName})`,
          type: 'radio',
          checked: translationLanguage === language,
          click() {
            ctx.setConfig({ translationLanguage: language });
          },
        }))
        .sort((a, b) => a.label!.localeCompare(b.label!)),
    },
    {
      label: t('plugins.synced-lyrics.menu.convert-chinese-character.label'),
      toolTip: t(
        'plugins.synced-lyrics.menu.convert-chinese-character.tooltip',
      ),
      type: 'submenu',
      submenu: [
        {
          label: t(
            'plugins.synced-lyrics.menu.convert-chinese-character.submenu.disabled.label',
          ),
          toolTip: t(
            'plugins.synced-lyrics.menu.convert-chinese-character.submenu.disabled.tooltip',
          ),
          type: 'radio',
          checked:
            config.convertChineseCharacter === 'disabled' ||
            config.convertChineseCharacter === undefined,
          click() {
            ctx.setConfig({
              convertChineseCharacter: 'disabled',
            });
          },
        },
        {
          label: t(
            'plugins.synced-lyrics.menu.convert-chinese-character.submenu.simplified-to-traditional.label',
          ),
          toolTip: t(
            'plugins.synced-lyrics.menu.convert-chinese-character.submenu.simplified-to-traditional.tooltip',
          ),
          type: 'radio',
          checked: config.convertChineseCharacter === 'simplifiedToTraditional',
          click() {
            ctx.setConfig({
              convertChineseCharacter: 'simplifiedToTraditional',
            });
          },
        },
        {
          label: t(
            'plugins.synced-lyrics.menu.convert-chinese-character.submenu.traditional-to-simplified.label',
          ),
          toolTip: t(
            'plugins.synced-lyrics.menu.convert-chinese-character.submenu.traditional-to-simplified.tooltip',
          ),
          type: 'radio',
          checked: config.convertChineseCharacter === 'traditionalToSimplified',
          click() {
            ctx.setConfig({
              convertChineseCharacter: 'traditionalToSimplified',
            });
          },
        },
      ],
    },
    {
      label: t('plugins.synced-lyrics.menu.show-time-codes.label'),
      toolTip: t('plugins.synced-lyrics.menu.show-time-codes.tooltip'),
      type: 'checkbox',
      checked: config.showTimeCodes,
      click(item) {
        ctx.setConfig({
          showTimeCodes: item.checked,
        });
      },
    },
    {
      label: t('plugins.synced-lyrics.menu.show-lyrics-even-if-inexact.label'),
      toolTip: t(
        'plugins.synced-lyrics.menu.show-lyrics-even-if-inexact.tooltip',
      ),
      type: 'checkbox',
      checked: config.showLyricsEvenIfInexact,
      click(item) {
        ctx.setConfig({
          showLyricsEvenIfInexact: item.checked,
        });
      },
    },
  ];
};
