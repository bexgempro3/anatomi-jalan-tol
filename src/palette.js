export const PALETTE = {
  // Sky & studio atmosphere
  SKY_ZENITH: 0xe9efef,
  SKY_HORIZON: 0xc9dce8,
  FOG: 0xdce6ec,
  RAIN_SKY_ZENITH: 0xb7c6d1,
  RAIN_SKY_HORIZON: 0x9eb0be,
  RAIN_FOG: 0xaabac6,

  // Architectural plinth & studio floor
  PLINTH_TRAVERTINE: 0xded8ce,
  PLINTH_TRIM: 0xc9c1b4,
  STUDIO_FLOOR: 0xebe6dd,

  // Pavement & earth strata
  ASPHALT: 0x2f3339,
  ASPHALT_SHOULDER: 0x3b4047,
  MARK_WHITE: 0xf2efe9,
  MARK_YELLOW: 0xe8b84b,
  CONCRETE: 0xb9b5ac,
  CONCRETE_LIGHT: 0xc7c3ba,
  CONCRETE_DARK: 0x99958d,
  AGGREGATE: 0x8c857a,
  SOIL_TOP: 0x8a6247,
  SOIL_DEEP: 0x6f4e39,

  // Steel & mechanical hardware
  STEEL_GALV: 0xa8b0b8,
  STEEL_FORGED: 0x7e8791,
  RUBBER_TIRE: 0x1e2227,
  ELASTOMER: 0x24282d,

  // Functional accents & vehicles
  TRUCK_ORANGE: 0xe07a2e,
  CARGO_CREAM: 0xe6e2da,
  CAR_SILVER: 0xc5cbd3,
  CAR_BLUE: 0x38557a,
  CAR_SLATE: 0x5c6670,
  BUS_CREAM: 0xece8df,
  BUS_STRIPE: 0x2c5a84,
  WATER_BLUE: 0x3e92cc,
  TENDON_GLOW: 0xf2b138,
  SIGN_GREEN: 0x1e6b45,
  SIGN_BLUE: 0x1d4e89,
  CATSEYE_AMBER: 0xf4b942,
  CATSEYE_RED: 0xd6453a,

  // Foliage maket
  FOLIAGE_A: 0x5e784e,
  FOLIAGE_B: 0x4b643f,
  GRASS_MAT: 0x7d8f69,

  // Typography
  TEXT_DARK: "#1E242B",
  TEXT_LIGHT: "#F7F5F0",
  CALLOUT_ACCENT: "#E07A2E",
  CALLOUT_BLUE: "#3E92CC",
};

export const DIM = {
  PLINTH_TOP_Y: 0.0,
  PLINTH_HEIGHT: 2.2,

  // Stage A cutaway dimensions (1 unit = 1m)
  CUTAWAY_LEN: 34.0, // x: -17 .. +17
  ROAD_HALF_W: 7.4,  // total paved width 14.8m
  MEDIAN_HALF_W: 0.55,
  LANE_W: 3.15,
  CROSS_SLOPE: 0.02, // 2%

  // Layer thicknesses (bottom to top)
  SOIL_H: 1.25,
  AGGREGATE_H: 0.52,
  CONCRETE_H: 0.34,
  ASPHALT_H: 0.18,

  // Stage B elevated viaduct
  VIADUCT_DECK_Y: 8.2,
  GIRDER_H: 2.05,
  GIRDER_TOP_W: 10.6,
  PIER_BASE_Y: 0.0,
};

// Total stacked thickness = 2.29m; crown center sits at y = 2.29m
export const CROWN_BASE_Y =
  DIM.PLINTH_TOP_Y + DIM.SOIL_H + DIM.AGGREGATE_H + DIM.CONCRETE_H + DIM.ASPHALT_H;
