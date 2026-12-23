import React, { useId, useRef, useState } from 'react';
import { ITEM_BY_ID } from '../../content/index.ts';
import type { ItemDefinition } from '../../content/schemas.ts';
import type { GameState } from '../../domain/index.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import { ModalFrame } from '../ModalFrame.tsx';
import { RangerCard } from '../RangerCard.tsx';
import { columnsFromTops, nextPocketIndex } from '../satchelNav.ts';

interface InventoryPanelProps {
  state: GameState;
  onClose: () => void;
}

/** What kind of thing each item is, in the satchel's words. */
const CATEGORY_LABEL: Record<ItemDefinition['category'], string> = {
  tool: 'Tool',
  component: 'Spare Part',
  quest: 'Mission Evidence',
  reward: 'Upgrade',
};

/** Pockets come in rows of three; the satchel shows the filled ones and fills out the last row. */
const POCKETS_PER_ROW = 3;

/**
 * GUG-061: the satchel. Each carried item sits in a pocket with its icon, name and quantity; the
 * pockets are a listbox (arrows, Home/End) and the chosen one is described on the journal card.
 */
export const InventoryPanel: React.FC<InventoryPanelProps> = ({ state, onClose }) => {
  const entries = Object.entries(state.inventory)
    .filter(([itemId, qty]) => qty > 0 && ITEM_BY_ID[itemId])
    .map(([itemId, qty]) => ({ item: ITEM_BY_ID[itemId]!, qty }));

  const [chosenId, setChosenId] = useState<string | null>(null);
  const selectedIndex = Math.max(
    0,
    entries.findIndex((e) => e.item.id === chosenId),
  );
  const selected = entries[selectedIndex];
  const pocketRefs = useRef<(HTMLDivElement | null)[]>([]);
  const detailTitleId = useId();
  const detailDescId = useId();

  const pocketCount = Math.max(POCKETS_PER_ROW, Math.ceil(entries.length / POCKETS_PER_ROW) * POCKETS_PER_ROW);
  const emptyPockets = pocketCount - entries.length;

  const choose = (index: number, focus: boolean) => {
    const entry = entries[index];
    if (!entry) return;
    setChosenId(entry.item.id);
    if (focus) pocketRefs.current[index]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const tops = pocketRefs.current.slice(0, entries.length).map((el) => el?.offsetTop ?? 0);
    const next = nextPocketIndex(e.key, selectedIndex, entries.length, columnsFromTops(tops));
    if (next === null) return;
    e.preventDefault();
    choose(next, true);
  };

  return (
    <ModalFrame
      title="Frontier Satchel"
      subtitle={`${state.playerName}’s Gear · Essential Items Protected`}
      onClose={onClose}
      testId="inventory-panel"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close Satchel
        </button>
      }
    >
      <RangerCard playerName={state.playerName} appearance={state.appearance ?? { outfit: 'rust', hatBadge: 'star' }} />

      <div className="satchel" data-testid="satchel">
        <div className="satchel-flap" aria-hidden="true">
          <span className="satchel-strap" />
          <span className="satchel-strap" />
        </div>
        <p className="satchel-count" data-testid="satchel-count">
          {entries.length === 0
            ? 'Empty'
            : `${entries.length} ${entries.length === 1 ? 'item' : 'items'} carried`}
        </p>

        {entries.length === 0 ? (
          <div className="feedback-note satchel-empty">
            Your satchel is empty. Check the Ranch Supply Locker once you’ve inspected the radio signal.
          </div>
        ) : null}

        <div
          className="satchel-pockets"
          role={entries.length > 0 ? 'listbox' : undefined}
          aria-label={entries.length > 0 ? 'Satchel pockets' : undefined}
          aria-orientation={entries.length > 0 ? 'horizontal' : undefined}
          onKeyDown={onKeyDown}
          data-testid="satchel-pockets"
        >
          {entries.map(({ item, qty }, index) => {
            const isSelected = index === selectedIndex;
            return (
              <div
                key={item.id}
                ref={(el) => {
                  pocketRefs.current[index] = el;
                }}
                role="option"
                aria-selected={isSelected}
                aria-label={`${item.name}, quantity ${qty}`}
                aria-describedby={isSelected ? detailDescId : undefined}
                tabIndex={isSelected ? 0 : -1}
                className={`satchel-pocket${isSelected ? ' is-selected' : ''}`}
                onClick={() => choose(index, true)}
                data-testid={`satchel-slot-${item.id}`}
              >
                <ItemIcon itemId={item.id} bare decorative />
                <span className="satchel-pocket-name">{item.name}</span>
                <span className="satchel-pocket-qty" aria-hidden="true">
                  ×{qty}
                </span>
              </div>
            );
          })}
          {Array.from({ length: emptyPockets }, (_, i) => (
            <div key={`empty-${i}`} className="satchel-pocket is-empty" aria-hidden="true" />
          ))}
        </div>
      </div>

      {selected && (
        <section className="satchel-detail" aria-labelledby={detailTitleId} data-testid="satchel-detail">
          <ItemIcon itemId={selected.item.id} large bare />
          <div className="satchel-detail-body">
            <h3 id={detailTitleId} className="satchel-detail-title">
              {selected.item.name}
            </h3>
            <div className="satchel-detail-tags">
              <span className="satchel-tag">{CATEGORY_LABEL[selected.item.category]}</span>
              <span className="satchel-tag" data-testid="satchel-detail-qty">
                Quantity {selected.qty}
              </span>
              <span className="satchel-tag" data-testid="satchel-detail-use">
                {selected.item.nonconsumable ? '♻ Reusable · stays in your satchel' : '⚙ Used up when fitted'}
              </span>
            </div>
            <p id={detailDescId} className="satchel-detail-desc">
              {selected.item.description}
            </p>
          </div>
        </section>
      )}
    </ModalFrame>
  );
};
