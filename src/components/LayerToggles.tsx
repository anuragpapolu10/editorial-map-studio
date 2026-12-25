import { useState } from 'react';
import type maplibregl from 'maplibre-gl';
import { NumericInput } from './NumericInput';

interface LayerTogglesProps {
  map: maplibregl.Map | null;
}

interface LayerGroup {
  label: string;
  ids: string[];
  children?: Record<string, { label: string; ids: string[] }>;
}

const LAYER_GROUPS: Record<string, LayerGroup> = {
  water: {
    label: 'Water',
    ids: ['water', 'water_stream', 'water_river'],
  },
  roads: {
    label: 'Roads',
    ids: [
      'roads_runway', 'roads_taxiway', 'roads_pier',
      'roads_tunnels_other_casing', 'roads_tunnels_minor_casing',
      'roads_tunnels_link_casing', 'roads_tunnels_major_casing',
      'roads_tunnels_highway_casing', 'roads_tunnels_other',
      'roads_tunnels_minor', 'roads_tunnels_link',
      'roads_tunnels_major', 'roads_tunnels_highway',
      'roads_minor_service_casing', 'roads_minor_casing',
      'roads_link_casing', 'roads_major_casing_late',
      'roads_highway_casing_late', 'roads_other', 'roads_link',
      'roads_minor_service', 'roads_minor', 'roads_major_casing_early',
      'roads_major', 'roads_highway_casing_early', 'roads_highway',
      'roads_rail',
      'roads_bridges_other_casing', 'roads_bridges_link_casing',
      'roads_bridges_minor_casing', 'roads_bridges_major_casing',
      'roads_bridges_other', 'roads_bridges_minor', 'roads_bridges_link',
      'roads_bridges_major', 'roads_bridges_highway_casing',
      'roads_bridges_highway',
    ],
  },
  buildings: {
    label: 'Buildings',
    ids: ['buildings'],
  },
  boundaries: {
    label: 'Boundaries',
    ids: ['boundaries_country', 'boundaries'],
    children: {
      boundaries_country: {
        label: 'Countries',
        ids: ['boundaries_country'],
      },
      boundaries_region: {
        label: 'States / Provinces',
        ids: ['boundaries'],
      },
    },
  },
  hillshade: {
    label: 'Terrain Relief',
    ids: ['hillshade'],
  },
  parks: {
    label: 'Parks & Land',
    ids: [
      'landcover',
      'landuse_park', 'landuse_urban_green', 'landuse_hospital',
      'landuse_industrial', 'landuse_school', 'landuse_beach',
      'landuse_zoo', 'landuse_aerodrome', 'landuse_pedestrian',
      'landuse_pier', 'landuse_runway',
    ],
  },
  labels: {
    label: 'Labels',
    ids: [
      'address_label', 'water_waterway_label', 'roads_oneway',
      'roads_labels_minor', 'water_label_ocean', 'earth_label_islands',
      'water_label_lakes', 'roads_shields', 'roads_labels_major',
      'places_subplace', 'places_region', 'places_locality',
      'places_country',
    ],
    children: {
      labels_neighborhood: {
        label: 'Neighborhoods',
        ids: ['places_subplace'],
      },
      labels_city: {
        label: 'Cities & Towns',
        ids: ['places_locality'],
      },
      labels_state: {
        label: 'States / Provinces',
        ids: ['places_region'],
      },
      labels_islands: {
        label: 'Islands',
        ids: ['earth_label_islands'],
      },
      labels_country: {
        label: 'Countries',
        ids: ['places_country'],
      },
      labels_water: {
        label: 'Water Labels',
        ids: ['water_waterway_label', 'water_label_ocean', 'water_label_lakes'],
      },
      labels_roads: {
        label: 'Road Labels',
        ids: ['roads_labels_minor', 'roads_labels_major', 'roads_shields', 'roads_oneway'],
      },
    },
  },
};

