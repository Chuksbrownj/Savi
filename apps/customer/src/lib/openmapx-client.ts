/**
 * OpenMapX & Multi-Engine Geospatial Client for Savi
 *
 * Connects to self-hosted OpenMapX (Pelias geocoding + Valhalla routing)
 * with graceful failover to verified Lagos streets, Photon, and OSM.
 */

export interface MapSuggestion {
  id: string;
  primary: string;
  secondary: string;
  lat: number;
  lng: number;
  rank: number;
  source: "verified" | "openmapx" | "photon" | "nominatim" | "esri";
  type?: string;
  raw?: any;
}

export interface ReverseGeocodeResult {
  street: string;
  landmark: string;
  city: string;
  formattedAddress: string;
}

// Configurable endpoint for self-hosted OpenMapX stack
const OPENMAPX_URL =
  process.env.NEXT_PUBLIC_OPENMAPX_URL ||
  process.env.NEXT_PUBLIC_MAP_SERVICE_URL ||
  "";

// Verified street and landmark registry across Lagos
export const VERIFIED_LAGOS_STREETS = [
  {
    keywords: [
      "oyebola tiamiyu",
      "tiamiyu",
      "prince daniel bighoro",
      "daniel bighoro",
      "morisurat alake",
      "zishouse",
    ],
    primary: "1 Oyebola Tiamiyu St by Prince Daniel Bighoro St",
    secondary: "Morisurat Alake axis, Igando / Ayobo, Alimosho LGA, Lagos",
    lat: 6.5815,
    lng: 3.2155,
  },
  {
    keywords: ["oshin welder", "oshin bus stop"],
    primary: "Oshin Welder Bus Stop",
    secondary: "Ishefun Road corridor, Alimosho LGA, Lagos",
    lat: 6.5822,
    lng: 3.2162,
  },
  {
    keywords: ["camp davies", "camp davis", "orisunmbare", "olayinka olatunji"],
    primary: "Camp Davies Road",
    secondary: "Ayobo, Alimosho LGA, Lagos",
    lat: 6.5932,
    lng: 3.2218,
  },
  {
    keywords: ["megida", "megida bus stop"],
    primary: "Megida Bus Stop, Ishefun Road",
    secondary: "Ayobo, Alimosho LGA, Lagos",
    lat: 6.5991,
    lng: 3.2357,
  },
  {
    keywords: ["admiralty way", "admiralty"],
    primary: "14 Admiralty Way",
    secondary: "Lekki Phase 1, Eti-Osa LGA, Lagos",
    lat: 6.443,
    lng: 3.4543,
  },
  {
    keywords: ["allen avenue", "allen ave"],
    primary: "Allen Avenue",
    secondary: "Ikeja, Lagos",
    lat: 6.5971,
    lng: 3.3547,
  },
  {
    keywords: ["bode thomas"],
    primary: "Bode Thomas Street",
    secondary: "Surulere, Lagos",
    lat: 6.4901,
    lng: 3.3548,
  },
  {
    keywords: ["herbert macaulay"],
    primary: "Herbert Macaulay Way",
    secondary: "Yaba, Lagos",
    lat: 6.5069,
    lng: 3.3781,
  },
  {
    keywords: ["victoria island", "adeola odeku", "kofo abayomi"],
    primary: "Victoria Island",
    secondary: "Eti-Osa LGA, Lagos",
    lat: 6.4281,
    lng: 3.4219,
  },
];

/**
 * Searches for addresses across OpenMapX Pelias and fallback geocoders.
 */
