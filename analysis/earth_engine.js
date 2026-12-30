print('Welcome to GeoRecovery');

Map.setCenter(23.90, 38.15, 11);

var roi = ee.Geometry.Rectangle([
  23.75, 38.00,
  24.05, 38.30
]);

Map.addLayer(roi, {color: 'red'}, 'Study Area');

Map.centerObject(roi, 10);

var sentinel2 = ee.ImageCollection(
  'COPERNICUS/S2_SR_HARMONIZED'
);

var images = sentinel2.filterBounds(roi);

print('Dataset:', 'COPERNICUS/S2_SR_HARMONIZED');

var preFire = images.filterDate(
  '2024-07-15', '2024-08-11'
);

var postFire = images.filterDate(
  '2024-08-15', '2024-09-11'
);

print('Pre-fire image count:', preFire.size());

print('Post-fire image count:', postFire.size());

var preFireFiltered = preFire.filter(
  ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20)
);

var postFireFiltered = postFire.filter(
  ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20)
);

print('Pre-fire filtered count:',
      preFireFiltered.size());

print('Post-fire filtered count:',
      postFireFiltered.size());

function maskClouds(image) {
  var scl = image.select('SCL');
  var mask = scl.eq(4)
    .or(scl.eq(5))
    .or(scl.eq(6))
    .or(scl.eq(7));
  return image.updateMask(mask);

}
var preFireMasked = preFireFiltered.map(maskClouds);

var postFireMasked = postFireFiltered.map(maskClouds);

print('Pre-fire masked images:', preFireMasked.size());

print('Post-fire masked images:', postFireMasked.size());

var preFireComposite = preFireMasked
  .median()
  .clip(roi);

var postFireComposite = postFireMasked
  .median()
  .clip(roi);

var trueColor = {
  bands: ['B4', 'B3', 'B2'],
  min: 0,
  max: 3000,
  gamma: 1.2
};

Map.addLayer(
  preFireComposite,
  trueColor,
  'Pre-fire True Color'
);

Map.addLayer(
  postFireComposite,
  trueColor,
  'Post-fire True Color'
);

var ndviBefore = preFireComposite
  .normalizedDifference(['B8', 'B4'])
  .rename('NDVI');

var ndviAfter = postFireComposite
  .normalizedDifference(['B8', 'B4'])
  .rename('NDVI');

var ndviVis = {
  min: -0.2,
  max: 0.8,
  palette: [
    '2166ac',
    'd9d9d9',
    'f6e8a4',
    'a6d96a',
    '4dac26',
    '006837'
  ]
};

Map.addLayer(
  ndviBefore,
  ndviVis,
  'Pre-fire NDVI',
  false
);

Map.addLayer(
  ndviAfter,
  ndviVis,
  'Post-fire NDVI',
  false
);

var dNDVI = ndviAfter
  .subtract(ndviBefore)
  .rename('dNDVI');

var dNDVIVis = {
  min: -0.6,
  max: 0.6,
  palette: [
    'a50026',
    'd73027',
    'f46d43',
    'fee08b',
    'ffffff',
    'd9ef8b',
    'a6d96a',
    '1a9850',
    '006837'
  ]
};

Map.addLayer(
  dNDVI,
  dNDVIVis,
  'dNDVI - Vegetation Change',
  true
);

var nbrBefore = preFireComposite
  .normalizedDifference(['B8', 'B12'])
  .rename('NBR');

var nbrAfter = postFireComposite
  .normalizedDifference(['B8', 'B12'])
  .rename('NBR');

var nbrVis = {
  min: -0.5,
  max: 0.8,
  palette: [
    '7f0000',
    'd73027',
    'fc8d59',
    'fee08b',
    'ffffbf',
    'd9ef8b',
    '91cf60',
    '1a9850',
    '006837'
  ]
};

Map.addLayer(
  nbrBefore,
  nbrVis,
  'Pre-fire NBR',
  false
);

Map.addLayer(
  nbrAfter,
  nbrVis,
  'Post-fire NBR',
  false
);

var dNBR = nbrBefore
  .subtract(nbrAfter)
  .rename('dNBR');

var dNBRVis = {
  min: -0.2,
  max: 1.0,
  palette: [
    '006837',
    'ffffff',
    'ffffb2',
    'fed976',
    'fd8d3c',
    'e31a1c',
    '800026'
  ]
};

Map.addLayer(
  dNBR,
  dNBRVis,
  'dNBR - Burn Severity',
  true
);

function identifyWater(image) {
  return image.select('SCL')
    .eq(6)
    .rename('water');

}
var preWater = preFireMasked
  .map(identifyWater)
  .mean()
  .clip(roi);

var postWater = postFireMasked
  .map(identifyWater)
  .mean()
  .clip(roi);

var waterMask = preWater.gte(0.5)
  .or(postWater.gte(0.5));

var landMask = waterMask.not();

var dNBRLand = dNBR
  .updateMask(landMask)
  .rename('dNBR');

Map.addLayer(
  waterMask.selfMask(),
  {palette: ['0066ff']},
  'Water Mask',
  false
);

Map.addLayer(
  dNBRLand,
  dNBRVis,
  'dNBR - Land Only',
  true
);

var grid20 = ee.Image(preFireFiltered.first())
  .select('B12')
  .projection();

print('20m projection:', grid20);

print('Pixel size:', grid20.nominalScale());

function prepare20m(image) {
  var nir20 = image.select('B8')
    .reduceResolution({
      reducer: ee.Reducer.mean(),
      maxPixels: 64
    })
    .reproject(grid20);
  var swir20 = image.select('B12')
    .reproject(grid20);
  return nir20.addBands(swir20)
    .clip(roi);

}
var pre20 = preFireMasked
  .map(prepare20m)
  .median()
  .setDefaultProjection(grid20);

