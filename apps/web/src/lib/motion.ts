// Motion tokens (ADR 0029, M14): one set of durations and curves for the web, the same values as the Flutter client's
// Motion class (check:motion compares them). Chosen from the Pearl Aurora preview's timing benchmark, inside the master
// prompt's ranges: short for frequent actions, longer only where the eye follows something across the screen. Exits
// run about 70% of their entrance. Reduced motion keeps only a short fade (DESIGN.md §4).
// No "@/" imports: motion.check.ts runs this under plain ts-node.
export const DUR = {
  press: 100,
  icon: 150,
  hover: 130,
  tab: 200,
  route: 250,
  popover: 170,
  dialog: 230,
  dialogExit: 160,
  sheet: 280,
  drawer: 270,
  shared: 320,
  stagger: 35,
  staggerMax: 6, // items that stagger; the rest arrive with the sixth
  reduced: 120,
} as const;

// Ease-out for entrances and moves the user watches; the standard curve for hovers and colour changes.
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_STANDARD = [0.2, 0, 0, 1] as const;
// Critically damped (damping = 2√stiffness at mass 1): follows a drag's velocity and settles without wobble.
export const SPRING = { type: "spring" as const, stiffness: 420, damping: 41, mass: 1 };
// The light overshoot, only for rare moments (a goal reached, M19).
export const SPRING_CELEBRATE = { type: "spring" as const, stiffness: 380, damping: 26, mass: 1 };

const s = (ms: number) => ms / 1000;

export const pageEnter = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: s(DUR.route), ease: EASE_OUT },
};

export const formSlide = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { duration: s(DUR.tab), ease: EASE_OUT },
};

export const listContainer = {
  animate: { transition: { staggerChildren: s(DUR.stagger) } },
};

export const listItem = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: s(DUR.tab), ease: EASE_OUT },
};

export const cardHover = {
  whileHover: { scale: 1.01 },
  whileTap: { scale: 0.99 },
  transition: { duration: s(DUR.press) },
};

// Dialogs and popovers: in on ease-out, out faster; a popover grows from its trigger (M02), a dialog stays centred.
export const dialogPop = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1, transition: { duration: s(DUR.dialog), ease: EASE_OUT } },
  exit: { opacity: 0, scale: 0.98, transition: { duration: s(DUR.dialogExit), ease: EASE_STANDARD } },
};
export const popoverPop = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1, transition: { duration: s(DUR.popover), ease: EASE_OUT } },
  exit: { opacity: 0, scale: 0.98, transition: { duration: s(DUR.press), ease: EASE_STANDARD } },
};
