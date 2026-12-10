# Visual design

COBRO is a fintech tool that runs on Cardano, not an exchange. The interface
should feel like a calm payment product: lots of canvas, one blue action per
screen, numbers that line up.

## Tokens (`frontend/src/app/globals.css`, `@theme`)

| Token | Value | Use |
| --- | --- | --- |
| `navy` | #07152D | Brand dark: logo tile, checkout header, headings |
| `brand` | #2A6DF5 | The primary action and focus ring. One per screen. |
| `cyan` | #5CC8FF | Only in the node motif (logo nodes, route pulse) |
| `canvas` | #F4F7FC | Page background |
| `surface` | #FFFFFF | Cards |
| `ink` | #101828 | Body text |
| `muted` | #667085 | Secondary text |
| `line` | #E4EAF2 | Borders and dividers |
| `success` / `warning` / `danger` | #0B7A53 / #9A5B00 / #B42318 | Status, each with a light tint |

Radius: 12 px controls (`rounded-control`), 16 px cards (`rounded-card`).
Shadows: `shadow-raised` (cards), `shadow-floating` (menus). Font: Geist, via
`next/font`. Icons: Lucide, one stroke weight.

## Motif
Nodes and links: the logo is three nodes converging on one (many ways to pay,
one link). The landing diagram draws the real routes; only live routes are
solid and animated. A faint dot field sits behind the hero. No Cardano logo or
artwork is used, and the footer states COBRO is independent.

## Components (`frontend/src/components`)
`ui/button` (primary, secondary, quiet; also as a link), `ui/card`, `ui/field`
(label, hint, error wired with aria), `ui/status-badge`, `ui/amount` (`Ada`,
tabular numbers), `logo`, `route-diagram`, `site-header`, `wallet/*`.

## Rules
- Demo or example values are labelled (the diagram's "120 ADA" has an
  accessible caption saying it is an example). The dashboard only shows real
  data from the API.
- Every async view has loading (skeleton), empty and error states.
- Motion: 150 ms feedback, `--ease-out`; the route pulse is the only ambient
  animation and stops under `prefers-reduced-motion`.
