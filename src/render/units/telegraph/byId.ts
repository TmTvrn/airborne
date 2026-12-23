/** The entity with this id (a plain loop: no closure per lookup in the draw paths). */
export function byId<T extends { readonly id: number }>(list: readonly T[], id: number): T | undefined {
  for (const e of list) if (e.id === id) return e;
  return undefined;
}
