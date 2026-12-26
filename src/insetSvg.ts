/** Simplified vector version of the inset map for SVG export: one land shape, one water shape */

import type maplibregl from 'maplibre-gl';
import type { Polygon } from 'polygon-clipping';
import { EDITORIAL_FLAVOR } from './editorial-style';

const CORNER_RADIUS = 3;
const LOCATOR_COLOR = '#4a90d9';

function roundedRect(w: number, h: number, r: number): [number, number][] {
  const ring: [number, number][] = [];
  const corners: [number, number][] = [[w - r, h - r], [r, h - r], [r, r], [w - r, r]];
  corners.forEach(([cx, cy], i) => {
    for (let step = 0; step <= 4; step++) {
      const a = ((i + step / 4) * Math.PI) / 2;
      ring.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  });
  return ring;
}

function toPath(polygons: Polygon[]): string {
  return polygons.flat().map((ring) =>
    `M${ring.slice(0, -1).map(([x, y]) => `${+x.toFixed(2)},${+y.toFixed(2)}`).join('L')}Z`,
  ).join('');
}

/** Returns the inset as SVG markup, placed where it sits on screen */
export async function buildInsetSvg(
  map: maplibregl.Map,
  canvasW: number,
  canvasH: number,
  dpr: number,
): Promise<string> {
  const inset = (map as any)._minimapMap as maplibregl.Map | undefined;
  if (!inset?.getLayer('water')) return '';

  await new Promise<void>((resolve) => {
    inset.once('idle', () => resolve());
    inset.triggerRepaint();
  });
  const { default: clip } = await import('polygon-clipping');

  const { clientWidth: w, clientHeight: h } = inset.getContainer();
  const project = (lng: number, lat: number): [number, number] => {
    const p = inset.project([lng, lat]);
    return [Math.round(p.x * 20) / 20, Math.round(p.y * 20) / 20];
  };

  // Water comes in pieces, one per map tile. Collect the ones in view, then merge them.
  const pieces: Polygon[] = [];
  for (const { geometry } of inset.queryRenderedFeatures({ layers: ['water'] })) {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    for (const polygon of polygons) {
      // The world repeats sideways, so an inset near the date line needs the neighbouring copies
      for (const shift of [-360, 0, 360]) {
        const rings = polygon.map((ring) => ring.map(([lng, lat]) => project(lng + shift, lat)));
        const xs = rings[0].map((p) => p[0]);
        const ys = rings[0].map((p) => p[1]);
        const [minX, maxX] = xs.reduce(([lo, hi], x) => [Math.min(lo, x), Math.max(hi, x)], [Infinity, -Infinity]);
        const [minY, maxY] = ys.reduce(([lo, hi], y) => [Math.min(lo, y), Math.max(hi, y)], [Infinity, -Infinity]);
        if (maxX > 0 && minX < w && maxY > 0 && minY < h) pieces.push(rings);
      }
    }
  }

  const frame: Polygon = [roundedRect(w, h, CORNER_RADIUS)];
  const water = pieces.length ? clip.intersection(frame, clip.union(pieces)) : [];
  const land = water.length ? clip.difference(frame, water) : [frame];

  // The box (or dot, when the box would be tiny) showing where the main map is
  const bounds = map.getBounds();
  const sw = inset.project(bounds.getSouthWest());
  const ne = inset.project(bounds.getNorthEast());
  const boxW = ne.x - sw.x;
  const boxH = sw.y - ne.y;
  const center = inset.project(map.getCenter());

  const border = 1.5;
  const x = canvasW - (w + 10 + border) * dpr;
  const y = canvasH - (h + 80 + border) * dpr;

  return [
    `  <clipPath id="inset-clip"><rect width="${w}" height="${h}" rx="${CORNER_RADIUS}" /></clipPath>`,
    `  <g id="inset-map" transform="translate(${x},${y}) scale(${dpr})">`,
    `    <path id="inset-land" d="${toPath(land)}" fill="${EDITORIAL_FLAVOR.earth}" fill-rule="evenodd" />`,
    `    <path id="inset-water" d="${toPath(water)}" fill="${EDITORIAL_FLAVOR.water}" fill-rule="evenodd" />`,
    '    <g id="inset-locator" clip-path="url(#inset-clip)">',
    `      <rect x="${sw.x}" y="${ne.y}" width="${boxW}" height="${boxH}" fill="${LOCATOR_COLOR}" fill-opacity="0.12" stroke="${LOCATOR_COLOR}" stroke-width="1.5" />`,
    ...(boxW < 8 || boxH < 8
      ? [`      <circle cx="${center.x}" cy="${center.y}" r="5" fill="${LOCATOR_COLOR}" fill-opacity="0.6" stroke="${LOCATOR_COLOR}" stroke-width="1.5" />`]
      : []),
    '    </g>',
    `    <rect id="inset-frame" x="${-border / 2}" y="${-border / 2}" width="${w + border}" height="${h + border}" rx="${CORNER_RADIUS + border / 2}" fill="none" stroke="#000000" stroke-opacity="0.15" stroke-width="${border}" />`,
    '  </g>',
  ].join('\n');
}
