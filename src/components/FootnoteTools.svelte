<script lang="ts">
  import { onMount, tick } from 'svelte';

  const GAP = 10;
  const EDGE = 8;
  const HIDE_DELAY = 200;

  let tipEl: HTMLDivElement | null = null;
  let tipHtml = $state('');
  let tipStyle = $state('');
  let tipMounted = $state(false);
  let tipVisible = $state(false);
  let activeRef: HTMLAnchorElement | null = null;
  let pinned = false;
  let showToken = 0;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const noteRef = (node: EventTarget | null): HTMLAnchorElement | null =>
    (node as Element | null)?.closest?.('a[data-footnote-ref]') ?? null;

  function hideTip() {
    clearTimeout(hideTimer);
    showToken += 1;
    activeRef?.setAttribute('aria-expanded', 'false');
    activeRef = null;
    pinned = false;
    tipVisible = false;
    tipMounted = false;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    if (!pinned) hideTimer = setTimeout(() => {
      if (document.activeElement === activeRef || tipEl?.contains(document.activeElement)) return;
      hideTip();
    }, HIDE_DELAY);
  }

  async function showTip(ref: HTMLAnchorElement) {
    clearTimeout(hideTimer);
    const id = decodeURIComponent((ref.getAttribute('href') ?? '').replace(/^#/, ''));
    const note = id ? document.getElementById(id) : null;
    if (!note) return;
    if (activeRef === ref && tipMounted) return;

    activeRef?.setAttribute('aria-expanded', 'false');
    activeRef = ref;
    ref.setAttribute('aria-expanded', 'true');
    const token = ++showToken;
    const clone = note.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[data-footnote-backref]').forEach((node) => node.remove());
    clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    tipHtml = clone.innerHTML;
    tipMounted = true;
    tipVisible = false;
    tipStyle = 'top: -9999px; left: -9999px;';
    await tick();
    if (!tipEl || token !== showToken) return;

    const rect = ref.getBoundingClientRect();
    const width = tipEl.offsetWidth;
    const height = tipEl.offsetHeight;
    let top = rect.top - height - GAP;
    if (top < EDGE) top = rect.bottom + GAP;
    top = Math.max(EDGE, Math.min(top, window.innerHeight - height - EDGE));
    const left = Math.max(EDGE, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - EDGE));
    tipStyle = `top: ${Math.round(top)}px; left: ${Math.round(left)}px;`;
    tipVisible = true;
  }

  onMount(() => {
    const article = document.querySelector('article');
    const section = article?.querySelector<HTMLElement>('section[data-footnotes]');
    if (!article || !section) return;

    const refs = article.querySelectorAll<HTMLAnchorElement>('a[data-footnote-ref]');
    refs.forEach((ref) => {
      ref.setAttribute('aria-expanded', 'false');
      ref.setAttribute('aria-controls', 'footnote-popup');
      ref.setAttribute('aria-haspopup', 'dialog');
    });
    section.hidden = true;

    const onClick = (event: MouseEvent) => {
      const ref = noteRef(event.target);
      if (ref && article.contains(ref)) {
        const id = decodeURIComponent((ref.getAttribute('href') ?? '').replace(/^#/, ''));
        if (!id || !document.getElementById(id)) return;
        event.preventDefault();
        if (activeRef === ref && pinned) {
          hideTip();
        } else {
          pinned = true;
          void showTip(ref).then(() => {
            if (event.detail === 0 && activeRef === ref) tipEl?.focus();
          });
        }
      } else if (!tipEl?.contains(event.target as Node)) {
        hideTip();
      }
    };
    const onOver = (event: MouseEvent) => {
      const ref = noteRef(event.target);
      if (ref && (!pinned || activeRef === ref)) void showTip(ref);
    };
    const onOut = (event: MouseEvent) => {
      const ref = noteRef(event.target);
      if (ref && !ref.contains(event.relatedTarget as Node | null)) scheduleHide();
    };
    const onFocusIn = (event: FocusEvent) => {
      const ref = noteRef(event.target);
      if (ref && (!pinned || activeRef === ref)) void showTip(ref);
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!tipEl?.contains(event.relatedTarget as Node | null)) scheduleHide();
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && activeRef) {
        const ref = activeRef;
        hideTip();
        ref.focus();
        hideTip();
      }
    };
    const onScroll = (event: Event) => {
      if (event.target !== document && event.target !== window) return;
      hideTip();
    };

    document.addEventListener('click', onClick);
    article.addEventListener('mouseover', onOver);
    article.addEventListener('mouseout', onOut);
    article.addEventListener('focusin', onFocusIn);
    article.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onEscape);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', hideTip);

    return () => {
      hideTip();
      section.hidden = false;
      refs.forEach((ref) => {
        ref.removeAttribute('aria-expanded');
        ref.removeAttribute('aria-controls');
        ref.removeAttribute('aria-haspopup');
      });
      document.removeEventListener('click', onClick);
      article.removeEventListener('mouseover', onOver);
      article.removeEventListener('mouseout', onOut);
      article.removeEventListener('focusin', onFocusIn);
      article.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('keydown', onEscape);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', hideTip);
    };
  });
</script>

{#if tipMounted}
  <div
    id="footnote-popup"
    class="footnote-tip"
    class:is-visible={tipVisible}
    role="dialog"
    tabindex="-1"
    aria-label={activeRef?.getAttribute('data-footnote-ref') || activeRef?.textContent || ''}
    style={tipStyle}
    bind:this={tipEl}
    onmouseenter={() => clearTimeout(hideTimer)}
    onmouseleave={scheduleHide}
    onfocusin={() => clearTimeout(hideTimer)}
    onfocusout={scheduleHide}
  >
    {@html tipHtml}
  </div>
{/if}

<style>
  .footnote-tip {
    position: fixed;
    z-index: 960;
    width: max-content;
    max-width: min(22rem, calc(100vw - 1rem));
    max-height: min(70vh, 22rem);
    overflow: auto;
    padding: 0.75rem 0.9rem;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: var(--bg);
    color: var(--fg);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.18);
    font-family: var(--sans);
    font-size: 0.85rem;
    line-height: 1.5;
    text-align: left;
    overflow-wrap: anywhere;
    opacity: 0;
    transition: opacity 0.12s ease;
  }

  .footnote-tip.is-visible { opacity: 1; }
  .footnote-tip :global(p) { margin: 0; }
  .footnote-tip :global(p + p) { margin-top: 0.6rem; }
  .footnote-tip :global(a) { color: var(--link); }

  @media (prefers-reduced-motion: reduce) {
    .footnote-tip { transition: none; }
  }
</style>
