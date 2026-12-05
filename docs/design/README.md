# Shotbook design system

**Shotbook** says what the product does: book the shot. It is short, reads the same in
any market and works as a verb ("Shotbook a photographer"). The name lives in one
place, `packages/shared/src/brand.ts`, and CSS classes use the neutral `ui-` prefix,
so a rename never touches a page.

The idea behind every screen: **a booking you can hold**. Packages, dates and
decisions appear as physical objects (prints, tickets, contact sheets) that have
depth and can be picked up. Depth is used where it explains something, never as
decoration.

The look comes from a photo lab: grey-white paper by day, a warm darkroom by night,
strips of negative, a yellow film box and the red safelight. There are no colour
gradients. Surfaces are flat colour, with grain and sprocket holes where a surface is
meant to feel like film.

## Colour: the darkroom

Every colour that changes with the scheme is a `light-dark()` pair in
`packages/ui/src/theme.css`. Utilities such as `bg-surface` and `text-ink` follow the
scheme on their own.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `canvas` | `#ECEDE8` | `#1A1714` | Page background |
| `surface` | `#FBFBF8` | `#24201C` | Panels, cards, fields |
| `sunk` | `#E1E2DB` | `#2E2924` | Chips, hover fills, empty image frames |
| `ink` | `#1A1612` | `#EEE9E0` | Text |
| `ink-soft` | `#59524A` | `#B0A698` | Secondary text |
| `line` | `#CDCDC3` | `#413A32` | Borders and rules |
| `accent` | `#F2B705` | same | Film-box yellow: primary actions, selection, booked days |
| `accent-ink` | `#1A1612` | same | Text on yellow |
| `accent-soft` | `#F8EBBD` | `#3B300F` | Selected states, notices |
| `accent-text` | `#7A5600` | `#F5C531` | Yellow as text and focus rings |
| `signal` | `#B8261A` | `#FF7A66` | Safelight red: the dot in the mark, blocked days |
| `tea` | `#13784F` | `#5BC491` | Done, confirmed |
| `alert` | `#A8241D` | `#FF8A80` | Errors, rejection |

Yellow is a fill, never text on the page: use `accent-text` when yellow has to be
read. Safelight red marks things that are taken. Errors use `alert`, so the two reds
never mean the same thing.

## Light and dark

- The site follows the system scheme. `<meta name="color-scheme">` starts as
  `light dark`, and `:root` maps the meta tag to the `color-scheme` property.
- `ThemeSwitch` in `packages/ui` has two states: the system scheme and its opposite.
  Choosing the scheme the system already uses forgets the choice instead of pinning
  it. The choice is kept in a `color-scheme` cookie, so the web server renders the
  right meta tag and the admin sets it in an inline script before the first paint.
- The switch draws both icons and CSS hides the wrong one, so it is right before any
  script runs.
- `on-stage` is the dark block for heroes, the footer and the admin sidebar. It is
  dark in both schemes and sets its own `color-scheme: dark`, so everything inside
  it, panels and buttons included, takes the dark pair without extra classes.
- Tailwind compiles `light-dark()` into variables that resolve where they are
  declared. That is why each pair is declared on `:root` and again on `.on-stage`,
  and why hand-written CSS reads the pair (`var(--ink)`) rather than the theme
  variable (`var(--color-ink)`).

## Type

| Role | Family | Why |
| --- | --- | --- |
| Display | Gemunu Libre, bold, tight | Made in Sri Lanka, condensed, carries Sinhala |
| Text | Noto Sans, Noto Sans Sinhala for Sinhala | Clear on phones, every script we need |

Sentence case everywhere. No all-caps labels.

## Depth

| Level | Where | How |
| --- | --- | --- |
| Flat | Body text, lists | No shadow |
| Raised | Panels, forms | `shadow-panel`: two soft layers |
| Lifted | Cards a person can pick | `shadow-lift`, rises on hover |
| Floating 3D | Hero prints, package tickets, the calendar day being chosen | `perspective`, `preserve-3d`, tilts with the pointer |

Radii are small, like a trimmed print: 14px for hero objects, 10px for panels, 6px
for controls, full for pills and the theme switch. They follow hierarchy and are not
all the same.

`film-edge` adds grain and a row of sprocket holes to the top and bottom of a stage.
It is for heroes and photograph frames, not for every dark surface.

## Motion

- One orchestrated moment per page at most: on the home page the prints develop
  and fan out. Everything else answers a person's action.
- Sections reveal as they scroll into view with CSS scroll-driven animations. Where
  that is not supported they simply appear.
- 3D tilt follows the pointer on devices that hover, and never on touch.
- Every movement sits inside `prefers-reduced-motion: no-preference`. Without it the
  page is complete and still.
- Easing: `--ease-out-soft` for arrivals, a gentle `linear()` spring for presses.

## Components

In `packages/ui`, used by both applications.

| Component | What it is |
| --- | --- |
| `Logo`, `ViewfinderMark` | Four viewfinder corners around a safelight dot, and the wordmark. The corners close in when the logo is hovered |
| `Button` | Primary (yellow), quiet and danger. Presses down like a key |
| `ThemeSwitch` | Moves between the system scheme and its opposite |
| `Input`, `Textarea`, `controlClass` | Fields |
| `Panel` | A raised surface with a heading |
| `Tilt` | Gives its child pointer-following 3D tilt |
| `PrintStack` | Layered prints in 3D, for heroes and empty states |
| `StatusPill` | Booking, application and package states |
| `Steps` | A numbered sequence with done and current states |
| `.ui-day` | A calendar day drawn as a key: raised when free, pressed in and red when blocked, yellow when booked |
| `.ui-switch` | An on and off switch drawn on a real checkbox |

In `apps/web`, `PackageTicket` shows a package the way a client reads it. The
package builder renders it in a `PrintStack` beside the form and updates it as
the vendor types.

## Planned for later screens

| Screen | Treatment |
| --- | --- |
| Category and district pages | Built in week 4: cards as lifted prints that tilt, a named package or a range, never a single lowest price |
| Vendor profile | Built in week 4: a stage header, packages as tickets, portfolio as a contact sheet. Tickets that turn over come later |
| Package comparison | Two tickets side by side in 3D, inclusions aligned row by row |
| Booking request | Steps from package to date to deposit, the chosen date lifting off the calendar |
| Booking detail | A receipt that stays the same as the package snapshot |
| Reviews | Quotes printed on the back of the booking ticket |
| Vendor calendar | Built in week 3 with `.ui-day` |
| Admin console | Same tokens on a stage sidebar, denser spacing, no 3D beyond hover lift |
| Sinhala and Tamil | Same type families, line height raised for Sinhala |

## Checks for every new screen

1. Works at 320px wide with no sideways scrolling.
2. Every control has hover, press and focus states that differ.
3. Nothing depends on motion to be understood.
4. Text meets 4.5:1 against every colour behind it, in both schemes.
5. Checked in light and in dark, and on a stage.
6. A price appears only with the package that defines it.
