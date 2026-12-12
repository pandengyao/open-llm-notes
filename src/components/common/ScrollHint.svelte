<script lang="ts">
  // Swipe hint placed right after a box that scrolls sideways (one using the overflow action from lib/scroll-state).
  // Global CSS shows it only while that box overflows. Visual only: the box itself is a labelled, focusable region.
  import { HINT_ICON } from '../../lib/scroll-state';

  let { text }: { text: string } = $props();
</script>

<p class="scroll-hint" aria-hidden="true">{@html HINT_ICON}<span>{text}</span></p>
