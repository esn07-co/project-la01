<script lang="ts">
  import BookedSymbolsPanel from "./BookedSymbolsPanel.svelte";
  import type { SymbolKey } from "../lib/symbols";
  import type { SymbolPlacement } from "../lib/firebase";

  export let symbolPlacements: Partial<Record<SymbolKey, SymbolPlacement[]>> = {};
  export let currency: string = "INR";
  export let history: SymbolKey[][] = [];
</script>

<BookedSymbolsPanel {symbolPlacements} {currency} {history} />
