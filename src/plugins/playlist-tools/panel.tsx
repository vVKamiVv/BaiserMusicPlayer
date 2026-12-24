import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Match,
  onCleanup,
  onMount,
  Show,
  Switch,
  type JSX,
} from 'solid-js';

import { t } from '@/i18n';
import { formatSeconds } from '@/utils/format-seconds';

import {
  findDuplicates,
  findSwaps,
  readPlaylist,
  removeEntries,
  replaceVideos,
  type Duplicate,
  type Entry,
  type Outcome,
  type Request,
  type Search,
  type Song,
  type Swap,
} from './playlist';

type Kind = 'remove' | 'replace';

type Phase =
  | { at: 'reading'; count: number }
  | { at: 'failed' }
  | { at: 'lists' }
  | { at: 'ask'; kind: Kind }
  | { at: 'running'; done: number; total: number }
  | { at: 'done'; text: string };

/** Every action only touches this playlist, whatever page is open by then */
interface PanelProps {
  playlist: { id: string; title: string };
  request: Request;
  onClose: () => void;
  /** After the last change, with the panel closed */
  onChanged: () => void;
  /** Until then, the playlist can't be read */
  onChanging: (changing: boolean) => void;
  /** Something ended after the panel was closed */
  notify: (text: string) => void;
}

const describe = (song: Song) =>
  [song.artists, song.seconds === undefined ? '' : formatSeconds(song.seconds)]
    .filter(Boolean)
    .join(' · ');

const focus = (element: HTMLElement) => queueMicrotask(() => element.focus());

const Button = (props: {
  label: string;
  filled?: boolean;
  disabled?: boolean;
  ref?: (element: HTMLButtonElement) => void;
  onClick: () => void;
}) => (
  <button
    class="ytSpecButtonShapeNextHost ytSpecButtonShapeNextMono ytSpecButtonShapeNextSizeM"
    classList={{
      ytSpecButtonShapeNextFilled: props.filled,
      ytSpecButtonShapeNextTonal: !props.filled,
      ytSpecButtonShapeNextDisabled: props.disabled,
    }}
    disabled={props.disabled}
    // A double click must not answer the question that the first click asks
    onClick={(event) => event.detail < 2 && props.onClick()}
    ref={(element) => props.ref?.(element)}
    type="button"
  >
    {props.label}
  </button>
);

