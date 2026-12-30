# GeoRecovery · Mapping wildfire recovery in Attica, Greece

**Shiming Gao** · Sentinel-2 · Google Earth Engine · QGIS · Python

How much vegetation greenness returned after the August 2024 Varnavas fire? Across 101.01 km² with sufficient initial NDVI loss, the share of land that regained at least half of that loss rose from **11.76% in 2025 to 45.69% in 2026**.

[Portfolio · 5 pages](Portfolio.pdf) · [Technical report · 13 pages](Report.pdf) · [Burn perimeter comparison](maps/Map01_Patch_Review.pdf) · [Four-map comparison](maps/Map06_Severity_Sensitivity_OSM.pdf) · [Python checks](analysis/verify.py)

![Burn severity across Attica with class areas and thresholds](assets/Map03.jpg)

## How well did the mapped perimeter agree with Copernicus?

The original dNBR classification mapped **107.00 km²** after removing connected patches smaller than one hectare. I compared the result with [Copernicus EMS activation EMSR746](https://mapping.emergency.copernicus.eu/activations/EMSR746/) on a 20 m grid. Within shared coverage, 254,831 of 272,316 cells in the union overlapped, giving **93.58% intersection over union**. This measures perimeter agreement. Field severity remains unverified.

![Spatial comparison with the Copernicus perimeter and isolated patches](assets/Map01.jpg)

Twenty patches outside reference coverage (0.3304 km²) were excluded from scoring. Three patches inside coverage (3.8 ha) remained in the comparison as Sentinel-2-only detections. Imagery alone could not establish their cause.

## Why did the high-severity estimate change?

[Castro-Melgar et al. (2026), Table 5](https://doi.org/10.3390/land15020333) reported 106.77 km² burned but only 0.65% high severity. My original dNBR map put 23.53% in that class. I tested two indices and two image selections on **255,559 common cells** within the original footprint.

| 2024 imagery | dNBR high | RBR high | Difference (RBR − dNBR) |
|---|---:|---:|---:|
| Period medians | 21.24% | 0.33% | −20.91 pp |
| 2 and 17 August | 21.53% | 0.27% | −21.26 pp |

With median composites, 53,453 of 54,277 high dNBR cells fell into the moderate-high RBR class. Changing the dates, cloud filtering and compositing together affected the high share by less than 0.30 percentage points for each index. The test holds the 20 m grid and comparison area fixed. The paper used a 10 m grid and its own footprint.

The original 23.53% falls to 21.24% when the comparison is restricted to common coverage. On that same footprint, the RBR rules reduce the share to 0.33%. The experiment tests sensitivity to classification choices. It cannot determine which map better represents field damage. Recovery by severity still uses the original dNBR groups. See [report pages 11–13](Report.pdf#page=11) and [portfolio page 5](Portfolio.pdf#page=5).

[Class distribution](maps/Fig07_Severity_Sensitivity.pdf) · [Scenario statistics](data/08_dNBR_RBR_Comparison.csv) · [Cell transitions](data/Map06/Transitions.csv)

## How much greenness returned?

![Recovery classes in 2025 and 2026](assets/recovery.webp)

For each valid 10 m cell, recovery equals 100 × (annual NDVI − post-fire NDVI) / (pre-fire NDVI − post-fire NDVI). The main analysis requires an initial loss above 0.05. Across four [loss thresholds](data/07_Sensitivity_Analysis.csv), the increase in the area share reaching 50% recovery ranged from 32.81 to 35.37 percentage points. The eligible area changes with the threshold.

The [matched comparison](data/Fig04_Burned_Control_NDVI.csv) also showed greening in unburned areas. Matching by initial NDVI does not account for every difference in rainfall or management. NDVI measures greenness, not species composition or canopy structure.

## Explore and verify

1. Download and extract this repository. Open **index.html** in a browser to compare maps offline.
2. With Python 3 and Pillow installed, run the commands below from the repository root. The script checks raster alignment, masks, category counts and all 100 entries in the four transition tables.
3. For the primary analysis, open [earth_engine.js](analysis/earth_engine.js) in the Earth Engine Code Editor with an authorised project. Review Drive exports before starting tasks.

~~~sh
python -m pip install Pillow
python analysis/verify.py
~~~

The main script handles the original mapping and recovery workflow. The separate sensitivity experiment is supplied as processed [GeoTIFFs](data/Map06/Data) and CSVs. The local checks start from these outputs and do not regenerate the satellite composites. [Methods and data notes](analysis/METHODS.md)

## Sources

[Sentinel-2 SR Harmonized](https://developers.google.com/earth-engine/datasets/catalog/COPERNICUS_S2_SR_HARMONIZED) via Google Earth Engine · Copernicus EMS © European Union 2024, EMSR746 AOI01 DEL MONIT02 v1, reprojected and rasterised · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [GeoNames](https://www.geonames.org/) (CC BY 4.0).
