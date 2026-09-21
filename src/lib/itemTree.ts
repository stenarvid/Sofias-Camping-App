type TreeItem = { id: string; parent_item_id: string | null };

export function descendants<T extends TreeItem>(items: T[], id: string): T[] {
  const seen = new Set([id]);
  const result: T[] = [];
  const visit = (parent: string) => {
    for (const item of items) {
      if (item.parent_item_id !== parent || seen.has(item.id)) continue;
      seen.add(item.id);
      result.push(item);
      visit(item.id);
    }
  };
  visit(id);
  return result;
}

export function roots<T extends TreeItem>(items: T[]): T[] {
  const ids = new Set(items.map(item => item.id));
  return items.filter(item => !item.parent_item_id || !ids.has(item.parent_item_id));
}

export function validateItemTree(items: TreeItem[]) {
  const byId = new Map(items.map(item => [item.id, item]));
  for (const item of items) {
    const seen = new Set([item.id]);
    let parent = item.parent_item_id;
    while (parent) {
      if (seen.has(parent)) throw new Error('An item cannot be a sub-item of itself or one of its own sub-items.');
      seen.add(parent);
      const ancestor = byId.get(parent);
      if (!ancestor) throw new Error('The parent item no longer exists.');
      parent = ancestor.parent_item_id;
    }
  }
}
