# Shotbook design system

**Shotbook** says what the product does: book the shot. It is short, reads the same in
any market and works as a verb ("Shotbook a photographer"). The name lives in one
place, `packages/shared/src/brand.ts`, and CSS classes use the neutral `ui-` prefix,
so a rename never touches a page.

The idea behind every screen: **a booking you can hold**. Packages, dates and
decisions appear as physical objects (prints, tickets, slides) that have depth,
catch light and can be turned over. Depth is used where it explains something, never
as decoration.

## Colour: Ceylon gems

Sri Lanka is known for blue sapphire and for padparadscha, a rare pink-orange sapphire
found almost only here. The palette is built from the two.

| Token | Hex | Use |
| --- | --- | --- |
| `night` | `#0A0F3D` | Hero and console surfaces, the dark side of a card |
| `sapphire` | `#2B4BEA` | Actions, links, focus on light surfaces |
| `sapphire-soft` | `#E8ECFF` | Selected states, quiet fills |
| `padparadscha` | `#FF8A7A` | Light catching an edge, highlights, focus on dark surfaces |
| `lotus` | `#FFE6E1` | Warm fills, notices |
| `paper` | `#F5F7FC` | Page background |
| `ink` | `#0E1546` | Text |
| `ink-soft` | `#4B5384` | Secondary text |
| `line` | `#D5DAF0` | Borders and rules |
| `tea` | `#138A5A` | Done, confirmed |
| `alert` | `#C21F3A` | Errors, rejection |

Padparadscha is never text on paper: it does not reach 4.5:1. It is text only on
`night`.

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

Radii follow hierarchy: 28px for hero objects, 20px for panels, 12px for controls,
full for pills. They are not all the same.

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
| `Logo` | The aperture mark and the wordmark |
| `Button` | Primary, quiet, on-dark and danger. Presses down like a key |
| `Input`, `Textarea`, `controlClass` | Fields |
| `Panel` | A raised surface with a heading |
| `Tilt` | Gives its child pointer-following 3D tilt |
| `PrintStack` | Layered prints in 3D, for heroes and empty states |
| `StatusPill` | Booking, application and package states |
| `Steps` | A numbered sequence with done and current states |
| `.ui-day` | A calendar day drawn as a key: raised when free, pressed in when blocked, sapphire when booked |
| `.ui-switch` | An on and off switch drawn on a real checkbox |

In `apps/web`, `PackageTicket` shows a package the way a client reads it. The
package builder renders it in a `PrintStack` beside the form and updates it as
the vendor types.

## Planned for later screens

| Screen | Treatment |
| --- | --- |
| Category and district pages | Built in week 4: cards as lifted prints that tilt, a named package or a range, never a single lowest price |
| Vendor profile | Built in week 4: night header, packages as tickets, portfolio as a contact sheet. Tickets that turn over come later |
| Package comparison | Two tickets side by side in 3D, inclusions aligned row by row |
| Booking request | Steps from package to date to deposit, the chosen date lifting off the calendar |
| Booking detail | A receipt that stays the same as the package snapshot |
| Reviews | Quotes printed on the back of the booking ticket |
| Vendor calendar | Built in week 3 with `.ui-day` |
| Admin console | Same tokens on a night sidebar, denser spacing, no 3D beyond hover lift |
| Sinhala and Tamil | Same type families, line height raised for Sinhala |

## Checks for every new screen

1. Works at 320px wide with no sideways scrolling.
2. Every control has hover, press and focus states that differ.
3. Nothing depends on motion to be understood.
4. Text meets 4.5:1 against every colour behind it.
5. A price appears only with the package that defines it.
