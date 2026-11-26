/// <reference lib="deno.ns" />

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export async function readRepoFile(path: string): Promise<string> {
  return (await Deno.readTextFile(new URL("../../../" + path, import.meta.url))).replace(/\r\n/g, "\n");
}

export async function readGlobalStyles(): Promise<string> {
  const [entry, shared, dark] = await Promise.all([
    readRepoFile("src/style.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);
  return [entry, shared, dark].join("\n");
}

export function assertBalancedCss(source: string, path: string): void {
  const opens = (source.match(/{/g) ?? []).length;
  const closes = (source.match(/}/g) ?? []).length;
  assert(opens === closes, path + " has unbalanced CSS blocks: " + opens + " opening vs " + closes + " closing braces.");
}

 
export async function readScheduleStyles(): Promise<string> {
  const manifest = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const imports = [...manifest.matchAll(/@import\s+["']([^"']+)["']\s*;/g)]
    .map(match => match[1]);
  if (imports.length === 0) {
    throw new Error("ScheduleWorkspace.css must remain an explicit import manifest.");
  }
  const modules = await Promise.all(imports.map(specifier =>
    readRepoFile("src/features/schedule/components/" + specifier.replace(/^\.\//, ""))
  ));
  const managementPanels = await readRepoFile("src/features/schedule/components/ScheduleManagementPanels.css");
  const dialogs = await readRepoFile("src/features/schedule/components/ScheduleDialogs.css");
  const workspaceComponent = await readRepoFile("src/features/schedule/components/ScheduleWorkspaceComponent.css");
  const workspaceSplit = "/* ScheduleWorkspace component theme variants follow. */\n";
  const workspaceParts = workspaceComponent.split(workspaceSplit);
  if (workspaceParts.length !== 2) {
    throw new Error("ScheduleWorkspaceComponent.css must retain its explicit base/theme split marker.");
  }
  const managementGroupActions = await readRepoFile("src/features/schedule/components/ScheduleManagementGroupActions.css");
  const managementMatrixStatus = await readRepoFile("src/features/schedule/components/ScheduleManagementMatrixStatus.css");
  const managementMatrix = await readRepoFile("src/features/schedule/components/ScheduleManagementMatrix.css");
  const matrixMobileToolbarSplit = "/* ScheduleManagementMatrix mobile toolbar rule follows. */\n";
  const matrixHeadingSplit = "/* ScheduleManagementMatrix heading base rules follow. */\n";
  const matrixResponsiveSplit = "/* ScheduleManagementMatrix responsive rules follow. */\n";
  const matrixDarkSplit = "/* ScheduleManagementMatrix dark heading rules follow. */\n";
  const matrixPartsA = managementMatrix.split(matrixMobileToolbarSplit);
  if (matrixPartsA.length !== 2) throw new Error("ScheduleManagementMatrix.css must retain its toolbar/mobile split marker.");
  const matrixPartsB = matrixPartsA[1].split(matrixHeadingSplit);
  if (matrixPartsB.length !== 2) throw new Error("ScheduleManagementMatrix.css must retain its heading split marker.");
  const matrixMobileRulePrefix = "@media(max-width:700px){";
  const matrixMobileRuleSuffix = "}\n";
  if (!matrixPartsB[0].startsWith(matrixMobileRulePrefix) || !matrixPartsB[0].endsWith(matrixMobileRuleSuffix)) {
    throw new Error("ScheduleManagementMatrix mobile toolbar rule must retain its original media wrapper.");
  }
  const matrixToolbarMobileRule = matrixPartsB[0].slice(matrixMobileRulePrefix.length, -matrixMobileRuleSuffix.length);
  const matrixPartsC = matrixPartsB[1].split(matrixResponsiveSplit);
  if (matrixPartsC.length !== 2) throw new Error("ScheduleManagementMatrix.css must retain its responsive split marker.");
  const matrixPartsD = matrixPartsC[1].split(matrixDarkSplit);
  if (matrixPartsD.length !== 2) throw new Error("ScheduleManagementMatrix.css must retain its dark-theme split marker.");
  const matrixStatusSplit = "/* ScheduleManagementPanels dark status variants follow. */\n";
  const matrixPendingBaseSplit = "/* ScheduleManagementPanels pending base rules follow. */\n";
  const matrixPendingDarkSplit = "/* ScheduleManagementPanels pending dark variants follow. */\n";
  const matrixStatusParts = managementMatrixStatus.split(matrixStatusSplit);
  if (matrixStatusParts.length !== 2) throw new Error("ScheduleManagementMatrixStatus.css must retain its base/theme split marker.");
  const matrixPendingParts = matrixStatusParts[1].split(matrixPendingBaseSplit);
  if (matrixPendingParts.length !== 2) throw new Error("ScheduleManagementMatrixStatus.css must retain its pending base split marker.");
  const matrixPendingThemeParts = matrixPendingParts[1].split(matrixPendingDarkSplit);
  if (matrixPendingThemeParts.length !== 2) throw new Error("ScheduleManagementMatrixStatus.css must retain its pending dark split marker.");
  const managementInsertion = imports.findIndex(specifier => specifier.includes("10-daily-overview-and-schedule-cards.css"));
  if (managementInsertion < 0) {
    throw new Error("ScheduleWorkspace.css must retain the daily overview module used as the management CSS reconstruction anchor.");
  }
  const managementGroupAnchor = "/* The mobile daily overview date stays on one clear line beside its coverage pill. */";
  if (!modules[managementInsertion].includes(managementGroupAnchor)) {
    throw new Error("Schedule management group-actions extraction anchor moved; refusing to reconstruct an altered CSS cascade.");
  }
  modules[managementInsertion] = modules[managementInsertion].replace(
    managementGroupAnchor,
    managementGroupActions + managementGroupAnchor,
  );
  const managementCascadeAnchor = '\n\n\n/* Daily schedule base and church grouping styles moved from the shared module. */';
  if (!modules[managementInsertion].includes(managementCascadeAnchor)) {
    throw new Error("Schedule management pagination extraction anchor moved; refusing to reconstruct an altered CSS cascade.");
  }
  modules[managementInsertion] = modules[managementInsertion].replace(
    managementCascadeAnchor,
    "\n" + managementPanels + managementCascadeAnchor.slice(1),
  );
  const workspaceBaseAnchor = "/* Stronger assignment matrix column headings in both light and dark themes. */";
  const workspaceThemeAnchor = "/* Daily schedule base and church grouping styles moved from the shared module. */";
  if (!modules[managementInsertion].includes(workspaceBaseAnchor) || !modules[managementInsertion].includes(workspaceThemeAnchor)) {
    throw new Error("ScheduleWorkspace calendar style reconstruction anchors moved; refusing to alter the legacy cascade.");
  }
  modules[managementInsertion] = modules[managementInsertion].replace(workspaceBaseAnchor, workspaceParts[0] + workspaceBaseAnchor);
  modules[managementInsertion] = modules[managementInsertion].replace(workspaceThemeAnchor, workspaceParts[1] + workspaceThemeAnchor);
  const matrixBaseAnchor = ".bulk-matrix{min-width:1010px}";
  const matrixThemeAnchor = ":root[data-theme=\"dark\"] .bulk-assignment-summary";
  const pendingBaseAnchor = "/* Daily overview: bright teal church bands distinguish each location from the navy card. */";
  const pendingDarkAnchor = "/* Registration CG day group: keep the legend on its own row and let options wrap naturally. */";
  const matrixBaseModule = imports.findIndex(specifier => specifier.includes("08-schedule-workspace-and-matrix.css"));
  const matrixThemeModule = imports.findIndex(specifier => specifier.includes("11-assignment-dark-theme.css"));
  const pendingBaseModule = imports.findIndex(specifier => specifier.includes("10-daily-overview-and-schedule-cards.css"));
  if (matrixBaseModule < 0 || matrixThemeModule < 0 || pendingBaseModule < 0 || !modules[matrixBaseModule].includes(matrixBaseAnchor) || !modules[matrixThemeModule].includes(matrixThemeAnchor) || !modules[pendingBaseModule].includes(pendingBaseAnchor) || !modules[matrixThemeModule].includes(pendingDarkAnchor)) {
    throw new Error("Schedule matrix status reconstruction anchors moved; refusing to alter the legacy cascade.");
  }
  modules[matrixBaseModule] = modules[matrixBaseModule].replace(matrixBaseAnchor, matrixStatusParts[0] + matrixBaseAnchor);
  modules[matrixThemeModule] = modules[matrixThemeModule].replace(matrixThemeAnchor, matrixPendingParts[0] + matrixThemeAnchor);
  modules[pendingBaseModule] = modules[pendingBaseModule].replace(pendingBaseAnchor, matrixPendingThemeParts[0] + pendingBaseAnchor);
  modules[matrixThemeModule] = modules[matrixThemeModule].replace(pendingDarkAnchor, matrixPendingThemeParts[1] + pendingDarkAnchor);
  const matrixToolbarAnchor = ".bulk-matrix-wrap{";
  const matrixHeadingAnchor = ".bulk-row-actions{position:sticky;right:0}";
  const matrixResponsiveAnchor = "/* Immediate servant feedback beside each assignment selector. */";
  const matrixDarkHeadingAnchor = ":root[data-theme=\"dark\"] .assignment-overview-card";
  const matrixToolbarModule = imports.findIndex(specifier => specifier.includes("06-bulk-assignment-center.css"));
  const matrixHeadingModule = imports.findIndex(specifier => specifier.includes("08-schedule-workspace-and-matrix.css"));
  const matrixDarkModule = imports.findIndex(specifier => specifier.includes("11-assignment-dark-theme.css"));
  if (matrixToolbarModule < 0 || matrixHeadingModule < 0 || matrixDarkModule < 0 || !modules[matrixToolbarModule].includes(matrixToolbarAnchor) || !modules[matrixHeadingModule].includes(matrixHeadingAnchor) || !modules[matrixHeadingModule].includes(matrixResponsiveAnchor) || !modules[matrixDarkModule].includes(matrixDarkHeadingAnchor)) {
    throw new Error("Schedule matrix header reconstruction anchors moved; refusing to alter the legacy cascade.");
  }
  const matrixToolbarMobileAnchor = ".bulk-copy-controls .btn{grid-column:1/-1;width:100%}";
  if (!modules[matrixToolbarModule].includes(matrixToolbarMobileAnchor)) throw new Error("Schedule matrix mobile toolbar reconstruction anchor moved.");
  modules[matrixToolbarModule] = modules[matrixToolbarModule].replace(matrixToolbarAnchor, matrixPartsA[0] + matrixToolbarAnchor);
  modules[matrixToolbarModule] = modules[matrixToolbarModule].replace(matrixToolbarMobileAnchor, matrixToolbarMobileAnchor + matrixToolbarMobileRule);
  modules[matrixHeadingModule] = modules[matrixHeadingModule].replace(matrixHeadingAnchor, matrixPartsC[0] + matrixHeadingAnchor);
  modules[matrixHeadingModule] = modules[matrixHeadingModule].replace(matrixResponsiveAnchor, matrixPartsD[0] + matrixResponsiveAnchor);
  modules[matrixDarkModule] = modules[matrixDarkModule].replace(matrixDarkHeadingAnchor, matrixPartsD[1] + matrixDarkHeadingAnchor);
  return modules.join("") + dialogs;
}
