# Data and methods

## Observation windows

The study rectangle spans 23.75–24.05° E and 38.00–38.30° N. The main Earth Engine workflow filters Sentinel-2 scenes to less than 20% scene cloud cover and retains SCL classes 4–7 before taking band medians. Pre-fire imagery covers 15 July–10 August 2024. The post-fire and two follow-up windows cover 15 August–10 September in 2024, 2025 and 2026. Dates here include the last day.

B8 is averaged onto the 20 m B12 grid for burn mapping. Water is excluded where SCL class 6 accounts for at least half of valid observations in either period. The original classification retains eight-connected patches of 25 or more cells. The recovery comparison uses 10 m NDVI and a separate valid mask. The matched control uses pre-fire NDVI strata with 0.05-wide bins.

## Data dictionary

- 07 CSV records the valid area and shares reaching 50% NDVI recovery for each minimum loss threshold. Fig04 CSV contains rounded means.
- 08 CSV includes the original baseline and four scenarios. Projected grid area is cell count × 0.0004 km². The uncorrected 107.0884 km² baseline and the 107.00 km² scale-corrected map estimate use different area conventions.
- A and B use period medians. C and D use 2 and 17 August 2024 with pixel masking, without the 20% scene filter. A and C use dNBR. B and D use RBR.
- NBR = (B8 − B12) / (B8 + B12). dNBR = pre-fire NBR − post-fire NBR. RBR = dNBR / (pre-fire NBR + 1.001). At positive pre-fire NBR, RBR requires a larger absolute drop to reach the same numerical threshold.
- Classes 1–4 correspond to low, moderate-low, moderate-high and high. dNBR uses strict lower bounds of 0.10, 0.27, 0.44 and 0.66. RBR includes each lower bound and excludes values above 1.30. Code 0 is unclassified within the fixed denominator. Code 255 is NoData.
- The four EPSG:32634 GeoTIFFs use scenario A cells in classes 1–4 as the common footprint. This removed 141,469 shared exterior zeros from each export while retaining genuine unclassified cells in B, C and D. The 12,162 baseline cells excluded by common coverage include 8,723 originally high cells. Compare A–D on the common footprint only.
- Transitions are comparisons of classifications at identical coordinates. A→B and C→D change the index. A→C and B→D change temporal sampling. They are not ecological changes over time.

## Reading

- [Arianoutsou et al. (2024)](https://doi.org/10.3390/fire7120467) on Attica’s fire history.
- [De Luca et al. (2022)](https://doi.org/10.1080/15481603.2022.2128251) on optical mapping and agricultural confounding.
- [Zabeo et al. (2025)](https://doi.org/10.1016/j.ecoinf.2025.103508) on Mediterranean recovery time series.
- [Castro-Melgar et al. (2026)](https://doi.org/10.3390/land15020333) on the 2024 Greek fire season.