const List = <Item extends { entry: Entry }>(props: {
  title: string;
  items: Item[];
  ticked: ReadonlySet<string>;
  onTick: (ids: string[], on: boolean) => void;
  note?: (item: Item) => string;
  children?: JSX.Element;
}) => {
  const ids = () => props.items.map(({ entry }) => entry.setVideoId);
  const count = () => ids().filter((id) => props.ticked.has(id)).length;

  return (
    <section>
      <h3>
        {props.title} ({props.items.length})
      </h3>
      {props.children}
      <Show
        fallback={<p>{t('plugins.playlist-tools.panel.none')}</p>}
        when={props.items.length}
      >
        <label>
          <input
            checked={count() === props.items.length}
            onChange={(event) =>
              props.onTick(ids(), event.currentTarget.checked)
            }
            ref={(element) =>
              createEffect(() => {
                element.indeterminate =
                  count() > 0 && count() < props.items.length;
              })
            }
            type="checkbox"
          />
          {t('plugins.playlist-tools.panel.all')}
        </label>
        <ul>
          <For each={props.items}>
            {(item) => (
              <li>
                <label>
                  <input
                    checked={props.ticked.has(item.entry.setVideoId)}
                    onChange={(event) =>
                      props.onTick(
                        [item.entry.setVideoId],
                        event.currentTarget.checked,
                      )
                    }
                    type="checkbox"
                  />
                  <span>
                    {item.entry.position}. {item.entry.title}
                    <small>{describe(item.entry)}</small>
                    <Show when={props.note?.(item)}>
                      {(note) => <small>{note()}</small>}
                    </Show>
                  </span>
                </label>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
};

export const PlaylistToolsPanel = (props: PanelProps) => {
  let dialog: HTMLDialogElement | undefined;
  let closeButton: HTMLButtonElement | undefined;
  let closed = false;
  let changed = false;
  let reading = new AbortController();
  let running: AbortController | undefined;

  const [phase, setPhase] = createSignal<Phase>({ at: 'reading', count: 0 });
  const [entries, setEntries] = createSignal<Entry[]>([]);
  const [search, setSearch] = createSignal<Search>();
  const [searchEnded, setSearchEnded] = createSignal(false);
  const [toRemove, setToRemove] = createSignal<ReadonlySet<string>>(new Set());
  const [toReplace, setToReplace] = createSignal<ReadonlySet<string>>(
    new Set(),
  );

  const at = <At extends Phase['at']>(name: At) => {
    const current = phase();
    return current.at === name
      ? (current as Extract<Phase, { at: At }>)
      : undefined;
  };
  const duplicates = createMemo(() => findDuplicates(entries()));
  const unavailable = createMemo(() =>
    entries()
      .filter((entry) => !entry.playable)
      .map((entry) => ({ entry })),
  );
  const swaps = () => search()?.swaps ?? [];
  const chosenEntries = () =>
    entries().filter((entry) => toRemove().has(entry.setVideoId));
  const chosenSwaps = () =>
    swaps().filter(({ entry }) => toReplace().has(entry.setVideoId));

  const check = async () => {
    reading = new AbortController();
    const { signal } = reading;
    setPhase({ at: 'reading', count: 0 });
    setSearch(undefined);
    setSearchEnded(false);
    setToReplace(new Set<string>());

    try {
      const found = await readPlaylist(
        props.request,
        props.playlist.id,
        signal,
        (count) => setPhase({ at: 'reading', count }),
      );
      if (signal.aborted) return;

      setEntries(found);
      setToRemove(
        new Set(
          duplicates()
            .filter(({ sameVideo }) => sameVideo)
            .map(({ entry }) => entry.setVideoId),
        ),
      );
      setPhase({ at: 'lists' });
    } catch (error) {
      if (signal.aborted) return;
      console.error('[playlist-tools] could not read the playlist', error);
      setPhase({ at: 'failed' });
      return;
    }

    await findSwaps(props.request, entries(), signal, setSearch);
    if (!signal.aborted) setSearchEnded(true);
  };

  const describeOutcome = (kind: Kind, total: number, outcome: Outcome) => {
    const { done, failed } = outcome;
    const texts = [
      t(
        `plugins.playlist-tools.panel.result.${kind === 'remove' ? 'removed' : 'replaced'}`,
        { done, total, playlist: props.playlist.title },
      ),
    ];
    if (failed) {
      const step =
        kind === 'replace' && failed.step === 'remove' ? 'last' : failed.step;
      texts.push(
        t(`plugins.playlist-tools.panel.result.failed-${step}`, {
          title: failed.entry.title,
        }),
      );
    }
    return texts.join(' ');
  };

  const perform = async (kind: Kind) => {
    reading.abort();
    running = new AbortController();
    const { signal } = running;
    const removed = chosenEntries();
    const replaced = chosenSwaps();
    const total = kind === 'remove' ? removed.length : replaced.length;
    const onProgress = (done: number) =>
      setPhase({ at: 'running', done, total });

    onProgress(0);
    changed = true;
    props.onChanging(true);
    const outcome =
      kind === 'remove'
        ? await removeEntries(
            props.request,
            props.playlist.id,
            removed,
            signal,
            onProgress,
          )
        : await replaceVideos(
            props.request,
            props.playlist.id,
            replaced,
            signal,
            onProgress,
          );
    running = undefined;
    props.onChanging(false);

    const text = describeOutcome(kind, total, outcome);
    setPhase({ at: 'done', text });
    if (closed) {
      props.notify(text);
      props.onChanged();
    }
  };

  const tick = (set: typeof setToRemove) => (ids: string[], on: boolean) => {
    set((before) => {
      const after = new Set(before);
      for (const id of ids) {
        if (on) after.add(id);
        else after.delete(id);
      }
      return after;
    });
  };

  onMount(() => {
    dialog?.showModal();
    check();
  });
  onCleanup(() => {
    closed = true;
    // Gives the focus back
    dialog?.close();
    reading.abort();
    // The song it is at gets finished, and perform() does the rest
    if (running) running.abort();
    else if (changed) props.onChanged();
  });

  return (
    <dialog
      aria-labelledby="ytmd-playlist-tools-title"
      class="ytmd-playlist-tools"
      on:cancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
      // YouTube Music has shortcuts on the whole page, such as space
      on:keydown={(event) => event.stopPropagation()}
      ref={(element) => {
        dialog = element;
      }}
    >
      <header>
        <h2 id="ytmd-playlist-tools-title">
          {t('plugins.playlist-tools.name')}: {props.playlist.title}
        </h2>
        <button
          aria-label={t('plugins.playlist-tools.panel.close')}
          class="ytmd-playlist-tools-close"
          onClick={() => props.onClose()}
          ref={(element) => {
            closeButton = element;
          }}
          type="button"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        </button>
      </header>

      <Show when={at('lists') ?? at('ask') ?? at('running')}>
        <div class="ytmd-playlist-tools-lists">
          <fieldset disabled={!at('lists')}>
            <p>
              {t('plugins.playlist-tools.panel.summary', {
                count: entries().length,
              })}
            </p>
            <List<Duplicate>
              items={duplicates()}
              note={({ first, sameVideo }) =>
                t(
                  `plugins.playlist-tools.panel.${sameVideo ? 'same-video' : 'same-song'}`,
                  { position: first.position },
                )
              }
              onTick={tick(setToRemove)}
              ticked={toRemove()}
              title={t('plugins.playlist-tools.panel.duplicates')}
            />
            <List
              items={unavailable()}
              onTick={tick(setToRemove)}
              ticked={toRemove()}
              title={t('plugins.playlist-tools.panel.unavailable')}
            >
              <Show when={unavailable().length}>
                <p>{t('plugins.playlist-tools.panel.unavailable-note')}</p>
              </Show>
            </List>
            <List<Swap>
              items={swaps()}
              note={({ song }) =>
                t('plugins.playlist-tools.panel.song', {
                  song: `${song.title} · ${describe(song)}`,
                })
              }
              onTick={tick(setToReplace)}
              ticked={toReplace()}
              title={t('plugins.playlist-tools.panel.videos')}
            >
              <Show when={search()}>
                {(state) => (
                  <Show
                    fallback={
                      <Show when={state().checked < state().total}>
                        <p>
                          {t('plugins.playlist-tools.panel.unchecked', {
                            count: state().total - state().checked,
                          })}
                        </p>
                      </Show>
                    }
                    when={!searchEnded()}
                  >
                    <p>
                      {t('plugins.playlist-tools.panel.searching', {
                        checked: state().checked,
                        total: state().total,
                      })}
                    </p>
                  </Show>
                )}
              </Show>
            </List>
          </fieldset>
        </div>
      </Show>

      <footer>
        <p role="status">
          <Switch>
            <Match when={at('reading')}>
              {(state) =>
                t('plugins.playlist-tools.panel.reading', {
                  count: state().count,
                })
              }
            </Match>
            <Match when={at('failed')}>
              {t('plugins.playlist-tools.panel.read-failed')}
            </Match>
            <Match when={at('ask')}>
              {(state) => (
                <>
                  <strong>
                    {t(`plugins.playlist-tools.panel.ask.${state().kind}`, {
                      count:
                        state().kind === 'remove'
                          ? chosenEntries().length
                          : chosenSwaps().length,
                      playlist: props.playlist.title,
                    })}
                  </strong>{' '}
                  {t('plugins.playlist-tools.panel.ask.note')}
                </>
              )}
            </Match>
            <Match when={at('running')}>
              {(state) =>
                t('plugins.playlist-tools.panel.running', {
                  done: state().done,
                  total: state().total,
                })
              }
            </Match>
            <Match when={at('done')}>{(state) => state().text}</Match>
          </Switch>
        </p>
        <div class="ytmd-playlist-tools-buttons">
          <Switch>
            <Match when={at('lists')}>
              <Button
                disabled={!chosenEntries().length}
                label={t('plugins.playlist-tools.panel.remove', {
                  count: chosenEntries().length,
                })}
                onClick={() => setPhase({ at: 'ask', kind: 'remove' })}
              />
              <Button
                disabled={!chosenSwaps().length}
                label={t('plugins.playlist-tools.panel.replace', {
                  count: chosenSwaps().length,
                })}
                onClick={() => setPhase({ at: 'ask', kind: 'replace' })}
              />
            </Match>
            <Match when={at('ask')}>
              {(state) => (
                <>
                  <Button
                    label={t('plugins.playlist-tools.panel.ask.cancel')}
                    onClick={() => {
                      setPhase({ at: 'lists' });
                      closeButton?.focus();
                    }}
                    ref={focus}
                  />
                  <Button
                    filled
                    label={t(`plugins.playlist-tools.panel.${state().kind}`, {
                      count:
                        state().kind === 'remove'
                          ? chosenEntries().length
                          : chosenSwaps().length,
                    })}
                    onClick={() => perform(state().kind)}
                  />
                </>
              )}
            </Match>
            <Match when={at('running')}>
              <Button
                label={t('plugins.playlist-tools.panel.stop')}
                onClick={() => running?.abort()}
                ref={focus}
              />
            </Match>
            <Match when={at('failed') ?? at('done')}>
              <Button
                label={t('plugins.playlist-tools.panel.again')}
                onClick={check}
                ref={focus}
              />
            </Match>
          </Switch>
        </div>
      </footer>
    </dialog>
  );
};
