# Savi Self-Hosted OpenMapX Deployment Guide

This guide details how to self-host **OpenMapX** (`openmapx.org`), an open-source mapping, geocoding, and routing infrastructure stack for **Savi** tailored for Nigeria (Lagos focus).

## Why OpenMapX for Savi?
1. **Unmatched Street Precision in Lagos**: Built on **Pelias** (using `libpostal` address parsing + Elasticsearch), specifically indexed on Nigeria OpenStreetMap road networks. Correctly identifies residential streets, intersections, and landmarks that commercial maps or vanilla Nominatim frequently misplace.
2. **Zero Commercial API Bills & No Rate Limits**: Eliminates Google Maps / Mapbox per-search and per-tile API costs.
3. **Low-Latency Rider Routing**: Built-in **Valhalla** engine provides instant motorcycle and car turn-by-turn routing and delivery ETA matrix calculations for Savi dispatch riders.
4. **Data Privacy**: Customer locations and dispatch rider traces remain strictly on your private infrastructure.

---

## 1. System Requirements

For Staging or Production on a cloud VPS (e.g., Ubuntu 22.04 / 24.04 LTS):
- **CPU**: 2 to 4 vCPUs (4 recommended for fast initial indexing)
- **RAM**: 8 GB minimum (Elasticsearch 2GB heap + Pelias + Valhalla)
- **Disk**: 40 GB+ NVMe/SSD (Nigeria OSM `.pbf` is ~150MB compressed, index consumes ~10-15GB)
- **Docker**: Docker Engine 24+ and Docker Compose v2+

---

## 2. Quickstart Deployment

### Step A: Download Nigeria Geospatial Extract
Run the automated downloader from this directory:
```bash
cd deploy/openmapx
chmod +x *.sh
./download-nigeria-data.sh
```
This fetches `nigeria-latest.osm.pbf` directly from Geofabrik.

### Step B: Build Elasticsearch Index & Start Stack
```bash
./build-indexes.sh
```
This script:
1. Starts the single-node Elasticsearch container.
2. Creates the Pelias indices with customized fuzzy tokenizers and address analyzers.
3. Ingests all Nigeria roads, streets, bus stops, junctions, and buildings from the OSM file.
4. Boots the unified Nginx gateway on port `8000`.

---

## 3. Verified API Endpoints

Once running, the gateway exposes standard Pelias and Valhalla endpoints on port `8000`:

| Capability | HTTP Method | Endpoint | Example Query |
| :--- | :--- | :--- | :--- |
| **Street Search** | `GET` | `/v1/search` | `http://localhost:8000/v1/search?text=Oyebola+Tiamiyu+Lagos` |
| **Live Autocomplete** | `GET` | `/v1/autocomplete` | `http://localhost:8000/v1/autocomplete?text=Admiralty+Way` |
| **Reverse Geocoding** | `GET` | `/v1/reverse` | `http://localhost:8000/v1/reverse?point.lat=6.5815&point.lon=3.2155` |
| **Dispatch Rider Routing**| `GET` / `POST`| `/v1/route` | Valhalla motorcycle or auto routing JSON |
| **Health Check** | `GET` | `/health` | `http://localhost:8000/health` |

### Testing with `curl`:
```bash
# Test address search
curl -s "http://localhost:8000/v1/search?text=Allen+Avenue+Ikeja" | jq .features[0].properties

# Test reverse geocoding
curl -s "http://localhost:8000/v1/reverse?point.lat=6.5815&point.lon=3.2155" | jq .features[0].properties
```

---

## 4. Connecting Savi Web Apps to OpenMapX

In `apps/customer/.env.local` or production environment variables:
```bash
NEXT_PUBLIC_OPENMAPX_URL=https://maps.yourdomain.com
# or locally:
NEXT_PUBLIC_OPENMAPX_URL=http://localhost:8000
```

When `NEXT_PUBLIC_OPENMAPX_URL` is configured:
1. `apps/customer` queries your self-hosted Pelias search engine first for millisecond-fast address completion.
2. If the self-hosted container is offline or during dev without Docker, Savi automatically falls back to the verified Lagos registry and external open providers without crashing.

---

## 5. Production SSL (Let's Encrypt / Certbot)

To expose OpenMapX publicly on a subdomain like `maps.yourdomain.com`:

```bash
# On your Ubuntu host, install Certbot
sudo apt update && sudo apt install -y certbot

# Obtain certificate
sudo certbot certonly --standalone -d maps.yourdomain.com

# Mount certificates into nginx.conf and expose port 443
```
Or point Cloudflare / your load balancer SSL termination to port `8000`.

