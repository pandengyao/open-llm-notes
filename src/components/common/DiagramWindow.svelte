<script lang="ts">
  import type { Snippet } from 'svelte';

  let { label, children }: { label: string; children: Snippet } = $props();
</script>

<div class="viewport" role="region" aria-label={label} data-diagram-window>
  {@render children()}
</div>
<p class="hint" aria-hidden="true">可横向滚动查看完整图。</p>

<style>
  .hint { display: none; margin: var(--space-2) 0 0; color: var(--soft); font-size: 0.78rem; }
  @container (max-width: 36rem) {
    .viewport { overflow-x: auto; border-radius: var(--r-sm); }
    .viewport :global(svg) { min-inline-size: 32rem; }
    .viewport:global([tabindex="0"]) + .hint { display: block; }
  }
</style>