var post20 = postFireMasked
  .map(prepare20m)
  .median()
  .setDefaultProjection(grid20);

var nbrPre20 = pre20
  .normalizedDifference(['B8', 'B12']);

var nbrPost20 = post20
  .normalizedDifference(['B8', 'B12']);

var dNBR20 = nbrPre20
  .subtract(nbrPost20)
  .updateMask(landMask)
  .rename('dNBR')
  .setDefaultProjection(grid20);

Map.addLayer(
  dNBR20,
  dNBRVis,
  'dNBR - 20m',
  false
);

var severity = dNBR20.gt(0.10)
  .add(dNBR20.gt(0.27))
  .add(dNBR20.gt(0.44))
  .add(dNBR20.gt(0.66))
  .rename('severity')
  .toByte();

var severityVis = {
  min: 0,
  max: 4,
  palette: [
    'e5e5e5',
    'ffff66',
    'ffad33',
    'ff4d00',
    '990000'
  ]
};

Map.addLayer(
  severity,
  severityVis,
  'Burn Severity Classification',
  false
);

var pixelArea = ee.Image.pixelArea()
  .divide(1000000);

var areaBands = ee.Image.cat([
  pixelArea.updateMask(severity.eq(1))
    .rename('Low'),
  pixelArea.updateMask(severity.eq(2))
    .rename('Moderate_Low'),
  pixelArea.updateMask(severity.eq(3))
    .rename('Moderate_High'),
  pixelArea.updateMask(severity.eq(4))
    .rename('High'),
  pixelArea.updateMask(severity.gt(0))
    .rename('Total_Burned_Area')
]);

var areaStats = areaBands.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: roi,
  crs: grid20,
  scale: 20,
  maxPixels: 1e9,
  tileScale: 4
});

print('Burned Area Statistics (km²):', areaStats);

print(
  'Total Burned Area (km²):',
  areaStats.get('Total_Burned_Area')
);

var burnedMask = severity.gt(0);

var burnedOnly = severity.updateMask(burnedMask);

var burnedVis = {
  min: 1,
  max: 4,
  palette: [
    'ffff66',
    'ffad33',
    'ff4d00',
    '990000'
  ]
};

Map.addLayer(
  burnedOnly,
  burnedVis,
  'Burned Areas Only',
  true
);

var burnedBinary = severity.gt(0)
  .selfMask()
  .toByte()
  .reproject(grid20);

var connectedPixels = burnedBinary
  .connectedPixelCount(100, true)
  .reproject(grid20);

var smallPatches = connectedPixels
  .lt(25)
  .selfMask();

var largePatches = connectedPixels
  .gte(25)
  .selfMask();

Map.addLayer(
  smallPatches,
  {palette: ['ff00ff']},
  'Small Patches < 1ha',
  false
);

var severityFiltered = severity
  .updateMask(largePatches);

Map.addLayer(
  severityFiltered,
  burnedVis,
  'Filtered Burned Areas',
  true
);

var smallArea = pixelArea
  .updateMask(smallPatches)
  .reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: roi,
    crs: grid20,
    scale: 20,
    maxPixels: 1e9,
    tileScale: 4
  });

var filteredArea = pixelArea
  .updateMask(largePatches)
  .reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: roi,
    crs: grid20,
    scale: 20,
    maxPixels: 1e9,
    tileScale: 4
  });

var originalArea = ee.Number(
  areaStats.get('Total_Burned_Area')
);

var newArea = ee.Number(
  filteredArea.get('area')
);

var referenceArea = 104.138;

var relativeDifference = newArea
  .subtract(referenceArea)
  .divide(referenceArea)
  .multiply(100);

print('Original Area (km²):', originalArea);

print('Small Patch Area (km²):',
      smallArea.get('area'));

print('Filtered Area (km²):', newArea);

print('Relative Difference (%):',
      relativeDifference);

Export.image.toDrive({
  image: severityFiltered.toByte(),
  description: 'GeoRecovery_Burn_Severity_2024',
  folder: 'GeoRecovery',
  fileNamePrefix: 'Burn_Severity_Filtered_2024',
  region: roi,
  crs: grid20.crs().getInfo(),
  crsTransform: grid20.getInfo().transform,
  maxPixels: 1e9,
  fileFormat: 'GeoTIFF'
});

var images2025 = images
  .filterDate('2025-08-15', '2025-09-11')
  .filter(
    ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20)
  );

var images2026 = images
  .filterDate('2026-08-15', '2026-09-11')
  .filter(
    ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20)
  );

print('2025 Image Count:', images2025.size());

print('2026 Image Count:', images2026.size());

var masked2025 = images2025.map(maskClouds);

var masked2026 = images2026.map(maskClouds);

var composite2025 = masked2025
  .median()
  .clip(roi);

var composite2026 = masked2026
  .median()
  .clip(roi);

Map.addLayer(
  composite2025,
  trueColor,
  '2025 True Color',
  false
);

Map.addLayer(
  composite2026,
  trueColor,
  '2026 True Color',
  false
);

var ndvi2025 = composite2025
  .normalizedDifference(['B8', 'B4'])
  .rename('NDVI');

var ndvi2026 = composite2026
  .normalizedDifference(['B8', 'B4'])
  .rename('NDVI');

Map.addLayer(
  ndvi2025,
  ndviVis,
  '2025 NDVI',
  false
);

Map.addLayer(
  ndvi2026,
  ndviVis,
  '2026 NDVI',
  false
);

var recoveryMask = severityFiltered.gt(0);

var ndviStack = ee.Image.cat([
  ndviBefore.rename('NDVI_Pre2024'),
  ndviAfter.rename('NDVI_Post2024'),
  ndvi2025.rename('NDVI_2025'),
  ndvi2026.rename('NDVI_2026')
]);

