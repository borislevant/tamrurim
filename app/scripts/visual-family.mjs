export const CANONICAL_VISUAL_FAMILIES = [
  "interactive_junction",
  "lane_change",
  "parking_distance",
  "sign_priority",
  "speed_risk",
  "traffic_lights",
  "overtaking",
  "railway_crossing",
  "vehicle_lights",
  "decision_flow",
  "generic_sequence",
];

const KNOWN_FAMILY_BY_TYPE = new Map([
  ["interactive_junction", "interactive_junction"],
  ["svg_interactive_intersection", "interactive_junction"],
  ["svg_intersection_decision", "interactive_junction"],
  ["svg_intersection_diagram", "interactive_junction"],

  ["lane_change", "lane_change"],
  ["svg_lane_change_diagram", "lane_change"],
  ["svg_lane_choice_diagram", "lane_change"],

  ["parking_distance", "parking_distance"],

  ["sign_priority", "sign_priority"],
  ["svg_interactive_priority_ladder", "sign_priority"],
  ["svg_interactive_priority_junction", "sign_priority"],

  ["speed_risk", "speed_risk"],
  ["traffic_lights", "traffic_lights"],
  ["railway_crossing", "railway_crossing"],
  ["vehicle_lights", "vehicle_lights"],
  ["svg_interactive_dashboard_and_car_lights", "vehicle_lights"],
  ["svg_interactive_dashboard", "vehicle_lights"],
  ["svg_dashboard_and_road_split", "vehicle_lights"],
  ["decision_flow", "decision_flow"],
  ["interactive_decision_tree", "decision_flow"],

  ["generic_sequence", "generic_sequence"],
  ["svg_sequence", "generic_sequence"],
  ["svg-sequence", "generic_sequence"],
  ["svg_interactive_sequence", "generic_sequence"],
  ["svg_decision_flow", "decision_flow"],
  ["interactive_svg_flowchart", "decision_flow"],
  ["svg_flowchart", "decision_flow"],
  ["flowchart", "decision_flow"],
  ["timeline_flowchart", "generic_sequence"],
  ["svg_interactive_timeline", "generic_sequence"],
  ["svg_timeline_interaction", "generic_sequence"],
  ["svg_timeline_gap_demo", "generic_sequence"],
]);

const SIGN_PRIORITY_LESSON_IDS = new Set([
  "obedience-hierarchy",
  "priority-signs",
  "general-road-user-duty",
  "stop-and-yield-intersections",
]);

const SPEED_RISK_LESSON_IDS = new Set([
  "speed-risk-defensive-driving",
  "reaction-and-stopping-distance",
  "following-distance",
  "reasonable-speed-and-slowing",
  "speed-limits",
  "tires-grip",
]);

const TRAFFIC_LIGHTS_LESSON_IDS = new Set(["traffic-lights"]);

const OVERTAKING_LESSON_IDS = new Set(["overtaking-rules", "overtaking-forbidden"]);

const RAILWAY_CROSSING_LESSON_IDS = new Set(["railway-crossings"]);

const VEHICLE_LIGHTS_LESSON_IDS = new Set([
  "vehicle-lights-lamps",
  "warning-lights-dashboard",
]);

const DECISION_FLOW_TYPES = new Set([
  "svg_decision_flow",
  "interactive_decision_tree",
  "interactive_svg_flowchart",
  "svg_flowchart",
  "flowchart",
]);

export function normalizeVisualType(type) {
  return String(type ?? "")
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, "_");
}

export function isCanonicalVisualFamily(value) {
  return CANONICAL_VISUAL_FAMILIES.includes(value);
}

export function getVisualFamily({ lessonId = "", title = "", visualSpec = {} } = {}) {
  const type = normalizeVisualType(visualSpec?.type);
  const id = String(lessonId).toLowerCase();
  const titleText = String(title);
  const specText = JSON.stringify(visualSpec ?? {}).toLowerCase();
  const combined = `${id}\n${titleText}\n${specText}`;

  if (KNOWN_FAMILY_BY_TYPE.has(type) && isCanonicalVisualFamily(type)) return type;

  if (OVERTAKING_LESSON_IDS.has(id) || /overtak|עקיפה|לעקוף/.test(combined)) {
    return "overtaking";
  }

  if (RAILWAY_CROSSING_LESSON_IDS.has(id) || /rail|מסילה|רכבת/.test(combined)) {
    return "railway_crossing";
  }

  if (
    VEHICLE_LIGHTS_LESSON_IDS.has(id) ||
    /dashboard_and_car_lights|vehicle_light|פנס|פנסים|אורות|נורות אזהרה/.test(combined)
  ) {
    return "vehicle_lights";
  }

  if (
    SPEED_RISK_LESSON_IDS.has(id) ||
    /speed_risk|stopping_distance|reaction|braking|מהירות|מרחק עצירה|זמן תגובה|סיכון/.test(
      combined,
    )
  ) {
    return "speed_risk";
  }

  if (TRAFFIC_LIGHTS_LESSON_IDS.has(id) || /traffic_light|רמזור|רמזורים/.test(combined)) {
    return "traffic_lights";
  }

  if (DECISION_FLOW_TYPES.has(type) || /decision_tree|decision_flow|flowchart|תרשים החלטה/.test(combined)) {
    return "decision_flow";
  }

  const exact = KNOWN_FAMILY_BY_TYPE.get(type);
  if (exact) return exact;

  if (/parking|חניה|לחנות|חונה|אסור לחנות|מרחקי חניה/.test(combined)) {
    return "parking_distance";
  }

  if (
    SIGN_PRIORITY_LESSON_IDS.has(id) ||
    /priority_ladder|priority_junction|sign_priority|מדרג הציות|תמרורי זכות קדימה/.test(
      combined,
    )
  ) {
    return "sign_priority";
  }

  if (/lane_change|lane_choice|סטייה מנתיב|מעבר בטוח בין נתיבים/.test(combined)) {
    return "lane_change";
  }

  if (/intersection|junction|צומת|זכות קדימה/.test(combined)) {
    return "interactive_junction";
  }

  return "generic_sequence";
}

export function withVisualFamily({ lessonId = "", title = "", visualSpec = {} } = {}) {
  const visualFamily = getVisualFamily({ lessonId, title, visualSpec });
  return {
    visualFamily,
    visualSpec: {
      ...(visualSpec ?? {}),
      visual_family: visualFamily,
    },
  };
}
