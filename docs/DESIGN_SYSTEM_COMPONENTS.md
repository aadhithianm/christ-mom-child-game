# Design System Tokens & UI Primitives — Christmas Child

This reference documents the Phase 02 visual tokens and reusable UI primitives in `src/styles/` and `src/components/ui/`.

## 1. Typography & Fonts

Loaded in `index.html` with `display=swap` and system fallbacks:

| Role | Token | Font stack | Usage |
| --- | --- | --- | --- |
| Display / serif | `--font-serif` | `'Cormorant Garamond', Georgia, 'Times New Roman', serif` | Page titles, card headings, editorial statements |
| UI / body | `--font-sans` | `'DM Sans', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif` | Forms, navigation, tables, controls, prose |
| Monospace | `--font-mono` | `'DM Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` | Registration numbers, audit IDs, countdown digits |

## 2. Color & Surface Tokens (`src/styles/tokens.css`)

Core palette from `docs/DESIGN_SYSTEM.md`:

- `--color-forest`: `#12372a` — primary card and elevated panel surface
- `--color-deep-forest`: `#09251d` — primary page canvas and input field background
- `--color-gold`: `#d6ad60` — primary CTA, eyebrow accents, active focus rings
- `--color-ivory`: `#f8f2e7` — primary text ink and warm paper card tone
- `--color-cranberry`: `#8d2638` — destructive action surface and restrained accent
- `--color-muted-sage`: `#9da99f` — secondary/supporting ink (WCAG AA calibrated on forest surfaces)

Semantic surface and border tokens provide WCAG AA+ contrast on both dark forest surfaces and warm ivory cards (`.cc-card--ivory` automatically adapts nested inputs, badges, focus rings, and ghost buttons).

## 3. Spacing, Borders, Shadows, Z-Index & Motion

- **Spacing scale**: 4px rhythm (`--space-1` = `0.25rem` through `--space-16` = `4rem`).
- **Hairline 1px borders**: `--border-hairline`, `--border-hairline-strong`, `--border-hairline-ivory`, and semantic border tokens (`--border-hairline-success`, `--border-hairline-warning`, `--border-hairline-error`).
- **Radii**: `--radius-xs` (`4px`), `--radius-sm` (`6px`), `--radius-md` (`8px`), `--radius-lg` (`12px`), `--radius-pill` (`9999px`).
- **Z-index layers**: `--z-base` (`0`), `--z-raised` (`10`), `--z-header` (`30`), `--z-overlay` (`50`), `--z-modal` (`70`), `--z-toast` (`90`), `--z-skip-link` (`100`).
- **Reduced motion**: `@media (prefers-reduced-motion: reduce)` in `tokens.css`, `global.css`, and `ui.css` collapses motion durations to `0.01ms` and halts spinner animations.

## 4. UI Primitives (`src/components/ui/index.ts`)

### `Button` and `buttonClassName`
- **Props**: extends `ButtonHTMLAttributes<HTMLButtonElement>` with `variant?: 'primary' | 'secondary' | 'ghost' | 'danger'`, `size?: 'sm' | 'md' | 'lg'`, `loading?: boolean`, `fullWidth?: boolean`.
- **Defaults**: `type="button"`, `variant="primary"`, `size="md"`.
- **Accessibility**: `loading` sets `aria-busy="true"`, disables clicks, and renders an `aria-hidden="true"` SVG spinner.
- **`buttonClassName(opts?)`**: generates matching button classes for `<Link>` or anchor elements.

### `Input`
- **Props**: extends `InputHTMLAttributes<HTMLInputElement>` with `label: string`, `hint?: string`, `error?: string`, `monospace?: boolean`.
- **Accessibility**: associates `<label htmlFor>` via `useId()`, links `hint` and `error` via `aria-describedby`, sets `aria-invalid="true"` and `role="alert"` on error messages, and pairs error text with an inline SVG icon.

### `Card`
- **Props**: `children`, `title?`, `eyebrow?`, `subtitle?`, `tone?: 'forest' | 'ivory' | 'elevated'`, `padding?: 'sm' | 'md' | 'lg'`, `className?`, `as?: 'section' | 'article' | 'div'`, `ariaLabelledBy?`.
- **Accessibility**: automatically links `<h2>` title to `aria-labelledby` for `section` and `article` elements unless `ariaLabelledBy` is provided.

### `Alert`
- **Props**: `tone: 'info' | 'success' | 'warning' | 'error'`, `title?`, `children`, `action?`, `onDismiss?`, `className?`.
- **Accessibility**: uses `role="alert"` for `error` and `role="status"` for `info`/`success`/`warning`, includes a screen-reader tone prefix (`Information:`, `Success:`, `Warning:`, `Error:`), and renders an inline SVG tone icon (`aria-hidden="true"`).

### `StatusBadge`
- **Props**: `tone: 'neutral' | 'success' | 'warning' | 'error' | 'accent'`, `label: string`, `className?`.
- **Accessibility**: pairs every tone with a distinct inline SVG glyph (`aria-hidden="true"`) so status is never communicated by color alone.

### `StatePanel`
- **Props**: `state: 'loading' | 'empty' | 'error' | 'success' | 'disabled'`, `title: string`, `description: string`, `action?: ReactNode`, `className?`.
- **Accessibility**: applies `role="status"` + `aria-busy="true"` for `loading`, `role="alert"` for `error`, `role="status"` for `success`, `aria-disabled="true"` for `disabled`, and screen-reader state prefixes alongside inline SVG icons.
