<script lang="ts">
  import type { Snippet } from 'svelte';
  import { t, type Locale } from '../../i18n';
  import { overflow } from '../../lib/scroll-state';
  import ScrollHint from './ScrollHint.svelte';

  let { label, children, locale = 'zh' }: { label: string; children: Snippet; locale?: Locale } = $props();
</script>

<!-- In narrow containers the diagram keeps a readable size and scrolls; the shared swipe hint and edge fade show while it overflows -->
<div class="viewport scroll-fade" role="region" aria-label={label} data-diagram-window use:overflow={{ focusable: true }}>
  {@render children()}
</div>
<ScrollHint text={t(locale).article.figureHint} />

<style>
  @container (max-width: 36rem) {
    .viewport { overflow-x: auto; border-radius: var(--r-sm); }
    .viewport :global(svg) { min-inline-size: 32rem; }
  }
</style>
