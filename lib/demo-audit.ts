/**
 * What the audit finds on the example report's pull (`DEMO_REPORT`), for the
 * picture on /tbc-audit. Raiders go by class: the page is no place to name them.
 *
 * `lib/demo-audit.test.ts` runs the audit on the recorded pull and fails if the
 * enchants here stop matching it. The flask and food counts were read off the
 * live audit on 19 December 2026, because the recording has no buff table.
 * Change `DEMO_REPORT` and all of this has to be read again.
 */
export const DEMO_AUDIT = {
  /** Enchants each raider is missing, worst first. */
  raid: [
    { className: "Warrior", missing: 6 },
    { className: "Warlock", missing: 6 },
    { className: "Rogue", missing: 6 },
    { className: "Shaman", missing: 5 },
    { className: "Shaman", missing: 4 },
    { className: "Priest", missing: 4 },
    { className: "Hunter", missing: 3 },
    { className: "Warlock", missing: 3 },
    { className: "Priest", missing: 2 },
    { className: "Rogue", missing: 2 },
    { className: "Druid", missing: 2 },
    { className: "Hunter", missing: 2 },
    { className: "Shaman", missing: 1 },
    { className: "Priest", missing: 1 },
    { className: "Shaman", missing: 1 },
    { className: "Shaman", missing: 1 },
    { className: "Mage", missing: 1 },
    { className: "Druid", missing: 1 },
    { className: "Mage", missing: 1 },
    { className: "Warrior", missing: 0 },
    { className: "Paladin", missing: 0 },
    { className: "Warrior", missing: 0 },
    { className: "Mage", missing: 0 },
    { className: "Druid", missing: 0 },
    { className: "Paladin", missing: 0 },
  ],
  /** Raiders with neither a flask nor both elixirs. */
  noFlask: 10,
  noFood: 3,
} as const;
