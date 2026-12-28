/**
 * Looks of things to pick from. A block may sit on the page or on any depth of
 * cards, so every fill is translucent: it shades whatever lies below, where a
 * solid one can match it. What is picked has an outline besides, as a shade
 * alone is easy to miss.
 */
const HOVER = "hover:bg-foreground/5";

/** For a ToggleGroupItem. */
export const TOGGLE_SELECTION_CLASS = `${HOVER} aria-pressed:bg-primary/10 data-[state=on]:border-primary data-[state=on]:bg-primary/10`;

/** For a FieldLabel around a Field with a radio button. */
export const CHOICE_CARD_CLASS = `cursor-pointer transition-colors ${HOVER} has-data-checked:border-primary has-data-checked:bg-primary/10`;

/** For a button that is a whole card. */
export const pressableSelectionClass = (isSelected: boolean) =>
  isSelected ? "border-primary bg-primary/10 hover:bg-primary/15" : HOVER;
