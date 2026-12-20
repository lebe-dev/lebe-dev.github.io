<script lang="ts">
  import { hitsBySegment, splitSegment, type TermHit } from '$lib/podcastTerms';
  import { splitEmphasis, type Block } from '$lib/bookBlocks';

  interface GlossaryEntry {
    term: string;
    definition: string;
  }

  interface Props {
    blocks: Block[];
    /** Where the terms sit, precomputed by `just glossary`. */
    termHits: TermHit[];
    glossary: GlossaryEntry[];
    glossaryLabel: string;
  }

  const { blocks, termHits, glossary, glossaryLabel }: Props = $props();

  const hits = hitsBySegment(termHits);
</script>

<!-- Keep this inline so highlighted terms and emphasis preserve the original text spacing. -->
{#snippet blockText(text: string, index: number)}{#each splitSegment(text, hits.get(index) ?? []) as part}{#if part.term !== undefined && glossary[part.term]}<button type="button" class="term" data-chapter-term aria-describedby={`chapter-definition-${part.term}`}>{part.text}</button>{:else}{#each splitEmphasis(part.text) as run}{#if run.em}<em>{run.text}</em>{:else}{run.text}{/if}{/each}{/if}{/each}{/snippet}

<div class="chapter-body">
  {#each blocks as block, i}
    {#if block.kind === 'h2'}
      <h2 class="chapter-h2">{@render blockText(block.text, i)}</h2>
    {:else if block.kind === 'quote'}
      <blockquote><p>{@render blockText(block.text, i)}</p></blockquote>
    {:else}
      <p>{@render blockText(block.text, i)}</p>
    {/if}
  {/each}
</div>

{#if glossary.length > 0}
  <div class="chapter-tooltip" data-chapter-tooltip hidden aria-hidden="true" tabindex="-1">
    <strong></strong><span></span>
  </div>
  <section class="glossary" aria-labelledby="glossary-heading">
    <h2 id="glossary-heading">{glossaryLabel}</h2>
    <dl>
      {#each glossary as entry, i (entry.term)}
        <div class="glossary-entry">
          <dt>{entry.term}</dt>
          <dd id={`chapter-definition-${i}`}>{entry.definition}</dd>
        </div>
      {/each}
    </dl>
  </section>
{/if}

<style>
  .chapter-body :global(p) {
    margin: 0 0 1.15rem;
  }

  .chapter-body :global(p:last-child) {
    margin-bottom: 0;
  }

  .chapter-h2 {
    margin: 2rem 0 0.9rem;
    font-size: 1.05rem;
    font-weight: 600;
  }

  .chapter-body :global(blockquote) {
    margin: 1.5rem 0;
    padding-left: 1rem;
    border-left: 2px solid var(--rule);
    color: var(--text-muted);
  }

  /* Quiet enough to read straight through, findable when looked for — the same
     mark a transcript uses. */
  .term {
    appearance: none;
    display: inline;
    padding: 0;
    border: 0;
    border-bottom: 1px dotted var(--text-muted);
    background: none;
    color: inherit;
    font: inherit;
    text-align: inherit;
    cursor: help;
    transition: border-color 0.15s ease, background-color 0.15s ease;
  }

  .term:hover,
  .term[data-active] {
    border-bottom-color: var(--link);
    background-color: color-mix(in srgb, var(--link) 8%, transparent);
  }

  .term:focus-visible {
    outline: 2px solid var(--link);
    outline-offset: 2px;
    border-radius: 2px;
  }

  .chapter-tooltip {
    position: fixed;
    z-index: 50;
    box-sizing: border-box;
    width: max-content;
    max-width: min(24rem, calc(100vw - 1.5rem));
    overflow: auto;
    overscroll-behavior: contain;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--primary);
    border-radius: 0.375rem;
    background: var(--popover);
    color: var(--popover-foreground);
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.15);
    font: 0.8rem/1.375 var(--sans);
  }

  .chapter-tooltip strong {
    display: block;
  }

  .glossary {
    margin-top: 3rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--rule);
  }

  .glossary h2 {
    margin: 0 0 1.25rem;
    font-family: var(--sans);
    font-size: 0.85rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .glossary dl {
    margin: 0;
  }

  .glossary-entry {
    margin-bottom: 0.9rem;
  }

  .glossary-entry:last-child {
    margin-bottom: 0;
  }

  .glossary dt {
    display: inline;
    font-weight: 600;
  }

  /* Term and definition read as one sentence, so keep them on the same line. */
  .glossary dd {
    display: inline;
    margin: 0;
  }

  .glossary dt::after {
    content: ' — ';
    font-weight: 400;
    color: var(--text-muted);
  }

  @media (prefers-reduced-motion: reduce) {
    .term {
      transition: none;
    }
  }

  @media (prefers-contrast: more) {
    .term {
      border-bottom-color: var(--fg);
    }

    .glossary h2,
    .glossary dt::after {
      color: var(--fg);
    }
  }
</style>
