---
sidebar_position: 6
---

# Accessibility

The component targets WCAG 2.2 AA at the component level:

- A map with nothing interactive in it is an image (`role="img"`) named by `title` (or "World map"). A map with clickable countries, zoom or pins with tooltips is a group (`role="group"`) with the same name, so its controls are not hidden inside an image.
- Each country path carries a `<title>` with its name and value. Clickable countries are buttons (or links) in the tab order; when zoomed in, countries out of view leave it.
- Tooltips open on keyboard focus as on hover, and `Escape` closes them.
- Pins with a `tooltip` have a 24 px target, a tab stop and the tooltip as their name; `shape` lets pins differ by more than colour.
- `dataList` lists every country with data in HTML, for users who cannot hover the map. Colour (fill opacity, by default) is otherwise the only cue to a country's value: pass `dataList`, or a `styleFunction` or `color` with enough contrast, when values matter.
- Regions (`detailLevel="regions"`), region labels and water labels are visual context only and hidden from assistive technology.
- The zoom buttons are named and the zoom level is announced. In `atlasLight`, labels meet 4.5:1 and borders 3:1 against the land; `atlas` keeps its 2.x borders, and the default theme's fill opacities do not reach 3:1.
- Decorative layers are `aria-hidden`.

## Responsibilities of the consuming application

Because `<WorldMap>` is a self-contained SVG widget and not a full page, the host application should provide page-level landmarks:

| Requirement | WCAG criterion | What to do |
| --- | --- | --- |
| Skip link | 2.4.1 Bypass Blocks | Add a visually-hidden `<a href="#main-content">Skip to main content</a>` as the first focusable element in your page shell |
| `<main>` landmark | 1.3.1 Info and Relationships | Wrap the primary page content in `<main id="main-content">` |
| `<nav>` landmark | 1.3.1 Info and Relationships | Wrap your site navigation in `<nav aria-label="Main">` |
