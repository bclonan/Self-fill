# Style Packs

SelfFill core elements are styleless by default. They render semantic controls and named `part` attributes, but they do not impose colors, spacing, borders, typography, or layout unless an application attaches a style pack.

## Why Style Packs

- The protocol stays reusable across design systems.
- Product teams can attach brand styling without forking elements.
- Demo styling stays separate from framework behavior.
- Native HTML controls can be styled by normal page CSS while SelfFill shadow DOM receives pack CSS.

## Public API

```ts
import {
  applySelfFillStylePack,
  listSelfFillStylePacks,
  registerSelfFillStylePack
} from "@selffill/elements";

registerSelfFillStylePack({
  name: "app",
  label: "Application",
  fieldCss: `
    :host { display: block; }
    [part~="field"] { display: grid; gap: 8px; }
    [part~="control"] { display: grid; gap: 8px; }
    [part~="input"] { width: 100%; box-sizing: border-box; }
  `,
  formCss: `
    :host { display: block; }
    [part~="content"] { display: grid; gap: 12px; }
    [part~="actions"] { display: flex; flex-wrap: wrap; gap: 8px; }
  `,
  documentCss: `
    html[data-sf-style-pack="app"] [data-sf-context] {
      max-width: 100%;
    }
  `
});

applySelfFillStylePack("app");

console.log(listSelfFillStylePacks());
```

Use `applySelfFillStylePack("unstyled")` to remove attached SelfFill styles.

## Shadow Parts

Field elements expose:

- `field`
- `label`
- `description`
- `control`
- `input`
- `textarea`
- `checkbox`
- `button`
- `fill-button`
- `error`

Form elements expose:

- `header`
- `title`
- `meta`
- `content`
- `actions`
- `button`
- `fill-button`
- `submit-button`

## Responsive Packs

Style packs should include their own responsive rules:

```css
@media (max-width: 560px) {
  [part~="control"] {
    grid-template-columns: 1fr;
  }

  [part~="button"] {
    width: 100%;
  }
}
```

The demo verifies responsive behavior in Playwright on desktop Chromium and a Pixel 5 mobile profile. The suite also checks that the document does not overflow horizontally at a 360px viewport.

## Demo Packs

The demo registers three packs in `apps/demo/src/style-packs.ts`:

- `workbench`: balanced production-console styling.
- `compact`: dense operational layout.
- `contrast`: high-contrast controls.

These packs are demo assets, not framework defaults.