var commonMask = ndviStack.mask()
  .reduce(ee.Reducer.min());

var ndviBurned = ndviStack
  .updateMask(recoveryMask)
  .updateMask(commonMask);

var grid10 = ee.Image(preFireFiltered.first())
  .select('B4')
  .projection();

var meanNDVI = ndviBurned.reduceRegion({
  reducer: ee.Reducer.mean(),
  geometry: roi,
  crs: grid10,
  scale: 10,
  maxPixels: 1e9,
  tileScale: 4
});

print('Mean NDVI Statistics:', meanNDVI);

var validArea = ee.Image.pixelArea()
  .divide(1000000)
  .updateMask(recoveryMask)
  .updateMask(commonMask)
  .reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: roi,
    crs: grid10,
    scale: 10,
    maxPixels: 1e9,
    tileScale: 4
  });

print('Valid Analysis Area (km²):', validArea);

var meanPre = ee.Number(
  meanNDVI.get('NDVI_Pre2024')
);

var meanPost = ee.Number(
  meanNDVI.get('NDVI_Post2024')
);

var mean2025 = ee.Number(
  meanNDVI.get('NDVI_2025')
);

var mean2026 = ee.Number(
  meanNDVI.get('NDVI_2026')
);

var vegetationLoss = meanPre.subtract(meanPost);

var gain2025 = mean2025.subtract(meanPost);

var gain2026 = mean2026.subtract(meanPost);

var recovery2025 = ee.Algorithms.If(
  vegetationLoss.gt(0.01),
  gain2025.divide(vegetationLoss).multiply(100),
  null
);

var recovery2026 = ee.Algorithms.If(
  vegetationLoss.gt(0.01),
  gain2026.divide(vegetationLoss).multiply(100),
  null
);

print('===== VEGETATION RECOVERY =====');

print('Pre-fire NDVI (2024):', meanPre);

print('Post-fire NDVI (2024):', meanPost);

print('NDVI (2025):', mean2025);

print('NDVI (2026):', mean2026);

print('Initial NDVI Loss:', vegetationLoss);

print('Recovery Rate 2025 (%):', recovery2025);

print('Recovery Rate 2026 (%):', recovery2026);

var severityLevels = ee.List.sequence(1, 4);

var severityNames = ee.List([
  'Low',
  'Moderate-Low',
  'Moderate-High',
  'High'
]);

var severityNDVI = ee.FeatureCollection(
  severityLevels.map(function(level) {
    level = ee.Number(level);
    var classMask = severityFiltered.eq(level);
    var stats = ndviBurned
      .updateMask(classMask)
      .reduceRegion({
        reducer: ee.Reducer.mean(),
        geometry: roi,
        crs: grid10,
        scale: 10,
        maxPixels: 1e9,
        tileScale: 4
      });
    return ee.Feature(null, {
      Severity_ID: level,
      Severity: severityNames.get(
        level.subtract(1)
      ),
      Pre_2024: stats.get('NDVI_Pre2024'),
      Post_2024: stats.get('NDVI_Post2024'),
      NDVI_2025: stats.get('NDVI_2025'),
      NDVI_2026: stats.get('NDVI_2026')
    });
  })
);

print('NDVI by Burn Severity:', severityNDVI);

severityNDVI.sort('Severity_ID').evaluate(
  function(result, error) {
    if (error) {
      print('Chart error:', error);
      return;
    }
    var features = result.features;
    var low = features[0].properties;
    var moderateLow = features[1].properties;
    var moderateHigh = features[2].properties;
    var high = features[3].properties;
    var dataTable = [
      [
        'Period',
        'Low',
        'Moderate-Low',
        'Moderate-High',
        'High'
      ],
      [
        'Pre-fire 2024',
        low.Pre_2024,
        moderateLow.Pre_2024,
        moderateHigh.Pre_2024,
        high.Pre_2024
      ],
      [
        'Post-fire 2024',
        low.Post_2024,
        moderateLow.Post_2024,
        moderateHigh.Post_2024,
        high.Post_2024
      ],
      [
        '2025',
        low.NDVI_2025,
        moderateLow.NDVI_2025,
        moderateHigh.NDVI_2025,
        high.NDVI_2025
      ],
      [
        '2026',
        low.NDVI_2026,
        moderateLow.NDVI_2026,
        moderateHigh.NDVI_2026,
        high.NDVI_2026
      ]
    ];
    var recoveryChart = ui.Chart(dataTable)
      .setChartType('LineChart')
      .setOptions({
        title:
          'Vegetation Recovery by Burn Severity (2024-2026)',
        titleTextStyle: {
          fontSize: 16,
          bold: true
        },
        hAxis: {
          title: 'Observation Period',
          textStyle: {
            fontSize: 12
          }
        },
        vAxis: {
          title: 'Mean NDVI',
          viewWindow: {
            min: 0,
            max: 0.7
          },
          gridlines: {
            count: 8,
            color: '#E5E5E5'
          }
        },
        colors: [
          '#2E8B57',
          '#E6B422',
          '#EF7C24',
          '#C0392B'
        ],
        lineWidth: 3,
        pointSize: 7,
        legend: {
          position: 'bottom'
        },
        backgroundColor: '#FFFFFF'
      });
    print(recoveryChart);
  }
);

