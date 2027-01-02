export type AssignmentDraft = Record<string, Record<string, string>>;

export function reconcileAssignmentDraft(
  baseline: AssignmentDraft,
  local: AssignmentDraft,
  incoming: AssignmentDraft,
): { draft: AssignmentDraft; conflicts: string[] } {
  const draft: AssignmentDraft = {};
  const conflicts: string[] = [];
  for (const [id, roles] of Object.entries(incoming)) {
    draft[id] = {};
    for (const [role, current] of Object.entries(roles)) {
      const original = baseline[id]?.[role] ?? current;
      const edited = local[id]?.[role] ?? original;
      if (edited === original || edited === current) {
        draft[id][role] = current;
      } else {
        draft[id][role] = edited;
        if (current !== original) conflicts.push(id);
      }
    }
  }
  for (const [id, roles] of Object.entries(local)) {
    if (!incoming[id] && baseline[id] && Object.entries(roles).some(([role, value]) => value !== baseline[id][role])) conflicts.push(id);
  }
  return { draft, conflicts: [...new Set(conflicts)] };
}
