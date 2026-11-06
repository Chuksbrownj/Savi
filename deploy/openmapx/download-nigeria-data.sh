#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# OpenMapX Nigeria / Lagos Geospatial Data Downloader
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DATA_DIR="${SCRIPT_DIR}/data"

echo "==> Creating OpenMapX storage directories..."
mkdir -p "${DATA_DIR}/osm"
mkdir -p "${DATA_DIR}/valhalla"
mkdir -p "${DATA_DIR}/tiles"
mkdir -p "${DATA_DIR}/wof"
mkdir -p "${DATA_DIR}/interpolation"

OSM_FILE="${DATA_DIR}/osm/nigeria-latest.osm.pbf"
GEODOWNLOAD_URL="https://download.geofabrik.de/africa/nigeria-latest.osm.pbf"

if [ -f "${OSM_FILE}" ]; then
  echo "==> OSM file already exists at ${OSM_FILE} ($(du -h "${OSM_FILE}" | cut -f1))"
  echo "    Skipping download. Remove the file if you want to force re-download."
else
  echo "==> Downloading Nigeria OpenStreetMap extract from Geofabrik..."
  echo "    URL: ${GEODOWNLOAD_URL}"
  curl -L --progress-bar "${GEODOWNLOAD_URL}" -o "${OSM_FILE}"
  echo "==> Download complete! Size: $(du -h "${OSM_FILE}" | cut -f1)"
fi

# Copy or link for Valhalla routing builder
if [ ! -f "${DATA_DIR}/valhalla/nigeria-latest.osm.pbf" ]; then
  echo "==> Linking OSM extract for Valhalla routing builder..."
  cp "${OSM_FILE}" "${DATA_DIR}/valhalla/nigeria-latest.osm.pbf"
fi

echo "==> Ready for indexing. Next run: ./build-indexes.sh"

