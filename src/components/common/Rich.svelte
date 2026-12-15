<script lang="ts">
  // Renders a figure sentence from the locale resources (src/i18n/widget-text.ts), so word order, spacing and the
  // position of each variable belong to the locale. Kept on one line: whitespace between the tags would become text.
  import type { Rich } from '../../i18n/widget-text';
  let { parts }: { parts: Rich } = $props();
</script>

{#each parts as p}{#if typeof p === 'string'}{p}{:else if 'i' in p}<i>{p.i}</i>{:else if 'sub' in p}<sub>{p.sub}</sub>{:else if 'sup' in p}<sup>{p.sup}</sup>{:else if 'b' in p}<b class={p.cls}>{p.b}</b>{:else if 'sqrt' in p}<span class="sqrt"><span class="sqrt-sign">√</span><span class="sqrt-arg">{p.sqrt}</span></span>{:else}<span class={p.cls}>{p.text}</span>{/if}{/each}