var recoveryBySeverity = severityNDVI.map(
  function(feature) {
    var pre = ee.Number(
      feature.get('Pre_2024')
    );
    var post = ee.Number(
      feature.get('Post_2024')
    );
    var year2025 = ee.Number(
      feature.get('NDVI_2025')
    );
    var year2026 = ee.Number(
      feature.get('NDVI_2026')
    );
    var loss = pre.subtract(post);
    var gain25 = year2025.subtract(post);
    var gain26 = year2026.subtract(post);
    var rate25 = ee.Algorithms.If(
      loss.gt(0.01),
      gain25.divide(loss).multiply(100),
      null
    );
    var rate26 = ee.Algorithms.If(
      loss.gt(0.01),
      gain26.divide(loss).multiply(100),
      null
    );
    return feature.set({
      'Initial_Loss': loss,
      'Gain_2025': gain25,
      'Gain_2026': gain26,
      'Recovery_2025': rate25,
      'Recovery_2026': rate26
    });
  }
);

print(
  'Recovery Rate by Burn Severity:',
  recoveryBySeverity
);

print(
  'Severity Groups:',
  recoveryBySeverity.sort('Severity_ID')
    .aggregate_array('Severity')
);

print(
  'Recovery 2025 (%):',
  recoveryBySeverity.sort('Severity_ID')
    .aggregate_array('Recovery_2025')
);

print(
  'Recovery 2026 (%):',
  recoveryBySeverity.sort('Severity_ID')
    .aggregate_array('Recovery_2026')
);

recoveryBySeverity.sort('Severity_ID').evaluate(
  function(result, error) {
    if (error) {
      print('Chart error:', error);
      return;
    }
    var features = result.features;
    var dataTable = [
      ['Burn Severity', '2025', '2026']
    ];
    features.forEach(function(feature) {
      var p = feature.properties;
      dataTable.push([
        p.Severity,
        p.Recovery_2025,
        p.Recovery_2026
      ]);
    });
    var recoveryBarChart = ui.Chart(dataTable)
      .setChartType('ColumnChart')
      .setOptions({
        title:
          'Vegetation Recovery Rate by Burn Severity',
        titleTextStyle: {
          fontSize: 16,
          bold: true
        },
        hAxis: {
          title: 'Burn Severity',
          textStyle: {
            fontSize: 12
          }
        },
        vAxis: {
          title: 'Recovery Rate (%)',
          viewWindow: {
            min: 0,
            max: 100
          },
          ticks: [
            0, 10, 20, 30, 40,
            50, 60, 70, 80, 90, 100
          ],
          gridlines: {
            color: '#E5E5E5'
          }
        },
        colors: [
          '#86B6D8',
          '#26734D'
        ],
        bar: {
          groupWidth: '60%'
        },
        isStacked: false,
        legend: {
          position: 'bottom',
          textStyle: {
            fontSize: 12
          }
        },
        backgroundColor: '#FFFFFF'
      });
    print(recoveryBarChart);
  }
);

var preNDVIMap = ndviBurned.select(
  'NDVI_Pre2024'
);

var postNDVIMap = ndviBurned.select(
  'NDVI_Post2024'
);

var ndviMap2025 = ndviBurned.select(
  'NDVI_2025'
);

var ndviMap2026 = ndviBurned.select(
  'NDVI_2026'
);

var lossMap = preNDVIMap
  .subtract(postNDVIMap)
  .rename('NDVI_Loss');

var validRecoveryMask = lossMap.gt(0.05);

var recoveryMap2025 = ndviMap2025
  .subtract(postNDVIMap)
  .divide(lossMap.updateMask(validRecoveryMask))
  .multiply(100)
  .rename('Recovery_2025');

var recoveryMap2026 = ndviMap2026
  .subtract(postNDVIMap)
  .divide(lossMap.updateMask(validRecoveryMask))
  .multiply(100)
  .rename('Recovery_2026');

var recoveryVis = {
  min: 0,
  max: 100,
  palette: [
    'A50026',
    'F46D43',
    'FEE08B',
    'D9EF8B',
    '66BD63',
    '006837'
  ]
};

Map.addLayer(
  recoveryMap2025,
  recoveryVis,
  '2025 Vegetation Recovery (%)',
  false
);

Map.addLayer(
  recoveryMap2026,
  recoveryVis,
  '2026 Vegetation Recovery (%)',
  true
);

function classifyRecovery(image) {
  var classified = image.multiply(0).add(1)
    .where(image.gt(0), 2)
    .where(image.gte(25), 3)
    .where(image.gte(50), 4)
    .where(image.gte(75), 5)
    .where(image.gte(100), 6)
    .rename('Recovery_Class')
    .toByte();
  return classified;

}
var recoveryClass2025 =
  classifyRecovery(recoveryMap2025);

var recoveryClass2026 =
  classifyRecovery(recoveryMap2026);

var recoveryClassVis = {
  min: 1,
  max: 6,
  palette: [
    'A50026',
    'F46D43',
    'FEE08B',
    'D9EF8B',
    '66BD63',
    '006837'
  ]
};

Map.addLayer(
  recoveryClass2025,
  recoveryClassVis,
  '2025 Recovery Classification',
  false
);

Map.addLayer(
  recoveryClass2026,
  recoveryClassVis,
  '2026 Recovery Classification',
  false
);

function recoveryAreaBands(classImage, year) {
  var bands = [];
  for (var i = 1; i <= 6; i++) {
    var areaBand = pixelArea
      .multiply(classImage.eq(i))
      .rename('Y' + year + '_Class_' + i);
    bands.push(areaBand);
  }
  return ee.Image.cat(bands);

}
var recoveryValidArea = pixelArea
  .updateMask(validRecoveryMask)
  .rename('Valid_Recovery_Area');

var recoveryExcludedArea = pixelArea
  .updateMask(lossMap.lte(0.05))
  .rename('Excluded_Area');

var recoveryAreaImage = ee.Image.cat([
  recoveryAreaBands(recoveryClass2025, '2025'),
  recoveryAreaBands(recoveryClass2026, '2026'),
  recoveryValidArea,
  recoveryExcludedArea
]);

