# Design System Strategy: The Intelligent Agent

## 1. Overview & Creative North Star
**Creative North Star: "The Silent Partner"**

In the high-stakes world of real estate, information is noise. This design system is built to transform that noise into executive-level intelligence. We are moving away from the "SaaS-standard" look—characterized by heavy borders and flat grey boxes—and toward a **High-Tech Obsidian** aesthetic. 

The system utilizes "Organic Depth," where the UI feels like a seamless, custom-machined interface. We achieve this through intentional asymmetry (e.g., placing large display metrics off-center to create visual tension) and "The Depth of Data," using glassmorphism to make critical "Memory Cards" feel like they are floating above a stream of terminal information. The goal is a dashboard that feels less like a website and more like a bespoke flight deck for a high-performing agent.

---

## 2. Colors & Surface Philosophy
The palette is rooted in deep, cinematic slates, using the emerald primary sparingly but with high impact to signify "Action" and "Success."

### The "No-Line" Rule
**Explicit Instruction:** 1px solid borders for sectioning are prohibited. Boundaries must be defined solely through background color shifts or tonal transitions.
- Use `surface_container_low` (#161b2a) sections sitting on a `surface` (#0e1321) background to denote global navigation.
- Use `surface_container_highest` (#2f3444) to draw the eye to interactive elements without a single stroke of a pen.

### Surface Hierarchy & Nesting
Treat the UI as a series of physical layers.
*   **Base Layer:** `surface` (#0e1321) – The foundation.
*   **Secondary Content:** `surface_container` (#1a1f2e) – For main dashboard widgets.
*   **Active Overlays:** `surface_container_highest` (#2f3444) – For active states or hovered items.

### The "Glass & Gradient" Rule
To achieve the "Co-Pilot" feel, use **Glassmorphism** for "Memory Cards." 
- Apply `surface_variant` (#2f3444) at 60% opacity with a `backdrop-blur` of 20px. 
- **Signature Texture:** Use a subtle linear gradient on primary CTAs transitioning from `primary_container` (#10b981) to `primary` (#4edea3) at a 135-degree angle. This provides a "glow" that flat hex codes cannot replicate.

---

## 3. Typography: The Editorial Edge
The typography strategy pairs the technical precision of Space Grotesk with the human-centric clarity of Inter and the authoritative weight of Manrope.

*   **Display (Manrope):** Large, low-tracking headlines. Use `display-lg` for market totals or closing numbers. It should feel like a financial journal headline.
*   **Headlines/Titles (Inter):** Clean and functional. Use `title-lg` for property addresses to ensure maximum legibility against dark backgrounds.
*   **The Terminal Look (Space Grotesk):** All labels and transcripts must use `label-md` or `label-sm`. This mono-type inspired font creates a "High-Tech" feel for raw data streams and AI-generated transcripts.

---

## 4. Elevation & Depth
In this system, elevation is a matter of light, not lines.

*   **The Layering Principle:** Depth is achieved by stacking. Place a `surface_container_lowest` (#090e1c) card inside a `surface_container_low` (#161b2a) section to create a "sunken" or "well" effect for data inputs.
*   **Ambient Shadows:** Floating elements (like modals or detached Memory Cards) use an extra-diffused shadow: `box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4)`. Avoid grey shadows; the shadow must be a darker version of the base slate.
*   **The "Ghost Border" Fallback:** If a divider is mandatory for accessibility, use `outline_variant` (#3c4a42) at **15% opacity**. It should be felt, not seen.
*   **Terminal Transcripts:** These should be "carved" into the UI using `surface_container_lowest` to represent a stream of data beneath the surface of the primary interface.

---

## 5. Components

### Buttons
*   **Primary:** Gradient of `primary_container` to `primary`. No border. White text (`on_primary`).
*   **Secondary:** `surface_container_highest` background with `primary` text. This creates a high-tech "sub-action" feel.
*   **Tertiary/Ghost:** No background. `primary` text. Use for low-priority actions like "View More."

### Memory Cards (Glassmorphism)
*   **Style:** `surface_variant` (60% opacity) + `backdrop-blur: 16px`.
*   **Radius:** Use `xl` (0.75rem).
*   **Content:** Avoid dividers. Use `Spacing 8` (1.75rem) to separate the property image from the AI-summary text.

### Terminal Transcripts
*   **Background:** `surface_container_lowest`.
*   **Font:** `label-md` (Space Grotesk).
*   **Interactions:** Highlight AI-detected keywords (e.g., "Budget," "Closing Date") using a subtle glow: `text-shadow: 0 0 8px #4edea3; color: #4edea3;`.

### Input Fields
*   **State:** Default state should be `surface_container_low`. On focus, the background remains, but a `Ghost Border` (20% opacity `primary`) appears.
*   **Error:** Use `error` (#ffb4ab) only for the text label; do not turn the entire box red. Maintain the professional "Dark Agent" composure.

---

## 6. Do’s and Don’ts

### Do:
*   **Do** use asymmetrical margins. If a Memory Card is on the right, leave the left-hand white space (using `Spacing 24`) for a large `display-sm` metric.
*   **Do** use the `primary` color (#4edea3) for "Success" and "Action" only. If everything is green, nothing is important.
*   **Do** use high-contrast typography scaling. A `display-lg` headline next to a `label-sm` caption creates an "editorial" look.

### Don’t:
*   **Don’t** use 1px solid borders to separate list items. Use a 1px shift in background color or `Spacing 4` (0.9rem) of vertical gap.
*   **Don’t** use pure black (#000000). Always use the slate tokens to maintain the "charcoal" premium depth.
*   **Don’t** use standard "drop shadows" on cards. Stick to tonal layering (Surface-on-Surface) to maintain the high-tech, integrated feel.