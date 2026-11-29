<script lang="ts">
  /**
   * The theme switch that keeps up with the reader: a small pill pinned to the
   * top-right corner that appears once the header (and its own toggle) has
   * scrolled away, so changing the theme mid-article costs no scroll back up.
   */
  import { onMount } from 'svelte';
  import SunIcon from '@lucide/svelte/icons/sun';
  import MoonIcon from '@lucide/svelte/icons/moon';

  let { labelLight, labelDark }: { labelLight: string; labelDark: string } = $props();

  /** Below this the header is still on screen and its toggle is enough. */
  const SHOW_AFTER = 320;

  let isDark = $state(false);
  let visible = $state(false);

  function toggle() {
    isDark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    } catch {}
  }

  onMount(() => {
    const root = document.documentElement;
    isDark = root.classList.contains('dark');

    // The header's own toggle can change the theme while this pill is hidden.
    const observer = new MutationObserver(() => {
      isDark = root.classList.contains('dark');
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });

    let frame = 0;
    const update = () => {
      frame = 0;
      visible = window.scrollY > SHOW_AFTER;
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  });
</script>

<div class="theme-dock" class:is-visible={visible}>
  <button
    type="button"
    class="theme-dock__button"
    title={isDark ? labelLight : labelDark}
    aria-label={isDark ? labelLight : labelDark}
    onclick={toggle}
  >
    {#if isDark}
      <SunIcon />
    {:else}
      <MoonIcon />
    {/if}
  </button>
</div>

<style>
  .theme-dock {
    position: fixed;
    top: 1rem;
    right: 1.75rem;
    z-index: 900;
    opacity: 0;
    visibility: hidden;
    transform: translateY(-0.35rem);
    transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s;
  }

  .theme-dock.is-visible {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
  }

  .theme-dock__button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    padding: 0;
    border: 1px solid var(--rule);
    border-radius: 50%;
    background: var(--bg);
    color: var(--text-muted);
    cursor: pointer;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
    transition: color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
  }

  .theme-dock__button:hover {
    color: var(--fg);
    border-color: var(--fg);
  }

  .theme-dock__button:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }

  .theme-dock__button :global(svg) {
    width: 1.05rem;
    height: 1.05rem;
  }

  @media (prefers-reduced-motion: reduce) {
    .theme-dock,
    .theme-dock__button {
      transition: none;
    }
  }

  @media (max-width: 600px) {
    .theme-dock {
      top: 0.5rem;
      right: 0.5rem;
    }
  }
</style>
