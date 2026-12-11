# {Product} Design System

## Overview

<!-- One design-system document per product with an interface. It is the one place tokens, components and the rules for overriding them are defined; screen and flow units reference it and never redefine a token. Applies to any surface a person sees and operates: a web page, a desktop or mobile screen, a terminal interface. -->

What the product looks and feels like in a few sentences, and the surfaces this design system covers, each with what it is for: to persuade, to operate, to read or to be experienced.

## 1. Motivation

Why the product needs a design system of its own, and what goes wrong without one.

## 2. Design Context

<!-- Gathered first and cited. Absent all of them, say so here and state where the choices below come from. -->

- **Existing design system or tokens:** {where they live, or "none"}
- **Brand material:** {logo, voice, colours already fixed, or "none"}
- **Current interface:** {what exists today, or "none — new interface"}
- **Where the choices come from:** {references or decisions, one line each}
- **Directions considered:** {where no source settled the look: the two or three that differed in structure, the one chosen and why}

## 3. Tokens

| Token | Value | Use |
| --- | --- | --- |
| Colour — {name} | {value} | {where it is used, and the contrast it must meet} |
| Type — {name} | {family, size, weight, line height} | {where it is used} |
| Spacing — {name} | {value} | {where it is used} |
| Radius — {name} | {value} | {where it is used} |
| Elevation — {name} | {value} | {where it is used} |
| Motion — {name} | {duration, easing} | {where it is used; what `reduced motion` replaces it with} |

## 4. Components

### 4.1 {Component}

- **Variants:** {primary, secondary, …}
- **States:** {normal, hover, focus, active, disabled, loading, error — those that apply}
- **Behaviour:** {what the person can do in each state}
- **Accessible name and keyboard operation:** {how it is named, how it is reached and operated}

### 4.2 Words

- **Actions:** {a button names what it does; the verbs the product uses, one per act}
- **Errors:** {what happened and how to go on, in one sentence each}
- **Empty views:** {nothing yet, nothing found, all done — what each says and offers}

## 5. Overrides

<!-- The rules for departing from the system, in this one place. A screen unit that needs something not here amends this document. -->

- {When a token or component may be overridden, by whom, and where the override is recorded.}

## 6. Accessibility Baseline

- **Contrast:** {the level every colour pair meets}
- **Keyboard and focus order:** {the rule for every interactive element}
- **Accessible names:** {the rule}
- **Reduced motion:** {the rule}
- **Sizes or windows:** {the narrowest and widest the interface must work at}
- **Ways of input:** {keyboard, pointer, touch; the smallest target; nothing reachable by hovering alone}
- **Extremes of content:** {the longest name, text a third longer, none and thousands of items, right to left where supported}

## 7. Patterns Not Used

<!-- The patterns this product does not use, each named concretely: a background tone, a heading treatment, a label style, a button shape; a general wish such as "not generic" names none and is not an entry. Grown from the defaults each draft fell back on: a pattern in a draft that no source in section 2 chose is either recorded there with its source or added here by name. -->

- {Pattern — what it looks like, and what the product uses instead.}

## 8. Implementation Notes

<!-- Optional. Where the tokens live in the product's code, and how a change to one reaches the screens. -->
