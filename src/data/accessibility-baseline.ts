/**
 * The accessibility violations the shop is known to have, per page, as axe-core rule ids.
 * Found with axe-core against WCAG 2.2 A and AA; the same on every load, whatever products show.
 *
 * The tests fail on a violation that is not listed here (the shop got worse), and on one listed
 * here that is gone (the shop got better: remove it, so the baseline stays honest).
 * Look a rule up at https://dequeuniversity.com/rules/axe/4.10/<rule id>.
 */
export const ACCESSIBILITY_BASELINE = {
    home: ['color-contrast', 'html-has-lang'],
    moisturizers: ['color-contrast', 'html-has-lang', 'image-alt', 'list'],
    sunscreens: ['color-contrast', 'html-has-lang', 'image-alt', 'list'],
    cart: ['color-contrast', 'html-has-lang'],
} as const satisfies Record<string, readonly string[]>;

export type AuditedPage = keyof typeof ACCESSIBILITY_BASELINE;

/** The WCAG levels checked: 2.0, 2.1 and 2.2, levels A and AA, as most laws ask for. */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