function getAllIds(group: LayerGroup): string[] {
  const ids = [...group.ids];
  if (group.children) {
    for (const child of Object.values(group.children)) {
      ids.push(...child.ids);
    }
  }
  return [...new Set(ids)];
}

export function LayerToggles({ map }: LayerTogglesProps) {
  const [satelliteOn, setSatelliteOn] = useState(false);
  const [satelliteOpacity, setSatelliteOpacity] = useState(0.2);

  const [visibility, setVisibility] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const [key, group] of Object.entries(LAYER_GROUPS)) {
      initial[key] = true;
      if (group.children) {
        for (const childKey of Object.keys(group.children)) {
          initial[childKey] = true;
        }
      }
    }
    return initial;
  });

  // The layer whose settings are open (one at a time)
  const [openKey, setOpenKey] = useState<string | null>(null);
  // null until changed: country and state lines start at different widths
  const [boundaryWidth, setBoundaryWidth] = useState<number | null>(null);
  const [opacities, setOpacities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const key of Object.keys(LAYER_GROUPS)) {
      initial[key] = 1;
    }
    return initial;
  });

  const changeOpacity = (groupKey: string, val: number) => {
    setOpacities((prev) => ({ ...prev, [groupKey]: val }));
    if (!map) return;
    const group = LAYER_GROUPS[groupKey];
    const ids = getAllIds(group);
    for (const layerId of ids) {
      if (!map.getLayer(layerId)) continue;
      const layer = map.getLayer(layerId)!;
      const type = layer.type;
      // Each layer type has a different opacity property
      if (type === 'fill') map.setPaintProperty(layerId, 'fill-opacity', val);
      else if (type === 'line') map.setPaintProperty(layerId, 'line-opacity', val);
      else if (type === 'symbol') map.setPaintProperty(layerId, 'text-opacity', val);
      else if (type === 'hillshade') map.setPaintProperty(layerId, 'hillshade-exaggeration', val * 0.7);
      else if (type === 'raster') map.setPaintProperty(layerId, 'raster-opacity', val);
    }
  };

  const toggleSatellite = () => {
    if (!map) return;
    const next = !satelliteOn;
    setSatelliteOn(next);
    map.setPaintProperty('satellite', 'raster-opacity', next ? satelliteOpacity : 0);
    // Imagery starts faint, so show its opacity slider as soon as it's on
    if (next) setOpenKey('satellite');
    else if (openKey === 'satellite') setOpenKey(null);
  };

  const changeSatelliteOpacity = (val: number) => {
    setSatelliteOpacity(val);
    if (!map || !satelliteOn) return;
    map.setPaintProperty('satellite', 'raster-opacity', val);
  };

  const setLayers = (ids: string[], visible: boolean) => {
    if (!map) return;
    const value = visible ? 'visible' : 'none';
    for (const layerId of ids) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', value);
      }
    }
  };

  const changeBoundaryWidth = (val: number) => {
    setBoundaryWidth(val);
    if (!map) return;
    for (const id of ['boundaries_country', 'boundaries']) {
      if (map.getLayer(id)) map.setPaintProperty(id, 'line-width', val);
    }
  };

  const toggleGroup = (groupKey: string) => {
    if (!map) return;
    const group = LAYER_GROUPS[groupKey];
    const newVisible = !visibility[groupKey];

    setLayers(getAllIds(group), newVisible);

    setVisibility((prev) => {
      const next = { ...prev, [groupKey]: newVisible };
      if (group.children) {
        for (const childKey of Object.keys(group.children)) {
          next[childKey] = newVisible;
        }
      }
      return next;
    });
  };

  const toggleChild = (parentKey: string, childKey: string) => {
    if (!map) return;
    const group = LAYER_GROUPS[parentKey];
    const child = group.children?.[childKey];
    if (!child) return;

    const newVisible = !visibility[childKey];
    setLayers(child.ids, newVisible);

    setVisibility((prev) => {
      const next = { ...prev, [childKey]: newVisible };
      if (group.children) {
        const anyChildOn = Object.keys(group.children).some(
          (k) => (k === childKey ? newVisible : next[k] ?? prev[k])
        );
        next[parentKey] = anyChildOn;
      }
      return next;
    });
  };

  const layers = [
    { key: 'satellite', label: 'Satellite', on: satelliteOn, toggle: toggleSatellite },
    ...Object.entries(LAYER_GROUPS).map(([key, group]) => ({
      key, label: group.label, on: visibility[key], toggle: () => toggleGroup(key),
    })),
  ];

  const openLayer = layers.find((l) => l.key === openKey);
  const openChildren = openKey ? LAYER_GROUPS[openKey]?.children : undefined;
  const openOpacity = openKey === 'satellite' ? satelliteOpacity : opacities[openKey ?? ''];
  const minOpacity = openKey === 'satellite' ? 0.05 : 0;
  const changeOpenOpacity = (val: number) => {
    if (openKey === 'satellite') changeSatelliteOpacity(val);
    else if (openKey) changeOpacity(openKey, val);
  };

  return (
    <div>
      <div className="layer-grid">
        {layers.map(({ key, label, on, toggle }) => (
          <div key={key} className="layer-cell">
            <label className="layer-toggle">
              <input type="checkbox" checked={on} onChange={toggle} />
              <span className="toggle-track toggle-track-small">
                <span className="toggle-thumb toggle-thumb-small" />
              </span>
              <span className="toggle-label">{label}</span>
            </label>
            <button
              className={`layer-settings-btn ${openKey === key ? 'layer-settings-btn-on' : ''}`}
              onClick={() => setOpenKey(openKey === key ? null : key)}
              aria-expanded={openKey === key}
              aria-label={`${label} opacity and settings`}
              title={`${label} opacity and settings`}
            >
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M2 5h6M12 5h2M2 11h2M8 11h6" />
                <circle cx="10" cy="5" r="2" />
                <circle cx="6" cy="11" r="2" />
              </svg>
            </button>
          </div>
        ))}
      </div>

      {openLayer && (
        <div className="layer-settings">
          <div className="layer-settings-title">{openLayer.label}</div>
          <div className="style-row">
            <span className="style-label">Opacity</span>
            <input
              type="range"
              min={minOpacity}
              max="1"
              step="0.05"
              value={openOpacity}
              onChange={(e) => changeOpenOpacity(Number(e.target.value))}
              className="style-slider"
              aria-label={`${openLayer.label} opacity`}
            />
            <NumericInput
              value={Math.round(openOpacity * 100)} min={minOpacity * 100} max={100} unit="%"
              label={`${openLayer.label} opacity`}
              onChange={(v) => changeOpenOpacity(v / 100)}
            />
          </div>
          {openKey === 'boundaries' && (
            <div className="style-row">
              <span className="style-label">Thickness</span>
              <input
                type="range"
                min="0.2"
                max="5"
                step="0.1"
                value={boundaryWidth ?? 0.5}
                onChange={(e) => changeBoundaryWidth(Number(e.target.value))}
                className="style-slider"
                aria-label="Boundary thickness"
              />
              <NumericInput
                value={boundaryWidth} min={0.2} max={5} step={0.1} unit="px" label="Boundary thickness"
                onChange={changeBoundaryWidth}
              />
            </div>
          )}
          {openKey && openChildren && (
            <div className="layer-grid">
              {Object.entries(openChildren).map(([childKey, child]) => (
                <label key={childKey} className="layer-toggle layer-toggle-child">
                  <input
                    type="checkbox"
                    checked={visibility[childKey]}
                    onChange={() => toggleChild(openKey, childKey)}
                  />
                  <span className="toggle-track toggle-track-small">
                    <span className="toggle-thumb toggle-thumb-small" />
                  </span>
                  <span className="toggle-label">{child.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