var recoveryAreaStats = recoveryAreaImage
  .reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: roi,
    crs: grid10,
    scale: 10,
    maxPixels: 1e9,
    tileScale: 4
  });

print(
  '===== RECOVERY AREA STATISTICS ====='
);

print(
  'Recovery Area Statistics (km²):',
  recoveryAreaStats
);

print(
  'Valid Recovery Area (km²):',
  recoveryAreaStats.get(
    'Valid_Recovery_Area'
  )
);

print(
  'Excluded Area (km²):',
  recoveryAreaStats.get(
    'Excluded_Area'
  )
);

recoveryAreaStats.evaluate(function(stats, error) {
  if (error) {
    print('Chart error:', error);
    return;
  }
  var total = stats.Valid_Recovery_Area;
  function percentage(year, level) {
    return stats[
      'Y' + year + '_Class_' + level
    ] / total * 100;
  }
  var dataTable = [
    [
      'Year',
      'No Recovery',
      'Low Recovery',
      'Moderate Recovery',
      'Good Recovery',
      'Near Baseline',
      'Baseline Reached or Exceeded'
    ],
    [
      '2025',
      percentage(2025, 1),
      percentage(2025, 2),
      percentage(2025, 3),
      percentage(2025, 4),
      percentage(2025, 5),
      percentage(2025, 6)
    ],
    [
      '2026',
      percentage(2026, 1),
      percentage(2026, 2),
      percentage(2026, 3),
      percentage(2026, 4),
      percentage(2026, 5),
      percentage(2026, 6)
    ]
  ];
  var distributionChart = ui.Chart(dataTable)
    .setChartType('ColumnChart')
    .setOptions({
      title:
        'Distribution of Vegetation Recovery Classes',
      titleTextStyle: {
        fontSize: 16,
        bold: true
      },
      isStacked: true,
      hAxis: {
        title: 'Observation Year'
      },
      vAxis: {
        title: 'Area Percentage (%)',
        viewWindow: {
          min: 0,
          max: 100
        },
        ticks: [
          0, 10, 20, 30, 40,
          50, 60, 70, 80, 90, 100
        ],
        gridlines: {
          color: '#E5E5E5'
        }
      },
      colors: [
        '#A50026',
        '#F46D43',
        '#FEE08B',
        '#D9EF8B',
        '#66BD63',
        '#006837'
      ],
      bar: {
        groupWidth: '50%'
      },
      legend: {
        position: 'right',
        textStyle: {
          fontSize: 12
        }
      },
      backgroundColor: '#FFFFFF'
    });
  print(distributionChart);

});

var recoveryChange = recoveryMap2026
  .subtract(recoveryMap2025)
  .rename('Recovery_Change');

var recoveryChangeVis = {
  min: -50,
  max: 50,
  palette: [
    'A50026',
    'F46D43',
    'FEE08B',
    'F7F7F7',
    'D9EF8B',
    '66BD63',
    '006837'
  ]
};

Map.addLayer(
  recoveryChange,
  recoveryChangeVis,
  'Recovery Change 2025-2026 (pp)',
  true
);

var changeClass = recoveryChange
  .multiply(0)
  .add(1)
  .where(recoveryChange.gte(-25), 2)
  .where(recoveryChange.gte(-5), 3)
  .where(recoveryChange.gt(5), 4)
  .where(recoveryChange.gt(25), 5)
  .rename('Change_Class')
  .toByte();

var changeClassVis = {
  min: 1,
  max: 5,
  palette: [
    'A50026',
    'F46D43',
    'D9D9D9',
    '91CF60',
    '006837'
  ]
};

Map.addLayer(
  changeClass,
  changeClassVis,
  'Recovery Change Classification',
  false
);

var changeAreaImage = ee.Image.cat([
  pixelArea.multiply(changeClass.eq(1))
    .rename('Strong_Decline'),
  pixelArea.multiply(changeClass.eq(2))
    .rename('Decline'),
  pixelArea.multiply(changeClass.eq(3))
    .rename('Stable'),
  pixelArea.multiply(changeClass.eq(4))
    .rename('Improvement'),
  pixelArea.multiply(changeClass.eq(5))
    .rename('Strong_Improvement')
]);

var changeAreaStats = changeAreaImage.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: roi,
  crs: grid10,
  scale: 10,
  maxPixels: 1e9,
  tileScale: 4
});

print(
  '===== RECOVERY CHANGE ANALYSIS ====='
);

print(
  'Recovery Change Area (km²):',
  changeAreaStats
);

var unburnedCandidate = dNBR20
  .abs()
  .lt(0.1);

var vegetationCandidate = ndviBefore
  .gte(0.2)
  .and(ndviBefore.lte(0.8));

var controlCandidate = unburnedCandidate
  .and(vegetationCandidate)
  .and(landMask)
  .updateMask(commonMask)
  .clip(roi)
  .selfMask()
  .rename('Control_Candidate');

Map.addLayer(
  controlCandidate,
  {palette: ['2196F3']},
  'Candidate Control Area',
  true,
  0.65
);

Map.addLayer(
  recoveryMask.selfMask(),
  {palette: ['E53935']},
  'Burned Area - Comparison',
  true,
  0.8
);

var controlCandidateArea = pixelArea
  .updateMask(controlCandidate)
  .reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: roi,
    crs: grid10,
    scale: 10,
    maxPixels: 1e9,
    tileScale: 4
  });

print(
  '===== CONTROL AREA ANALYSIS ====='
);

print(
  'Candidate Control Area (km²):',
  controlCandidateArea.get('area')
);

var matchingRange = ndviBefore
  .gte(0.20)
  .and(ndviBefore.lte(0.80));

var ndviStrata = ndviBefore
  .multiply(20)
  .floor()
  .min(15)
  .toInt()
  .rename('NDVI_Stratum');

