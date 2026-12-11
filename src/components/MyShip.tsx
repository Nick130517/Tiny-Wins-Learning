// The child's own ship: repair lights for every sound they've mastered on the free planets,
// plus the paint, parts and stickers they've earned.
import React from 'react';
import { useApp } from '../app/AppContext';
import { masteredOn } from '../coach/coach';
import { SHIP_ITEMS, STICKERS } from '../coach/rewards';
import { uk } from '../content/packs/uk';
import { colors } from '../theme';
import { Ship } from './art';
import { ShipParts } from './extras';

export function useShipProgress() {
  const { records } = useApp();
  const planets = uk.planets.filter((p) => p.free && p.available);
  return planets.reduce(
    (acc, p) => {
      const m = masteredOn(uk, p.id, records);
      return { done: acc.done + m.done, total: acc.total + m.total };
    },
    { done: 0, total: 0 },
  );
}

export function MyShip({ size = 220, line = colors.cream }: { size?: number; line?: string }) {
  const { meta } = useApp();
  const { done, total } = useShipProgress();
  const paint = SHIP_ITEMS.find((i) => i.id === meta.ship.paint)?.colour ?? colors.sky;
  const parts = SHIP_ITEMS.filter((i) => i.kind === 'part' && meta.owned.includes(i.id)).map((i) => i.id);
  const stickers = STICKERS.filter((s) => meta.stickers.includes(s.id)).map((s) => ({ colour: s.colour }));
  return (
    <Ship size={size} lights={total} lit={done} line={line} paint={paint}>
      <ShipParts parts={parts} stickers={stickers} line={line} />
    </Ship>
  );
}
