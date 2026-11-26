/// <reference lib="deno.ns" />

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
      "daily-service-card",
      "monthly-church-overview",
      "my-upcoming-panel",
      "my-next-card",
      "schedule-card",
      "coverage-pill",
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
  const patterns = [
    /className\\s*=\\s*"([^"]*)"/g,
    /className\\s*=\\s*'([^']*)'/g,
    /className\\s*=\\s*\\{\\s*"([^"]*)"\\s*\\}/g,
    /className\\s*=\\s*\\{\\s*'([^']*)'\\s*\\}/g,
    /className\\s*=\\s*\\{\\s*`([^`]*)`\\s*\\}/g,
  ];

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const literal = match[1].replace(/\\$\\{[^}]*\\}/g, " ");
      for (const token of literal.split(/\\s+/)) {
        if (/^[A-Za-z_][\\w-]*$/.test(token)) classes.add(token);
      }
    }
  }
  return classes;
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
      "Schedule CSS ownership anchors drifted from their React components:\\n" +
        violations.join("\\n"),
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