var burnedForMatching = recoveryMask
  .updateMask(commonMask)
  .updateMask(matchingRange);

var controlForMatching = controlCandidate
  .updateMask(commonMask)
  .updateMask(matchingRange);

var burnedAreaBand = pixelArea
  .multiply(burnedForMatching.unmask(0))
  .rename('Burned_Area');

var controlAreaBand = pixelArea
  .multiply(controlForMatching.unmask(0))
  .rename('Control_Area');

var matchingImage = burnedAreaBand
  .addBands(controlAreaBand)
  .addBands(ndviStrata)
  .updateMask(matchingRange)
  .updateMask(commonMask);

var matchingStats = matchingImage.reduceRegion({
  reducer: ee.Reducer.sum()
    .repeat(2)
    .group({
      groupField: 2,
      groupName: 'Stratum'
    }),
  geometry: roi,
  crs: grid10,
  scale: 10,
  maxPixels: 1e9,
  tileScale: 4
});

print(
  '===== PRE-FIRE NDVI MATCHING ====='
);

print(
  'NDVI Matching Statistics:',
  matchingStats.get('groups')
);

var matchingGroups = ee.List(
  matchingStats.get('groups')
);

var matchingTable = ee.FeatureCollection(
  matchingGroups.map(function(item) {
    item = ee.Dictionary(item);
    var areas = ee.List(item.get('sum'));
    return ee.Feature(null, {
      Stratum: item.get('Stratum'),
      Burned_Area: areas.get(0),
      Control_Area: areas.get(1)
    });
  })
).sort('Stratum');

var totalBurnedMatch = ee.Number(
  matchingTable.aggregate_sum('Burned_Area')
);

var totalControlMatch = ee.Number(
  matchingTable.aggregate_sum('Control_Area')
);

var weightedTable = matchingTable.map(
  function(feature) {
    var burned = ee.Number(
      feature.get('Burned_Area')
    );
    var control = ee.Number(
      feature.get('Control_Area')
    );
    var burnedShare = burned.divide(
      totalBurnedMatch
    );
    var controlShare = control.divide(
      totalControlMatch
    );
    var weight = burnedShare.divide(
      controlShare
    );
    return feature.set({
      Burned_Share: burnedShare,
      Control_Share: controlShare,
      Weight: weight
    });
  }
).sort('Stratum');

var stratumIDs = weightedTable
  .aggregate_array('Stratum');

var matchingWeights = weightedTable
  .aggregate_array('Weight');

var controlWeightImage = ndviStrata
  .remap(
    stratumIDs,
    matchingWeights
  )
  .updateMask(controlForMatching)
  .rename('Control_Weight');

print(
  '===== STRATIFIED MATCHING ====='
);

print(
  'Matched Burned Area (km²):',
  totalBurnedMatch
);

print(
  'Candidate Control Area (km²):',
  totalControlMatch
);

print(
  'Matching Weights:',
  matchingWeights
);

var burnedWeights = pixelArea
  .updateMask(burnedForMatching);

var originalControlWeights = pixelArea
  .updateMask(controlForMatching);

var adjustedControlWeights = pixelArea
  .multiply(controlWeightImage);

var balanceImage = ee.Image.cat([
  ndviBefore.multiply(burnedWeights)
    .rename('Burned_Sum'),
  burnedWeights.rename('Burned_Weight'),
  ndviBefore.multiply(originalControlWeights)
    .rename('Control_Sum'),
  originalControlWeights.rename('Control_Weight'),
  ndviBefore.multiply(adjustedControlWeights)
    .rename('Adjusted_Sum'),
  adjustedControlWeights.rename('Adjusted_Weight')
]);

var balanceStats = balanceImage.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: roi,
  crs: grid10,
  scale: 10,
  maxPixels: 1e9,
  tileScale: 4
});

var burnedBaseline = ee.Number(
  balanceStats.get('Burned_Sum')
).divide(
  balanceStats.get('Burned_Weight')
);

var controlBeforeMatching = ee.Number(
  balanceStats.get('Control_Sum')
).divide(
  balanceStats.get('Control_Weight')
);

var controlAfterMatching = ee.Number(
  balanceStats.get('Adjusted_Sum')
).divide(
  balanceStats.get('Adjusted_Weight')
);

var differenceBefore = burnedBaseline
  .subtract(controlBeforeMatching)
  .abs();

var differenceAfter = burnedBaseline
  .subtract(controlAfterMatching)
  .abs();

print(
  '===== BALANCE CHECK ====='
);

print(
  'Burned Pre-fire NDVI:',
  burnedBaseline
);

print(
  'Control NDVI Before Matching:',
  controlBeforeMatching
);

print(
  'Control NDVI After Matching:',
  controlAfterMatching
);

print(
  'Difference Before Matching:',
  differenceBefore
);

print(
  'Difference After Matching:',
  differenceAfter
);

function createComparisonBands(image, period) {
  var burnedBand = image
    .multiply(burnedWeights)
    .rename('Burned_' + period);
  var controlBand = image
    .multiply(adjustedControlWeights)
    .rename('Control_' + period);
  return burnedBand.addBands(controlBand);

}
var comparisonImage = ee.Image.cat([
  createComparisonBands(
    ndviBefore, 'Pre2024'
  ),
  createComparisonBands(
    ndviAfter, 'Post2024'
  ),
  createComparisonBands(
    ndvi2025, '2025'
  ),
  createComparisonBands(
    ndvi2026, '2026'
  ),
  burnedWeights.rename('Burned_Weight'),
  adjustedControlWeights.rename('Control_Weight')
]);

var comparisonStats = comparisonImage
  .reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: roi,
    crs: grid10,
    scale: 10,
    maxPixels: 1e9,
    tileScale: 4
  });

