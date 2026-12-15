# Visual Review Procedure

## Capture strategy

Use `playwright-cli screenshot` (with `--filename=` for evidence) for:
- Every important route's default state.
- Important workflow states (form, validation, loading, empty, success, error).
- Menus, dialogs, drawers, and expanded panels.
- Representative responsive layouts.

Capture screenshots after the page has reached a stable state. Record route, viewport, and state with each image.

## Visual review checklist

### Hierarchy
- Purpose and page title are clear.
- Primary action is prominent.
- Secondary actions do not compete with the primary task.
- Sections and content groups have clear relationships.

### Layout
- Alignment and spacing are consistent.
- Content width suits the task.
- Dense content remains scannable.
- Whitespace supports grouping.
- No overlap, clipping, accidental overflow, or awkward wrapping.

### Typography and colour
- Text is readable at the tested viewport.
- Heading and body hierarchy is consistent.
- Contrast is sufficient.
- Colour is not the only way status or meaning is conveyed.

### Components
- Buttons, fields, tables, cards, menus, and dialogs follow shared patterns.
- States are visually distinguishable.
- Labels and actions are not truncated.
- Focus indicators are visible.

### Responsive review
Test desktop 1440×900, laptop 1280×800, tablet 768×1024, and mobile 390×844 unless project requirements specify other breakpoints; set each with `playwright-cli resize <width> <height>`.

Check navigation, content reflow, touch usability, dialogs, tables, and overflow at each size.

## Vision limitations

A screenshot tool returning an image does not guarantee that the active model can inspect it. If image input is unavailable, use measurable DOM/layout information where possible and report visual review as not completed. Never fabricate visual observations.
