#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# OpenMapX Pelias & Valhalla Index Builder
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}"

if ! command -v docker &> /dev/null; then
  echo "ERROR: docker is not installed. Please install Docker Engine & Docker Compose."
  exit 1
fi

echo "==> Step 1: Starting Elasticsearch..."
docker compose up -d pelias_elasticsearch

echo "==> Waiting for Elasticsearch health check..."
until docker compose exec -T pelias_elasticsearch curl -s http://localhost:9200/_cat/health?h=status | grep -q 'green\|yellow'; do
  sleep 3
  echo "    Still waiting for Elasticsearch..."
done
echo "==> Elasticsearch is healthy!"

echo "==> Step 2: Creating Pelias Elasticsearch Indices..."
docker run --rm \
  --network openmapx_pelias_openmapx_net \
  -v "${SCRIPT_DIR}/pelias.json:/etc/pelias/pelias.json:ro" \
  pelias/schema:latest \
  ./bin/create_index

echo "==> Step 3: Importing Nigeria OSM Data into Pelias (Lagos & Nigeria streets)..."
docker run --rm \
  --network openmapx_pelias_openmapx_net \
  -v "${SCRIPT_DIR}/pelias.json:/etc/pelias/pelias.json:ro" \
  -v "${SCRIPT_DIR}/data/osm:/data/osm:ro" \
  pelias/openstreetmap:latest

echo "==> Step 4: Starting all OpenMapX services (Pelias API, Interpolation, Valhalla, TileServer, Gateway)..."
docker compose up -d

echo "==> OpenMapX stack is up and running!"
echo "    Gateway URL:      http://localhost:8000"
echo "    Geocoding API:    http://localhost:8000/v1/search?text=Oyebola+Tiamiyu"
echo "    Autocomplete:     http://localhost:8000/v1/autocomplete?text=Admiralty"
echo "    Reverse Geocode:  http://localhost:8000/v1/reverse?point.lat=6.5815&point.lon=3.2155"
echo "    Rider Routing:    http://localhost:8000/v1/route"

