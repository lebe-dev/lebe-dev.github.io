<script lang="ts">
  import { onMount } from 'svelte';
  import CloudDownloadIcon from '@lucide/svelte/icons/cloud-download';
  import CloudCheckIcon from '@lucide/svelte/icons/cloud-check';
  import XIcon from '@lucide/svelte/icons/x';
  import WifiOffIcon from '@lucide/svelte/icons/wifi-off';
  import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
  import { formatBytes } from '../sw/shared.js';
  import { captureOffline, warnOffline } from '$lib/sentry';

  type Labels = {
    badge: string;
    badgeTitle: string;
    save: string;
    saving: string;
    saved: string;
    cancel: string;
    remove: string;
    failed: string;
    updateAvailable: string;
    updateAction: string;
    updateDismiss: string;
  };

  let { lang, labels }: { lang: string; labels: Labels } = $props();

  // `null` until the worker answers — the button stays hidden so browsers
  // without service workers never show a control that cannot work.
  let known = $state(false);
  let complete = $state(false);
  let syncing = $state(false);
  let failed = $state(0);
  let savedBytes = $state(0);
  let totalBytes = $state(0);
  let saved = $state(0);
  let total = $state(0);
  let online = $state(true);
  let updateReady = $state(false);
  let updateDismissed = $state(false);

  let worker: ServiceWorker | null = null;
  let waitingWorker: ServiceWorker | null = null;
  let reloadOnControllerChange = false;

  const progress = $derived(
    totalBytes > 0 ? savedBytes / totalBytes : total > 0 ? saved / total : 0,
  );

  const sizeLabel = $derived(totalBytes > 0 ? formatBytes(totalBytes, lang) : '');

  const buttonLabel = $derived.by(() => {
    if (syncing) return `${labels.cancel} — ${Math.round(progress * 100)}%`;
    if (complete) return sizeLabel ? `${labels.saved} (${sizeLabel})` : labels.saved;
    return sizeLabel ? `${labels.save} (${sizeLabel})` : labels.save;
  });

  const send = (message: Record<string, unknown>) => worker?.postMessage({ ...message, lang });

  const onClick = () => {
    if (syncing) {
      send({ type: 'OFFLINE_CANCEL' });
      return;
    }
    if (complete) {
      send({ type: 'OFFLINE_PURGE' });
      return;
    }
    failed = 0;
    syncing = true;
    send({ type: 'OFFLINE_SAVE' });
  };

  // The button keeps its focus-visible ring for keyboard activation, but a
  // mouse/touch click leaves it focused too — that draws the same ring
  // around an icon button, which reads as a stray black frame. Blur only
  // when the click came from a pointer.
  let pointerActivated = false;
  const onPointerDown = () => {
    pointerActivated = true;
  };
  const onButtonClick = (event: MouseEvent) => {
    onClick();
    if (pointerActivated) (event.currentTarget as HTMLElement).blur();
    pointerActivated = false;
  };

  const applyUpdate = () => {
    reloadOnControllerChange = true;
    waitingWorker?.postMessage({ type: 'SKIP_WAITING' });
  };

  const onMessage = (event: MessageEvent) => {
    const data = event.data;
    if (!data || data.lang !== lang) return;

    if (data.type === 'OFFLINE_STATUS') {
      known = true;
      complete = data.complete;
      syncing = data.syncing;
      saved = data.saved;
      total = data.total;
      savedBytes = data.savedBytes;
      totalBytes = data.totalBytes;
      return;
    }

    if (data.type === 'OFFLINE_SYNC') {
      known = true;
      saved = data.saved;
      total = data.total;
      savedBytes = data.savedBytes;
      totalBytes = data.totalBytes;
      failed = data.failed;
      syncing = data.phase === 'start' || data.phase === 'progress';

      // The worker reports the cause; this is the reader's side of it — the
      // one case where the button ends up claiming less than it promised.
      if (data.phase === 'partial') {
        warnOffline('sync.partial', `offline save finished with ${data.failed} failures`, {
          lang,
          failed: data.failed,
          saved: data.saved,
          total: data.total,
        });
      }
    }
  };

  const watchUpdates = (registration: ServiceWorkerRegistration) => {
    if (registration.waiting) {
      waitingWorker = registration.waiting;
      updateReady = true;
    }
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        // A worker reaching `installed` while another one controls the page is
        // a new build waiting to take over — on a first visit there is no
        // controller and nothing to announce.
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          waitingWorker = installing;
          updateReady = true;
        }
      });
    });
  };

  onMount(() => {
    online = navigator.onLine;
    const setOnline = () => (online = navigator.onLine);
    window.addEventListener('online', setOnline);
    window.addEventListener('offline', setOnline);

    if (!('serviceWorker' in navigator)) {
      return () => {
        window.removeEventListener('online', setOnline);
        window.removeEventListener('offline', setOnline);
      };
    }

    navigator.serviceWorker.addEventListener('message', onMessage);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Never on the first `clients.claim()` — only when the reader asked for
      // the new version, so the page is not yanked out from under them.
      if (!reloadOnControllerChange) return;
      reloadOnControllerChange = false;
      location.reload();
    });

    void navigator.serviceWorker.ready
      .then((registration) => {
        worker = registration.active;
        if (!worker) {
          warnOffline('ready.noActiveWorker', 'service worker ready without an active worker');
        }
        watchUpdates(registration);
        send({ type: 'OFFLINE_STATUS' });
        void registration.update().catch((error) => captureOffline('update', error, { lang }));
      })
      .catch((error) => captureOffline('ready', error, { lang }));

    return () => {
      window.removeEventListener('online', setOnline);
      window.removeEventListener('offline', setOnline);
      navigator.serviceWorker.removeEventListener('message', onMessage);
    };
  });
