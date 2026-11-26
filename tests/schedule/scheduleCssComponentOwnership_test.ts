/// <reference lib="deno.ns" />

import { readGlobalStyles, readScheduleStyles } from "../styles/styleOwnership/helpers.ts";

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
      "bulk-group-selection-actions",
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

async function collectScheduleComponentFiles(directory: string): Promise<string[]> {
  const files: string[] = [];
  for await (const entry of Deno.readDir(directory)) {
    const path = directory + "/" + entry.name;
    if (entry.isDirectory) {
      files.push(...await collectScheduleComponentFiles(path));
    } else if (entry.isFile && entry.name.endsWith(".tsx")) {
      files.push(path);
    }
  }
  return files.sort();
}

function staticClassNames(source: string): Set<string> {
  const classes = new Set<string>();
  const directPattern = /className\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  const expressionPattern = /className\s*=\s*\{([^}]*)\}/gs;
  const tick = String.fromCharCode(96);

  const addValues = (values: string[]) => {
    for (const value of values) {
      for (const token of value.split(/\s+/)) {
        if (/^[A-Za-z_][\w-]*$/.test(token)) classes.add(token);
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


Deno.test("ScheduleWorkspace owns its calendar grouping base, responsive and dark-theme styles", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace.tsx");
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleWorkspaceComponent.css");
  const transitional = await Deno.readTextFile("src/features/schedule/components/schedule-workspace/10-daily-overview-and-schedule-cards.css");
  if (!component.includes('import "./ScheduleWorkspaceComponent.css";')) {
    throw new Error("ScheduleWorkspace.tsx must import its component-owned calendar stylesheet.");
  }
  for (const selector of [".servant-calendar-switch{", "@media (max-width: 600px){.servant-calendar-switch{", ':root[data-theme="dark"] .calendar-switch{background:#202c42', ':root[data-theme="dark"] .calendar-switch button.selected{']) {
    if (!stylesheet.includes(selector)) throw new Error("ScheduleWorkspaceComponent.css must own " + selector);
  }
  if (transitional.includes(".servant-calendar-switch{") || transitional.includes(':root[data-theme="dark"] .calendar-switch{background:#202c42')) {
    throw new Error("Calendar grouping styles must no longer remain in the transitional Schedule module.");
  }
});


Deno.test("ScheduleManagementPanels owns bulk matrix status styles in light and dark themes", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementPanels.tsx");
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementMatrixStatus.css");
  const base = await Deno.readTextFile("src/features/schedule/components/schedule-workspace/08-schedule-workspace-and-matrix.css");
  const dark = await Deno.readTextFile("src/features/schedule/components/schedule-workspace/11-assignment-dark-theme.css");
  if (!component.includes('import "./ScheduleManagementMatrixStatus.css";')) throw new Error("ScheduleManagementPanels.tsx must import its matrix status stylesheet.");
  for (const selector of [".bulk-matrix-status{", ".bulk-matrix-status.is-published{", ".bulk-matrix-status.is-draft{", ':root[data-theme="dark"] .bulk-matrix-status.is-published{', ':root[data-theme="dark"] .bulk-matrix-status.is-draft{', ".bulk-matrix-pending{", ':root[data-theme="dark"] .bulk-matrix-pending{']) {
    if (!stylesheet.includes(selector)) throw new Error("ScheduleManagementMatrixStatus.css must own " + selector);
  }
  if (base.includes(".bulk-matrix-status{") || dark.includes(".bulk-matrix-status.is-published{") || dark.includes(".bulk-matrix-pending{")) throw new Error("Matrix status rules must be removed from transitional modules.");
  const daily = await Deno.readTextFile("src/features/schedule/components/schedule-workspace/10-daily-overview-and-schedule-cards.css");
  if (daily.includes(".bulk-matrix-pending{")) throw new Error("Pending matrix status base rules must be removed from transitional module 10.");
});


Deno.test("ScheduleManagementPanels owns the matrix toolbar and heading responsive/theme styles", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementPanels.tsx");
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementMatrix.css");
  const base = await Deno.readTextFile("src/features/schedule/components/schedule-workspace/06-bulk-assignment-center.css");
  const layout = await Deno.readTextFile("src/features/schedule/components/schedule-workspace/08-schedule-workspace-and-matrix.css");
  const dark = await Deno.readTextFile("src/features/schedule/components/schedule-workspace/11-assignment-dark-theme.css");
  if (!component.includes('import "./ScheduleManagementMatrix.css";')) throw new Error("ScheduleManagementPanels.tsx must import its matrix stylesheet.");
  for (const selector of [".bulk-matrix-toolbar{", "@media(max-width:700px){.bulk-matrix-toolbar{align-items:flex-start;flex-direction:column}}", ".bulk-matrix-heading-copy{", "@media(max-width:760px){.bulk-matrix-toolbar{gap:10px}", ':root[data-theme="dark"] .bulk-matrix-heading-copy small{']) {
    if (!stylesheet.includes(selector)) throw new Error("ScheduleManagementMatrix.css must own " + selector);
  }
  if (base.includes(".bulk-matrix-toolbar{") || layout.includes(".bulk-matrix-heading-copy{") || dark.includes(".bulk-matrix-heading-copy small{")) throw new Error("Matrix header rules must be removed from transitional modules.");
});