export async function searchOpenMapX(
  query: string,
  options?: { lat?: number; lng?: number; limit?: number }
): Promise<MapSuggestion[]> {
  const q = query.trim();
  if (!q) return [];

  const candidates: MapSuggestion[] = [];
  const seenCoordinates = new Set<string>();

  const addCandidate = (cand: MapSuggestion) => {
    const key = `${cand.lat.toFixed(3)},${cand.lng.toFixed(3)}`;
    if (!seenCoordinates.has(key)) {
      seenCoordinates.add(key);
      candidates.push(cand);
    }
  };

  // 0. Instant match against verified Lagos registry
  const lowerQ = q.toLowerCase();
  for (const item of VERIFIED_LAGOS_STREETS) {
    if (item.keywords.some((kw) => lowerQ.includes(kw))) {
      addCandidate({
        id: `verified-${item.primary}`,
        primary: item.primary,
        secondary: item.secondary,
        lat: item.lat,
        lng: item.lng,
        rank: 250,
        source: "verified",
        type: "street",
      });
    }
  }

  // 1. Query Self-Hosted OpenMapX (Pelias Autocomplete / Search API) if configured
  if (OPENMAPX_URL) {
    try {
      const peliasUrl = `${OPENMAPX_URL.replace(/\/+$/, "")}/v1/autocomplete?text=${encodeURIComponent(
        q
      )}&focus.point.lat=6.5244&focus.point.lon=3.3792&boundary.country=NGA`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);

      const pRes = await fetch(peliasUrl, { signal: controller.signal });
      clearTimeout(timeout);

      if (pRes.ok) {
        const data = await pRes.json();
        if (Array.isArray(data?.features)) {
          for (const feat of data.features) {
            const coords = feat.geometry?.coordinates;
            const props = feat.properties || {};
            if (Array.isArray(coords) && coords.length >= 2) {
              const lng = coords[0];
              const lat = coords[1];
              const layer = props.layer || "address";
              const isStreetOrAddress =
                layer === "address" || layer === "street" || layer === "venue";

              addCandidate({
                id: `openmapx-${props.id || Math.random()}`,
                primary: props.name || props.street || props.label?.split(",")[0] || q,
                secondary:
                  [props.neighbourhood, props.locality || props.county, props.region || "Lagos"]
                    .filter(Boolean)
                    .join(", ") || "Lagos, Nigeria",
                lat,
                lng,
                rank: isStreetOrAddress ? 180 : 70,
                source: "openmapx",
                type: layer,
                raw: props,
              });
            }
          }
        }
      }
    } catch (e) {
      // Graceful fallback to next provider if OpenMapX container is booting or unreachable
    }
  }

  // 2. Query Photon (Fuzzy OSM geocoder with Lagos spatial focus)
  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      q
    )}&lat=6.5244&lon=3.3792&limit=5`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const pRes = await fetch(photonUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (pRes.ok) {
      const pData = await pRes.json();
      if (Array.isArray(pData?.features)) {
        for (const feat of pData.features) {
          const p = feat.properties || {};
          const coords = feat.geometry?.coordinates || [];
          if (coords.length >= 2) {
            const lng = coords[0];
            const lat = coords[1];
            const isNigeria =
              p.countrycode === "NG" ||
              p.country === "Nigeria" ||
              (lat >= 6.2 && lat <= 6.8 && lng >= 3.0 && lng <= 3.8);

            if (isNigeria) {
              const primary = p.street || p.name || p.district || q;
              const secondary = [p.district, p.county || p.city, p.state || "Lagos"]
                .filter(Boolean)
                .join(", ");

              addCandidate({
                id: `photon-${p.osm_id || Math.random()}`,
                primary,
                secondary: secondary || "Lagos, Nigeria",
                lat,
                lng,
                rank: p.street ? 110 : p.name ? 95 : 50,
                source: "photon",
                type: p.street ? "street" : "place",
              });
            }
          }
        }
      }
    }
  } catch (e) {
    // continue
  }

  // 3. Query Nominatim Nigeria OpenStreetMap index
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      q
    )}&countrycodes=ng&addressdetails=1&limit=4`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const nomRes = await fetch(nomUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (nomRes.ok) {
      const list = await nomRes.json();
      if (Array.isArray(list)) {
        for (const item of list) {
          const lat = parseFloat(item.lat);
          const lng = parseFloat(item.lon);
          const isStreetOrPoi =
            item.class === "highway" ||
            item.class === "amenity" ||
            item.class === "building" ||
            item.class === "shop";

          const addr = item.address || {};
          const primary =
            item.name || addr.road || item.display_name?.split(",")[0] || "Street Location";

          const secondaryParts = [
            addr.suburb,
            addr.town || addr.city || addr.county,
            addr.state || "Lagos",
          ].filter(Boolean);

          addCandidate({
            id: `nom-${item.place_id || Math.random()}`,
            primary,
            secondary: Array.from(new Set(secondaryParts)).join(", ") || "Lagos, Nigeria",
            lat,
            lng,
            rank: isStreetOrPoi ? 100 : 40,
            source: "nominatim",
            type: isStreetOrPoi ? "street" : "area",
          });
        }
      }
    }
  } catch (e) {
    // continue
  }

  // 4. Query Esri World Geocoder fallback
  try {
    const esriUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&singleLine=${encodeURIComponent(
      q + " Nigeria"
    )}&location=3.3792,6.5244&distance=100000&maxLocations=4&outFields=Match_addr,Addr_type,PlaceName,District,City`;
    const esriRes = await fetch(esriUrl);
    if (esriRes.ok) {
      const esriData = await esriRes.json();
      if (Array.isArray(esriData?.candidates)) {
        for (const cand of esriData.candidates) {
          if (cand.score >= 50 && cand.location) {
            const addrType = cand.attributes?.Addr_type || "";
            const isStreetType =
              addrType === "PointAddress" ||
              addrType === "StreetAddress" ||
              addrType === "StreetName" ||
              addrType === "POI";

            addCandidate({
              id: `esri-${cand.location.x.toFixed(4)}-${cand.location.y.toFixed(4)}`,
              primary: cand.attributes?.Match_addr || cand.address || q,
              secondary: [cand.attributes?.District, cand.attributes?.City, "Lagos"]
                .filter(Boolean)
                .join(", "),
              lat: cand.location.y,
              lng: cand.location.x,
              rank: isStreetType ? 85 : 30,
              source: "esri",
              type: isStreetType ? "street" : "locality",
            });
          }
        }
      }
    }
  } catch (e) {
    // continue
  }

  // Sort descending by rank
  candidates.sort((a, b) => b.rank - a.rank);

  return candidates;
}

/**
 * High-precision reverse geocoding from coordinates to street address and landmark.
 */
export async function reverseGeocodeOpenMapX(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult | null> {
  // 1. Query Self-Hosted OpenMapX Pelias Reverse Geocoder if configured
  if (OPENMAPX_URL) {
    try {
      const peliasRevUrl = `${OPENMAPX_URL.replace(/\/+$/, "")}/v1/reverse?point.lat=${lat}&point.lon=${lng}&boundary.country=NGA`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);

      const res = await fetch(peliasRevUrl, { signal: controller.signal });
      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        const feat = data?.features?.[0];
        if (feat?.properties) {
          const p = feat.properties;
          const road = p.street || p.name || "";
          const district = p.neighbourhood || p.locality || p.county || "Lagos";
          const area = [district, p.region || "Lagos"].filter(Boolean).join(", ");
          return {
            street: road,
            landmark: area,
            city: district,
            formattedAddress: p.label || `${road}, ${area}`,
          };
        }
      }
    } catch (e) {
      // fallback
    }
  }

  // 2. Query Nominatim Reverse API
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`,
      { headers: { Accept: "application/json" } }
    );
    if (nomRes.ok) {
      const data = await nomRes.json();
      if (data?.address) {
        const a = data.address;
        const road = a.road || a.pedestrian || a.residential || a.suburb || "";
        const neighborhood =
          a.suburb && a.suburb !== road ? a.suburb : a.neighbourhood || a.city_district || "";
        const municipality = a.town || a.city || a.county || "Lagos";
        const area = [neighborhood, municipality, a.state || "Lagos"].filter(Boolean).join(", ");
        return {
          street: road,
          landmark: area,
          city: municipality,
          formattedAddress: data.display_name || `${road}, ${area}`,
        };
      }
    }
  } catch (e) {
    // fallback
  }

  // 3. Query Esri World Reverse Geocoder
  try {
    const esriUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&location=${lng},${lat}&distance=300`;
    const esriRes = await fetch(esriUrl);
    if (esriRes.ok) {
      const data = await esriRes.json();
      if (data?.address) {
        const a = data.address;
        const road = a.Address || a.ShortLabel || a.StreetName || "";
        const district = a.District || a.Neighborhood || "";
        const cityName = a.City || a.MetroArea || a.Region || "Lagos";
        const area = [district, cityName].filter(Boolean).join(", ");
        return {
          street: road,
          landmark: area,
          city: cityName,
          formattedAddress: a.Match_addr || `${road}, ${area}`,
        };
      }
    }
  } catch (e) {
    // fallback
  }

  return null;
}