</script>

{#if !online}
  <span class="offline-badge" title={labels.badgeTitle}>
    <WifiOffIcon aria-hidden="true" />
    <span class="offline-badge-text">{labels.badge}</span>
  </span>
{/if}

<span class="offline-button">
  {#if known}
    <button
      type="button"
      class="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding text-sm font-medium outline-none select-none transition-all hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 cursor-pointer [&_svg]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0"
      aria-label={buttonLabel}
      title={buttonLabel}
      onpointerdown={onPointerDown}
      onclick={onButtonClick}
    >
      {#if syncing}
        <XIcon />
      {:else if complete}
        <CloudCheckIcon class="saved-icon" />
      {:else}
        <CloudDownloadIcon />
      {/if}
    </button>
    {#if syncing}
      <svg class="ring" viewBox="0 0 36 36" aria-hidden="true">
        <circle class="ring-track" cx="18" cy="18" r="16" />
        <circle
          class="ring-value"
          cx="18"
          cy="18"
          r="16"
          style="stroke-dasharray: 100.5; stroke-dashoffset: {100.5 * (1 - progress)}"
        />
      </svg>
    {/if}
  {/if}
</span>

{#if known}
  <span class="visually-hidden" aria-live="polite">
    {#if syncing}
      {labels.saving} — {Math.round(progress * 100)}%
    {:else if failed > 0}
      {labels.failed}
    {:else if complete}
      {labels.saved}
    {/if}
  </span>
{/if}

{#if updateReady && !updateDismissed}
  <div class="update-banner" role="status">
    <span>{labels.updateAvailable}</span>
    <span class="update-actions">
      <button
        type="button"
        class="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-[min(var(--radius-md),10px)] border border-transparent bg-primary px-2.5 text-sm font-medium text-primary-foreground whitespace-nowrap outline-none select-none transition-all hover:bg-primary/80 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 cursor-pointer [&_svg]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0"
        onclick={applyUpdate}
      >
        <RefreshCwIcon />
        {labels.updateAction}
      </button>
      <button
        type="button"
        class="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-[min(var(--radius-md),10px)] border border-transparent px-2.5 text-sm font-medium whitespace-nowrap outline-none select-none transition-all hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 cursor-pointer"
        onclick={() => (updateDismissed = true)}
      >
        {labels.updateDismiss}
      </button>
    </span>
  </div>
{/if}

<style>
  .offline-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.15rem 0.45rem;
    border: 1px solid var(--rule);
    border-radius: 999px;
    color: var(--text-muted);
    font-family: var(--sans);
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .offline-badge :global(svg) {
    width: 12px;
    height: 12px;
  }

  @media (max-width: 30rem) {
    .offline-badge-text {
      display: none;
    }
  }

  /* The slot is always rendered at button size so the button appearing after
     hydration does not shift the rest of the header. */
  .offline-button {
    position: relative;
    display: inline-flex;
    width: 2.25rem;
    height: 2.25rem;
    flex: none;
  }

  .offline-button :global(.saved-icon) {
    color: var(--link);
  }

  .ring {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    transform: rotate(-90deg);
  }

  .ring-track,
  .ring-value {
    fill: none;
    stroke-width: 2;
  }

  .ring-track {
    stroke: var(--rule);
  }

  .ring-value {
    stroke: var(--link);
    stroke-linecap: round;
    transition: stroke-dashoffset 0.2s ease;
  }

  .update-banner {
    position: fixed;
    left: 1rem;
    bottom: 1.75rem;
    z-index: 950;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    max-width: min(28rem, calc(100vw - 2rem));
    padding: 0.7rem 0.9rem;
    border: 1px solid var(--rule);
    border-radius: 0.6rem;
    background: var(--bg);
    color: var(--fg);
    font-family: var(--sans);
    font-size: 0.85rem;
    box-shadow: 0 4px 18px rgb(0 0 0 / 0.14);
  }

  .update-actions {
    display: inline-flex;
    gap: 0.35rem;
    margin-left: auto;
  }

  @media (prefers-reduced-motion: reduce) {
    .ring-value {
      transition: none;
    }
  }
</style>