Deno.test("Schedule CSS selector-to-JSX inventory covers nested feature components", async () => {
  const css = (await readScheduleStyles()).replace(/\/\*[\s\S]*?\*\//g, " ");
  const globalCss = (await readGlobalStyles()).replace(/\/\*[\s\S]*?\*\//g, " ");
  const cssSelectors = new Set(
    [...css.matchAll(/\.([A-Za-z_][\w-]*)/g)].map(match => match[1]),
  );
  const globalSelectors = new Set(
    [...globalCss.matchAll(/\.([A-Za-z_][\w-]*)/g)].map(match => match[1]),
  );
  const componentFiles = await collectScheduleComponentFiles("src/features/schedule/components");
  const ownersBySelector = new Map<string, string[]>();

  for (const componentPath of componentFiles) {
    const source = await Deno.readTextFile(componentPath);
    const componentClasses = staticClassNames(source);
    const dynamicPrefixes = dynamicClassNamePrefixes(source);
    for (const className of cssSelectors) {
      if (
        !componentClasses.has(className) &&
        ![...dynamicPrefixes].some(prefix => className.startsWith(prefix))
      ) continue;
      const current = ownersBySelector.get(className) ?? [];
      current.push(componentPath);
      ownersBySelector.set(className, current);
    }
  }

  const mapped = [...ownersBySelector.keys()];
  const sharedEntries = [...ownersBySelector.entries()]
    .filter(([, paths]) => paths.length > 1);
  const globalUtilityIntersections = sharedEntries
    .filter(([className]) => globalSelectors.has(className))
    .map(([className, paths]) => className + " => " + paths.map(path => path.split("/").pop()).join(", "));
  const multiComponentSelectors = sharedEntries
    .filter(([className]) => !globalSelectors.has(className))
    .map(([className, paths]) => className + " => " + paths.map(path => path.split("/").pop()).join(", "));
  const unmappedScheduleSelectors = [...cssSelectors]
    .filter(className => /^(?:schedule|bulk|daily|my-|swap|assignment|church|generate|template|workload|role|calendar|filter|collapsible)/.test(className))
    .filter(className => !ownersBySelector.has(className))
    .sort();

  console.info(
    "[schedule-css-inventory] " + componentFiles.length + " Schedule TSX components; " +
      cssSelectors.size + " CSS class selectors; " + mapped.length +
      " mapped; " + multiComponentSelectors.length +
      " multi-component selectors; " + globalUtilityIntersections.length +
      " global-utility intersections; " + unmappedScheduleSelectors.length +
      " Schedule-family selectors need manual review.",
  );
  console.info("[schedule-css-inventory] multi-component selectors: " + multiComponentSelectors.sort().join("; "));
  console.info("[schedule-css-inventory] global utility intersections: " + globalUtilityIntersections.sort().join("; "));
  console.info("[schedule-css-inventory] unmapped Schedule-family selectors: " + unmappedScheduleSelectors.join(", "));

  if (mapped.length === 0 || componentFiles.length < 1) {
    throw new Error("Schedule CSS selector inventory did not scan and map any Schedule component JSX.");
  }
});
