# Design: PracharSetu

The locked system for the client app. Every route shares the same tokens and interaction language while keeping its existing content and behavior.

## System
- Genre: atmospheric, inherited from Refract; the interface stays restrained and product-led.
- Shape: app screens in the existing role-aware shell; `/pricing` is a plan index.
- Theme: Refract, dealt 1/3 and adapted to PracharSetu's orange brand.
- Axes: light paper / geometric sans / warm orange; posture: restrained.

## Tokens
`src/tokens.css` is the source of truth. It holds paper, ink, rules, brand, status colors, and the existing Plus Jakarta Sans, Inter, and JetBrains Mono faces.

- Paper: warm off-white with two quieter steps.
- Ink: deep brown-black, muted body ink, and visible rules.
- Brand: PracharSetu orange; deep orange for small text and primary controls.
- Surfaces: flat paper, square corners, no decorative shadow.
- Spacing and font roles: named custom properties in `src/tokens.css`.

## Controls
- Primary: deep orange fill, light text, square corners, 40px minimum height.
- Secondary: paper fill, visible rule, same height and corner.
- Inputs: paper fill, visible rule, 42px minimum height, instant focus ring.

## Motion
Small state changes only. No reveal on load. Reduced motion ends all transitions immediately.

## Screens
- The desktop rail names the current user's destinations; mobile navigation uses the same destinations.
- The public feed leads with the real post image and its existing interaction controls.
- Business and admin screens keep their data, tables, forms, and actions, presented on ruled surfaces.
- The plan index sets the existing offers as rows and keeps the creator feed preview below.
