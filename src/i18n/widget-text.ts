// Locale resources for the interactive figures in src/components/widgets/.
//
// Each widget's words live in src/i18n/widgets/<Widget>.ts, keyed by locale; the component keeps layout, colors, data and
// everything language-neutral (numbers, formulas, symbols, code, token IDs). The page passes `locale` to the widget,
// which reads its text with the accessor this module builds; no figure detects the language itself.
//
// Only the Chinese text exists for most widgets. English figure text is written and reviewed together with the English
// article that uses the widget (AGENTS.md: no stubs, no machine translation), so a missing locale is an error at build
// time instead of a silent fallback to Chinese on an English page.
import type { Locale } from './index';

/** One run of inline text. Plain strings are text; the objects are the few inline elements figure sentences use. */
export type Inline =
  | string
  | { i: string } // italic, for variables (k, v, S)
  | { sub: string }
  | { sup: string }
  | { b: string; cls?: string } // bold, optionally with a class such as num
  | { sqrt: string } // √x drawn with the site's radical (.sqrt in global.css)
  | { cls: string; text: string }; // a styled span; the widget styles it with :global(.cls)

/** A sentence with inline formatting, rendered by src/components/common/Rich.svelte. */
export type Rich = Inline[];

export function widgetText<T>(widget: string, text: { zh: T } & Partial<Record<Locale, T>>) {
  return (locale: Locale = 'zh'): T => {
    const s = text[locale];
    if (!s) throw new Error(`${widget}: no ${locale} figure text yet. Add it to src/i18n/widgets/${widget}.ts together with the ${locale} article that uses this widget.`);
    return s;
  };
}
