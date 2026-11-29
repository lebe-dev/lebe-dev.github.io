<script lang="ts">
  /**
   * Footnote helpers for the reading layout: a themed preview of a note on
   * hover or keyboard focus, and a way back to the text from anywhere in the
   * notes. Both read the notes produced by GFM, so nothing is duplicated in the
   * Markdown.
   */
  import { onMount, tick } from 'svelte';
  import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';

  let { returnLabel }: { returnLabel: string } = $props();

  /** Leaving the reference for a moment must not hide the preview. */
  const HIDE_DELAY = 120;
  /** Distance between the reference and the preview. */
  const GAP = 10;
  /** The preview never touches the window edge. */
  const EDGE = 8;
  /** Ignore the scroll events caused by jumping to a note. */
  const JUMP_GUARD = 700;

  let tipEl: HTMLDivElement | null = null;
  let tipHtml = $state('');
  let tipStyle = $state('');
  let tipMounted = $state(false);
  let tipVisible = $state(false);
  let showToken = 0;

  let section: HTMLElement | null = null;
  let sectionTop = 0;
  let viewportHeight = 0;
  let notesInView = $state(false);
  let hasSpot = $state(false);
  /** Scroll offset of the last place read before the notes — -1 until known. */
  let lastY = -1;

  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let jumpUntil = 0;
  let scrollFrame = 0;

  const noteRef = (node: EventTarget | null): HTMLAnchorElement | null =>
    (node as Element | null)?.closest?.('a[data-footnote-ref]') ?? null;

  function setLastY(y: number) {
    lastY = y;
    if (!hasSpot) hasSpot = true;
  }

  function syncSectionTop() {
    viewportHeight = window.innerHeight;
    sectionTop = section ? section.getBoundingClientRect().top + window.scrollY : 0;
  }

  function hideTip() {
    if (hideTimer !== undefined) {
      clearTimeout(hideTimer);
      hideTimer = undefined;
    }
    if (!tipMounted && !tipVisible) return;
    showToken += 1;
    tipVisible = false;
    tipMounted = false;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideTip, HIDE_DELAY);
  }

  async function showTip(ref: HTMLAnchorElement) {
    const id = decodeURIComponent((ref.getAttribute('href') ?? '').replace(/^#/, ''));
    const note = id ? document.getElementById(id) : null;
    if (!note) return;

    clearTimeout(hideTimer);
    const token = (showToken += 1);

    // The back link belongs to the notes section, not to the preview.
    const clone = note.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[data-footnote-backref]').forEach((node) => node.remove());

    tipHtml = clone.innerHTML;
    tipMounted = true;
    tipVisible = false;
    // Measure off screen, then place it against the reference.
    tipStyle = 'top: -9999px; left: -9999px;';
    await tick();
    if (!tipEl || token !== showToken) return;

    const rect = ref.getBoundingClientRect();
    const width = tipEl.offsetWidth;
    const height = tipEl.offsetHeight;

    let top = rect.top - height - GAP;
    if (top < EDGE) top = rect.bottom + GAP;
    if (top + height > window.innerHeight - EDGE) {
      top = Math.max(EDGE, window.innerHeight - height - EDGE);
    }

    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.min(Math.max(EDGE, left), window.innerWidth - width - EDGE);

    tipStyle = `top: ${Math.round(top)}px; left: ${Math.round(left)}px;`;
    tipVisible = true;
  }

  function rememberSpot() {
    if (!section || performance.now() < jumpUntil) return;
    // Only positions above the notes count: once the notes are on screen the
    // reader is no longer "in the text".
    const scrollY = window.scrollY;
    if (sectionTop - scrollY > viewportHeight * 0.55) {
      setLastY(scrollY);
    }
  }

  function backToText() {
    if (lastY < 0) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: lastY, behavior: reduced ? 'auto' : 'smooth' });
  }

  onMount(() => {
    const article = document.querySelector('article');
    section = article?.querySelector('section[data-footnotes]') ?? null;
    if (!article || !section) return;

    syncSectionTop();
    rememberSpot();

    const onClick = (event: MouseEvent) => {
      if (!noteRef(event.target)) return;
      // The jump to the note is about to move the page: keep where the reader
      // actually was, then let the anchor do its work.
      setLastY(window.scrollY);
      jumpUntil = performance.now() + JUMP_GUARD;
      hideTip();
    };

    const onOver = (event: MouseEvent) => {
      const ref = noteRef(event.target);
      if (ref) void showTip(ref);
    };

    const onOut = (event: MouseEvent) => {
      const ref = noteRef(event.target);
      if (!ref) return;
      const to = event.relatedTarget as Node | null;
      if (to && ref.contains(to)) return;
      scheduleHide();
    };

    const onFocusIn = (event: FocusEvent) => {
      const ref = noteRef(event.target);
      if (ref) void showTip(ref);
    };

    const onFocusOut = () => scheduleHide();
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hideTip();
    };
    const onScrollFrame = () => {
      scrollFrame = 0;
      hideTip();
      rememberSpot();
    };
    const onScroll = () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(onScrollFrame);
    };
    const onResize = () => {
      syncSectionTop();
      hideTip();
      rememberSpot();
    };

    article.addEventListener('click', onClick);
    article.addEventListener('mouseover', onOver);
    article.addEventListener('mouseout', onOut);
    article.addEventListener('focusin', onFocusIn);
    article.addEventListener('focusout', onFocusOut);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('keydown', onEscape);

    const observer = new IntersectionObserver(([entry]) => {
      notesInView = entry.isIntersecting;
    });
    observer.observe(section);

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(syncSectionTop);
      resizeObserver.observe(article);
    }

    return () => {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      clearTimeout(hideTimer);
      observer.disconnect();
      resizeObserver?.disconnect();
      article.removeEventListener('click', onClick);
      article.removeEventListener('mouseover', onOver);
      article.removeEventListener('mouseout', onOut);
      article.removeEventListener('focusin', onFocusIn);
      article.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', onEscape);
    };
  });
