# Accessibility Review Reference

Combine automated checks with keyboard and assistive-technology-oriented inspection. Automated tools do not prove full accessibility.

## Check

- Semantic landmarks and HTML elements.
- Logical heading hierarchy.
- Accessible names for controls.
- Labels and instructions for form fields.
- Useful alternative text for meaningful images.
- Keyboard access to all interactive functionality.
- Visible and logical focus order.
- Focus management and restoration in dialogs/drawers.
- Appropriate error identification and announcements.
- Sufficient text and control contrast.
- Status not conveyed by colour alone.
- Appropriate target size and spacing.
- Reduced-motion considerations where animation is used.

## Tooling

If the project already includes axe-core or an accessibility test integration, use it. Otherwise, recommend or add it only when justified and consistent with the project's tooling.

Report automated violations separately from issues found through manual interaction. Do not claim WCAG conformance based solely on an automated scan.

Prefer native semantic HTML. Add ARIA only when native semantics are insufficient, and ensure its state stays synchronised with the UI.
