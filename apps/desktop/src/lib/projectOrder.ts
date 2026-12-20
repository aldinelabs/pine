import { isTemporaryWorkspace, type PineProject } from "@/shared/projects";

/**
 * Projects in the order the user dragged them into, or as they came (most
 * recent first) without one. The no-project workspace stays on top either
 * way. Projects the order does not know, such as one just created, come
 * before the arranged ones, where the recent order would put them too.
 */
export function arrangeProjects<T extends Pick<PineProject, "id">>(
  projects: T[],
  order: readonly string[] | null,
): T[] {
  if (!order) return projects;
  const ranks = new Map(order.map((id, index) => [id, index]));
  const rank = ({ id }: T) =>
    isTemporaryWorkspace(id) ? -2 : (ranks.get(id) ?? -1);
  return [...projects].sort((left, right) => rank(left) - rank(right));
}

export interface ReorderItem {
  id: string;
  /** Where the layout puts it, whatever its transform. */
  top: number;
  height: number;
}

/**
 * Where everything goes while one item is dragged. The dragged one is folded
 * to its title, so the rest are packed around a gap of that height; nothing
 * here changes the layout, only offsets from it.
 */
export class ReorderGeometry {
  readonly items: ReorderItem[];
  readonly dragged: ReorderItem;
  private readonly others: ReorderItem[];
  /** The dragged item's resting top in every slot, from first to last. */
  private readonly slots: number[];

  constructor(
    items: ReorderItem[],
    draggedId: string,
    private readonly foldedHeight: number,
    private readonly gap: number,
  ) {
    this.items = items;
    this.dragged = items.find(({ id }) => id === draggedId)!;
    this.others = items.filter((item) => item !== this.dragged);
    let top = items[0].top;
    this.slots = [top];
    for (const { height } of this.others) {
      top += height + gap;
      this.slots.push(top);
    }
  }

  clamp(top: number): number {
    return Math.min(Math.max(top, this.slots[0]), this.slots.at(-1)!);
  }

  /** The slot nearest to the dragged item. */
  slotAt(top: number): number {
    let slot = 0;
    while (
      slot < this.others.length &&
      top > (this.slots[slot] + this.slots[slot + 1]) / 2
    )
      slot += 1;
    return slot;
  }

  /** How far each other item sits from its layout position. */
  offsets(slot: number): Map<string, number> {
    return new Map(
      this.others.map(({ id, top }, index) => [
        id,
        this.slots[index] +
          (index >= slot ? this.foldedHeight + this.gap : 0) -
          top,
      ]),
    );
  }

  order(slot: number): string[] {
    const ids = this.others.map(({ id }) => id);
    ids.splice(slot, 0, this.dragged.id);
    return ids;
  }
}