function getComparisonMean(group, period) {
  return ee.Number(
    comparisonStats.get(
      group + '_' + period
    )
  ).divide(
    ee.Number(
      comparisonStats.get(
        group + '_Weight'
      )
    )
  );

}
var bPre = getComparisonMean(
  'Burned', 'Pre2024'
);

var bPost = getComparisonMean(
  'Burned', 'Post2024'
);

var b2025 = getComparisonMean(
  'Burned', '2025'
);

var b2026 = getComparisonMean(
  'Burned', '2026'
);

var cPre = getComparisonMean(
  'Control', 'Pre2024'
);

var cPost = getComparisonMean(
  'Control', 'Post2024'
);

var c2025 = getComparisonMean(
  'Control', '2025'
);

var c2026 = getComparisonMean(
  'Control', '2026'
);

print(
  '===== BURNED VS CONTROL ====='
);

print('Burned Area NDVI:', ee.Dictionary({
  'Pre_2024': bPre,
  'Post_2024': bPost,
  'NDVI_2025': b2025,
  'NDVI_2026': b2026
}));

print('Matched Control NDVI:', ee.Dictionary({
  'Pre_2024': cPre,
  'Post_2024': cPost,
  'NDVI_2025': c2025,
  'NDVI_2026': c2026
}));

var burnedChange = b2026.subtract(b2025);

var controlChange = c2026.subtract(c2025);

var adjustedChange = burnedChange
  .subtract(controlChange);

var adjustedGain2025 = b2025
  .subtract(bPost)
  .subtract(
    c2025.subtract(cPost)
  );

var adjustedGain2026 = b2026
  .subtract(bPost)
  .subtract(
    c2026.subtract(cPost)
  );

var adjustedInitialLoss = bPre
  .subtract(bPost)
  .subtract(
    cPre.subtract(cPost)
  );

var adjustedRate2025 = ee.Algorithms.If(
  adjustedInitialLoss.gt(0.01),
  adjustedGain2025
    .divide(adjustedInitialLoss)
    .multiply(100),
  null
);

var adjustedRate2026 = ee.Algorithms.If(
  adjustedInitialLoss.gt(0.01),
  adjustedGain2026
    .divide(adjustedInitialLoss)
    .multiply(100),
  null
);

print(
  '===== BACKGROUND ADJUSTMENT ====='
);

print(
  'Burned NDVI Change (2025-2026):',
  burnedChange
);

print(
  'Control NDVI Change (2025-2026):',
  controlChange
);

print(
  'Background-adjusted NDVI Change:',
  adjustedChange
);

print(
  'Adjusted Initial NDVI Loss:',
  adjustedInitialLoss
);

print(
  'Adjusted Recovery 2025 (%):',
  adjustedRate2025
);

print(
  'Adjusted Recovery 2026 (%):',
  adjustedRate2026
);

var comparisonResults = ee.Dictionary({
  bPre: bPre,
  bPost: bPost,
  b2025: b2025,
  b2026: b2026,
  cPre: cPre,
  cPost: cPost,
  c2025: c2025,
  c2026: c2026
});

comparisonResults.evaluate(function(data, error) {
  if (error) {
    print(error);
    return;
  }
  var dataTable = [
    [
      'Period',
      'Burned Area',
      'Matched Control Area'
    ],
    [
      'Pre-fire 2024',
      data.bPre,
      data.cPre
    ],
    [
      'Post-fire 2024',
      data.bPost,
      data.cPost
    ],
    [
      '2025',
      data.b2025,
      data.c2025
    ],
    [
      '2026',
      data.b2026,
      data.c2026
    ]
  ];
  var comparisonChart = ui.Chart(dataTable)
    .setChartType('LineChart')
    .setOptions({
      title:
        'NDVI Trends in Burned and Matched Control Areas',
      titleTextStyle: {
        fontSize: 16,
        bold: true
      },
      hAxis: {
        title: 'Observation Period',
        textStyle: {
          fontSize: 12
        }
      },
      vAxis: {
        title: 'Mean NDVI',
        viewWindow: {
          min: 0,
          max: 0.6
        },
        ticks: [
          0, 0.1, 0.2, 0.3,
          0.4, 0.5, 0.6
        ],
        gridlines: {
          color: '#E5E5E5'
        }
      },
      colors: [
        '#C0392B',
        '#2874A6'
      ],
      lineWidth: 3,
      pointSize: 8,
      series: {
        0: {
          pointShape: 'circle'
        },
        1: {
          pointShape: 'square',
          lineDashStyle: [6, 4]
        }
      },
      legend: {
        position: 'bottom',
        textStyle: {
          fontSize: 12
        }
      },
      backgroundColor: '#FFFFFF'
    });
  print(comparisonChart);

});

var testThresholds = [0.01, 0.03, 0.05, 0.10];

var sensitivityBands = [];

var testGain2025 = ndviMap2025
  .subtract(postNDVIMap);

var testGain2026 = ndviMap2026
  .subtract(postNDVIMap);

testThresholds.forEach(function(threshold) {
  var label = 'T' + Math.round(threshold * 100);
  var testMask = lossMap.gt(threshold);
  var validTestArea = pixelArea
    .updateMask(testMask)
    .rename(label + '_Valid');
  var recovered25 = testGain2025
    .gte(lossMap.multiply(0.5));
  var recovered26 = testGain2026
    .gte(lossMap.multiply(0.5));
  var improved = testGain2026
    .subtract(testGain2025)
    .gt(lossMap.multiply(0.05));
  sensitivityBands.push(validTestArea);
  sensitivityBands.push(
    validTestArea.multiply(recovered25)
      .rename(label + '_Recovered25')
  );
  sensitivityBands.push(
    validTestArea.multiply(recovered26)
      .rename(label + '_Recovered26')
  );
  sensitivityBands.push(
    validTestArea.multiply(improved)
      .rename(label + '_Improved')
  );

});