</script>

{#if tipMounted}
  <div
    class="footnote-tip"
    class:is-visible={tipVisible}
    role="tooltip"
    style={tipStyle}
    bind:this={tipEl}
  >
    {@html tipHtml}
  </div>
{/if}

{#if notesInView && hasSpot}
  <button type="button" class="footnote-return" title={returnLabel} onclick={backToText}>
    <ArrowUpIcon />
    <span>{returnLabel}</span>
  </button>
{/if}

<style>
  .footnote-tip {
    position: fixed;
    z-index: 960;
    max-width: min(22rem, calc(100vw - 1rem));
    max-height: min(70vh, 22rem);
    overflow: hidden;
    padding: 0.6rem 0.8rem;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: var(--bg);
    color: var(--fg);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.18);
    font-family: var(--sans);
    font-size: 0.82rem;
    line-height: 1.5;
    text-align: left;
    overflow-wrap: anywhere;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.12s ease;
  }

  .footnote-tip.is-visible {
    opacity: 1;
  }

  .footnote-tip :global(p) {
    margin: 0;
  }

  .footnote-tip :global(a) {
    color: var(--link);
  }

  /* Kept beside the theme switch: the header is long gone by the time a reader
     is down in the notes. */
  .footnote-return {
    position: fixed;
    top: 1rem;
    left: 1.75rem;
    z-index: 900;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.4rem 0.7rem;
    border: 1px solid var(--rule);
    border-radius: 999px;
    background: var(--bg);
    color: var(--text-muted);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
    font-family: var(--sans);
    font-size: 0.75rem;
    line-height: 1;
    cursor: pointer;
    opacity: 0.85;
    transition: opacity 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }

  .footnote-return:hover {
    opacity: 1;
    color: var(--fg);
    border-color: var(--fg);
  }

  .footnote-return:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }

  .footnote-return :global(svg) {
    width: 0.85rem;
    height: 0.85rem;
  }

  @media (prefers-reduced-motion: reduce) {
    .footnote-tip,
    .footnote-return {
      transition: none;
    }
  }

  @media (max-width: 600px) {
    .footnote-return {
      top: 0.5rem;
      left: 0.5rem;
    }
  }
</style>
