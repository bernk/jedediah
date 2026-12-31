# Jedediah Island geodata

Rasters: 4096 x 4096 px at 1 m, EPSG:32610 (UTM 10N), nodata -9999, metres. Vectors: GeoJSON, WGS84 lon/lat.

| File | Contents | Source |
|---|---|---|
| terrain_dtm_1m.tif | Bare-ground elevation | NRCan HRDEM Mosaic (lidar) |
| surface_dsm_1m.tif | Elevation including treetops | NRCan HRDEM Mosaic (lidar) |
| canopy_height_1m.tif | Surface minus terrain | Derived |
| land / water / segment / building / infrastructure .geojson | Coastlines, peaks, bays, trails, buildings, campsites | Overture Maps 2026-12-16.0 (mostly OpenStreetMap) |
| vegetation.geojson | Forest stands: species, age, height, density; clipped to the island | BC Vegetation Resources Inventory |

Caveats
- Open water and the seafloor are not covered. Lidar has spike/triangle artefacts over water: mask them out.
- Rasters were resampled from the national 1 m grid (EPSG:3979) to UTM.
- The OpenStreetMap coastline is coarser than the lidar; derive the shoreline from the terrain.

Attribution: OpenStreetMap data is ODbL (credit "© OpenStreetMap contributors"; share-alike can apply to derived databases). NRCan and BC data are published by those governments; confirm the current licence text before release.
