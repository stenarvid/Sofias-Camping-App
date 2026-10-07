type TreeItem = { id: string; parent_item_id: string | null };

export function indexChildren<T extends TreeItem>(
  items: T[],
): Map<string, T[]> {
  // One index lets several subtree lookups reuse the same parent/child links.
  const children = new Map<string, T[]>();
  for (const item of items) {
    if (!item.parent_item_id) continue;
    const siblings = children.get(item.parent_item_id);
    if (siblings) siblings.push(item);
    else children.set(item.parent_item_id, [item]);
  }
  return children;
}

export function descendants<T extends TreeItem>(
  items: T[],
  id: string,
  children = indexChildren(items),
): T[] {
  // Walk iteratively so deeply nested gear cannot overflow the call stack.
  // `seen` also protects rendering if an imported tree contains a cycle.
  const seen = new Set([id]);
  const result: T[] = [];
  const pending = [...(children.get(id) ?? [])].reverse();
  while (pending.length) {
    const item = pending.pop()!;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
    const nested = children.get(item.id) ?? [];
    for (let i = nested.length - 1; i >= 0; i--) pending.push(nested[i]);
  }
  return result;
}

export function roots<T extends TreeItem>(items: T[]): T[] {
  // A missing parent is treated as a root so legacy or partially restored
  // records remain visible instead of disappearing from the list.
  const ids = new Set(items.map((item) => item.id));
  return items.filter(
    (item) => !item.parent_item_id || !ids.has(item.parent_item_id),
  );
}

export function validateItemTree(items: TreeItem[]) {
  const byId = new Map(items.map((item) => [item.id, item]));
  for (const item of items) {
    const seen = new Set([item.id]);
    let parent = item.parent_item_id;
    while (parent) {
      if (seen.has(parent))
        throw new Error(
          "An item cannot be a sub-item of itself or one of its own sub-items.",
        );
      seen.add(parent);
      const ancestor = byId.get(parent);
      if (!ancestor) throw new Error("The parent item no longer exists.");
      parent = ancestor.parent_item_id;
    }
  }
}