var sensitivityImage = ee.Image.cat(
  sensitivityBands
);

var sensitivityStats = sensitivityImage
  .reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: roi,
    crs: grid10,
    scale: 10,
    maxPixels: 1e9,
    tileScale: 4
  });

print('===== SENSITIVITY ANALYSIS =====');

sensitivityStats.evaluate(function(stats, error) {
  if (error) {
    print(error);
    return;
  }
  testThresholds.forEach(function(threshold) {
    var label = 'T' + Math.round(threshold * 100);
    var area = stats[label + '_Valid'];
    var result = {
      Threshold: threshold,
      Valid_Area_km2: area,
      Recovered_2025_Percent:
        stats[label + '_Recovered25'] / area * 100,
      Recovered_2026_Percent:
        stats[label + '_Recovered26'] / area * 100,
      Improved_Area_Percent:
        stats[label + '_Improved'] / area * 100
    };
    print('Threshold ' + threshold, result);
  });

});

var exportGrid10 = grid10.getInfo();

var exportFolder = 'GeoRecovery';

function exportClassRaster(image, name) {
  Export.image.toDrive({
    image: image
      .clip(roi)
      .unmask({
        value: 255,
        sameFootprint: false
      })
      .toByte(),
    description: name,
    folder: exportFolder,
    fileNamePrefix: name,
    region: roi,
    crs: exportGrid10.crs,
    crsTransform: exportGrid10.transform,
    maxPixels: 1e10,
    fileFormat: 'GeoTIFF',
    formatOptions: {
      cloudOptimized: true,
      noData: 255
    }
  });

}
exportClassRaster(
  recoveryClass2025,
  '02_Recovery_Class_2025'
);

exportClassRaster(
  recoveryClass2026,
  '03_Recovery_Class_2026'
);

exportClassRaster(
  changeClass,
  '04_Recovery_Change_2025_2026'
);

function exportFloatRaster(image, name) {
  Export.image.toDrive({
    image: image
      .clip(roi)
      .toFloat()
      .unmask({
        value: -9999,
        sameFootprint: false
      }),
    description: name,
    folder: exportFolder,
    fileNamePrefix: name,
    region: roi,
    crs: exportGrid10.crs,
    crsTransform: exportGrid10.transform,
    maxPixels: 1e10,
    fileFormat: 'GeoTIFF',
    formatOptions: {
      cloudOptimized: true,
      noData: -9999
    }
  });

}
exportFloatRaster(
  ndviStack.updateMask(commonMask),
  '05_NDVI_Multitemporal'
);

var recoveryExportStack = ee.Image.cat([
  recoveryMap2025.rename('Recovery_2025'),
  recoveryMap2026.rename('Recovery_2026'),
  recoveryChange.rename('Recovery_Change')
]);

exportFloatRaster(
  recoveryExportStack,
  '06_Recovery_Rates'
);

var sensitivityExport = ee.FeatureCollection(
  testThresholds.map(function(threshold) {
    var label = 'T' + Math.round(threshold * 100);
    var area = ee.Number(
      sensitivityStats.get(label + '_Valid')
    );
    var recovered25 = ee.Number(
      sensitivityStats.get(label + '_Recovered25')
    );
    var recovered26 = ee.Number(
      sensitivityStats.get(label + '_Recovered26')
    );
    var improvedArea = ee.Number(
      sensitivityStats.get(label + '_Improved')
    );
    return ee.Feature(null, {
      Threshold: threshold,
      Valid_Area_km2: area,
      Recovery_2025_Percent:
        recovered25.divide(area).multiply(100),
      Recovery_2026_Percent:
        recovered26.divide(area).multiply(100),
      Improved_Area_Percent:
        improvedArea.divide(area).multiply(100)
    });
  })
);

Export.table.toDrive({
  collection: sensitivityExport,
  description: '07_Sensitivity_Analysis',
  folder: exportFolder,
  fileNamePrefix: '07_Sensitivity_Analysis',
  fileFormat: 'CSV',
  selectors: [
    'Threshold',
    'Valid_Area_km2',
    'Recovery_2025_Percent',
    'Recovery_2026_Percent',
    'Improved_Area_Percent'
  ]
});

var patch16 = ee.Geometry.Point(
  [760530, 4225090],
  'EPSG:32634'
);

var patch17 = ee.Geometry.Point(
  [760170, 4224950],
  'EPSG:32634'
);

var patch20 = ee.Geometry.Point(
  [760670, 4224170],
  'EPSG:32634'
);

var inspectionArea = ee.Geometry.Rectangle(
  [759700, 4223800, 761100, 4225500],
  'EPSG:32634',
  false
);

var inspectionVis = {
  bands: ['B4', 'B3', 'B2'],
  min: 0,
  max: 3000,
  gamma: 1.2
};

Map.addLayer(
  preFireComposite.clip(inspectionArea),
  inspectionVis,
  'Validation - Pre-fire RGB',
  true
);

Map.addLayer(
  postFireComposite.clip(inspectionArea),
  inspectionVis,
  'Validation - Post-fire RGB',
  false
);

var inspectionPoints = ee.FeatureCollection([
  ee.Feature(patch16.buffer(120), {ID: 16}),
  ee.Feature(patch17.buffer(120), {ID: 17}),
  ee.Feature(patch20.buffer(120), {ID: 20})
]);

Map.addLayer(
  inspectionPoints.style({
    color: 'FFFF00',
    fillColor: '00000000',
    width: 2
  }),
  {},
  'Suspicious Patches',
  true
);

Map.centerObject(inspectionArea, 15);
