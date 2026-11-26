/// <reference lib="deno.ns" />

import { readScheduleStyles } from "../styles/styleOwnership/helpers.ts";

type ComponentOwner = {
  path: string;
  classes: string[];
};

const owners: Record<string, ComponentOwner> = {
  workspace: {
    path: "src/features/schedule/components/ScheduleWorkspace.tsx",
    classes: [
      "schedule-workspace-tabs",
      "schedule-page-heading",
      "calendar-switch",
      "filter-panel-collapsible",
      "calendar-period-accordion",
      "assignment-tools-section",
    ],
  },
  management: {
    path: "src/features/schedule/components/ScheduleManagementPanels.tsx",
    classes: [
      "assignment-overview-card",
      "bulk-assignment-center",
      "bulk-matrix",
      "generate-panel",
      "template-picker",
      "church-bulk-actions",
      "bulk-servant-select-wrap",
    ],
  },
  display: {
    path: "src/features/schedule/components/ScheduleDisplayComponents.tsx",
    classes: [
      "daily-card",
      "daily-service-cards",
      "monthly-church-overview",
      "my-upcoming-panel",
      "my-next-card",
      "schedule-card",
      "daily-church-tabs",
    ],
  },
  dialogs: {
    path: "src/features/schedule/components/ScheduleDialogs.tsx",
    classes: [
      "swap-modal",
      "swap-flow-fields",
      "swap-source-options",
      "swap-exchange-preview",
      "modal-backdrop",
      "special-service-toggle",
    ],
  },
};

function staticClassNames(source: string): Set<string> {
  const classes = new Set<string>();
  const directPattern = /className\\s*=\\s*(?:"([^"]*)"|'([^']*)')/g;
  const expressionPattern = /className\\s*=\\s*\\{([^}]*)\\}/gs;
  const tick = String.fromCharCode(96);

  const addValues = (values: string[]) => {
    for (const value of values) {
      for (const token of value.split(/\\s+/)) {
        if (/^[A-Za-z_][\\w-]*$/.test(token)) classes.add(token);
      }
    }
  };

  for (const match of source.matchAll(directPattern)) {
    addValues([match[1] ?? match[2] ?? ""]);
  }

  for (const match of source.matchAll(expressionPattern)) {
    const expression = match[1];
    const values = [...expression.matchAll(/["']([^"']+)["']/g)].map(item => item[1]);
    const templateStart = expression.indexOf(tick);
    if (templateStart >= 0) values.push(expression.slice(templateStart + 1).split("${")[0]);
    addValues(values);
  }

  return classes;
}


function dynamicClassNamePrefixes(source: string): Set<string> {
  const prefixes = new Set<string>();
  const pattern = /className\s*=\s*\{([^}]*)\}/gs;
  const tick = String.fromCharCode(96);
  for (const match of source.matchAll(pattern)) {
    const templateStart = match[1].indexOf(tick);
    if (templateStart < 0) continue;
    const prefixPart = match[1].slice(templateStart + 1).split("${")[0];
    for (const token of prefixPart.split(/\s+/)) {
      if (/^[A-Za-z_][\w-]*-$/.test(token)) prefixes.add(token);
    }
  }
  return prefixes;
}

Deno.test("Schedule CSS ownership anchors remain in their owning React components", async () => {
  const violations: string[] = [];

  for (const [ownerName, owner] of Object.entries(owners)) {
    const source = await Deno.readTextFile(owner.path);
    const classes = staticClassNames(source);

    for (const className of owner.classes) {
      if (!classes.has(className)) {
        violations.push(ownerName + " component no longer declares ." + className + " in a static className.");
      }
    }
  }

  if (violations.length > 0) {
    throw new Error(
      "Schedule CSS ownership anchors drifted from their React components:\n" +
        violations.join("\n"),
    );
  }
});

Deno.test("shared Schedule assignment feedback remains declared by both owning components", async () => {
  const ownersToCheck = ["management", "dialogs"];
  for (const ownerName of ownersToCheck) {
    const owner = owners[ownerName];
    const classes = staticClassNames(await Deno.readTextFile(owner.path));
    if (!classes.has("assignment-field-feedback")) {
      throw new Error(ownerName + " component must retain the shared .assignment-field-feedback class.");
    }
  }
});

Deno.test("Schedule CSS selector-to-JSX inventory reports component ownership", async () => {
  const css = (await readScheduleStyles()).replace(/\/\*[\s\S]*?\*\//g, " ");
  const cssSelectors = new Set(
    [...css.matchAll(/\.([A-Za-z_][\w-]*)/g)].map(match => match[1]),
  );
  const componentNames = Object.keys(owners);
  const ownersBySelector = new Map<string, string[]>();

  for (const ownerName of componentNames) {
    const source = await Deno.readTextFile(owners[ownerName].path);
    const componentClasses = staticClassNames(source);
    const dynamicPrefixes = dynamicClassNamePrefixes(source);
    for (const className of cssSelectors) {
      if (
        !componentClasses.has(className) &&
        ![...dynamicPrefixes].some(prefix => className.startsWith(prefix))
      ) continue;
      const current = ownersBySelector.get(className) ?? [];
      current.push(ownerName);
      ownersBySelector.set(className, current);
    }
  }

  const mapped = [...ownersBySelector.keys()];
  const shared = [...ownersBySelector.entries()]
    .filter(([, ownerNames]) => ownerNames.length > 1)
    .map(([className, ownerNames]) => className + " => " + ownerNames.join(", "));
  const unmappedScheduleSelectors = [...cssSelectors]
    .filter(className => /^(?:schedule|bulk|daily|my-|swap|assignment|church|generate|template|workload|role|calendar|filter|collapsible)/.test(className))
    .filter(className => !ownersBySelector.has(className))
    .sort();

  console.info(
    "[schedule-css-inventory] " + cssSelectors.size + " CSS class selectors; " +
      mapped.length + " mapped to component JSX; " +
      shared.length + " shared class selectors; " +
      unmappedScheduleSelectors.length + " schedule-family selectors need manual review.",
  );
  console.info("[schedule-css-inventory] shared selectors: " + shared.sort().join("; "));
  console.info("[schedule-css-inventory] unmapped schedule-family selectors: " + unmappedScheduleSelectors.join(", "));

  if (mapped.length === 0) {
    throw new Error("Schedule CSS selector inventory did not map any CSS classes to React component JSX.");
  }
});
