import { useMemo, useState } from "react";
import { Card } from "@/components/Card";
import type { ManualVisualFamily, ManualVisualSpec } from "@/data/manual";
import { getSign } from "@/data/signs";
import { asset } from "@/lib/asset";
import { cn } from "@/lib/cn";

type SpecRecord = Record<string, unknown>;

interface VisualRendererProps {
  spec: ManualVisualSpec;
}

interface Choice {
  id: string;
  label: string;
  correct: boolean;
}

const roadFill = "color-mix(in srgb, var(--text-muted) 28%, var(--surface))";
const roadStroke = "color-mix(in srgb, var(--text-muted) 46%, var(--surface))";
const laneStroke = "color-mix(in srgb, var(--surface) 82%, white)";

export function ManualVisualRenderer({ spec }: VisualRendererProps) {
  const family = useMemo(() => classifyVisualSpec(spec), [spec]);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-heading text-[18px] font-semibold">המחשה</h2>
        <span className="rounded-pill bg-brand-tint px-3 py-1 text-[12px] font-semibold text-brand">
          {rendererLabel(family)}
        </span>
      </div>

      {family === "interactive_junction" && <InteractiveJunctionScene spec={spec} />}
      {family === "lane_change" && <LaneChangeScene spec={spec} />}
      {family === "parking_distance" && <ParkingDistanceScene spec={spec} />}
      {family === "sign_priority" && <SignPriorityScene spec={spec} />}
      {family === "speed_risk" && <SpeedRiskScene spec={spec} />}
      {family === "traffic_lights" && <TrafficLightsScene spec={spec} />}
      {family === "overtaking" && <OvertakingScene spec={spec} />}
      {family === "railway_crossing" && <RailwayCrossingScene spec={spec} />}
      {family === "vehicle_lights" && <VehicleLightsScene spec={spec} />}
      {family === "decision_flow" && <DecisionFlowScene spec={spec} />}
      {family === "generic_sequence" && <GenericVisualSpec spec={spec} />}
    </section>
  );
}

function InteractiveJunctionScene({ spec }: VisualRendererProps) {
  const choices = useMemo(() => junctionChoices(spec), [spec]);
  const [selected, setSelected] = useState<string | null>(null);
  const selectedChoice = choices.find((choice) => choice.id === selected);

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים צומת אינטראקטיבי">
          <CrossIntersectionRoad />
          <StopLine x={368} y={302} rotation={0} />
          <DirectionArrow x1={400} y1={310} x2={400} y2={238} color="var(--brand)" />
          <DirectionArrow x1={560} y1={200} x2={478} y2={200} color="var(--warn)" />
          <DirectionArrow x1={400} y1={92} x2={400} y2={155} color="var(--text-muted)" />
          <Car
            id="student_car"
            x={400}
            y={322}
            rotation={-90}
            label="הרכב שלי"
            color="var(--brand)"
            selected={selected === "student_car"}
            onSelect={setSelected}
          />
          <Car
            id={choices.some((choice) => choice.id === "right_car") ? "right_car" : "cross_traffic_car"}
            x={570}
            y={200}
            rotation={180}
            label="רכב מימין"
            color="var(--warn)"
            selected={selected === "right_car" || selected === "cross_traffic_car"}
            onSelect={setSelected}
          />
          <Car
            id={choices.some((choice) => choice.id === "opposite_car") ? "opposite_car" : "oncoming"}
            x={400}
            y={84}
            rotation={90}
            label="רכב ממול"
            color="var(--text-muted)"
            selected={selected === "opposite_car" || selected === "oncoming"}
            onSelect={setSelected}
          />
          <Pedestrian x={520} y={125} visible={hasObject(spec, "sidewalk_ped")} />
          <SvgSign signId="301" x={260} y={105} size={42} />
        </SceneSvg>
      </div>

      <InteractionPanel
        title="מי צריך לקבל זכות קדימה ראשון?"
        choices={choices}
        selected={selected}
        onSelect={setSelected}
        successText="נכון. לפני הכניסה לצומת צריך לאפשר קודם לתנועה בעלת הזכות להמשיך."
        missText="עוד רגע. בדוק קודם תנועה מימין, תנועה ממול או תמרור שמסדיר את הצומת."
      />
      <SceneSteps spec={spec} />
      <Feedback choice={selectedChoice} />
    </Card>
  );
}

function LaneChangeScene({ spec }: VisualRendererProps) {
  const [phase, setPhase] = useState("mirror");
  const phaseText: Record<string, string> = {
    mirror: "בדיקת מראות ושטח מת לפני סטייה.",
    signal: "איתות לפני הסטייה ושמירתו בזמן המעבר.",
    wait: "אם הרכב מאחור קרוב, נשארים בנתיב ולא מפתיעים.",
    move: "מעבר הדרגתי לנתיב סמוך באותו כיוון, בלי לחצות קו הפרדה רצוף.",
  };

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים סטייה מנתיב">
          <rect x="80" y="54" width="640" height="288" rx="22" fill={roadFill} stroke={roadStroke} />
          <line x1="80" y1="150" x2="720" y2="150" stroke={laneStroke} strokeWidth="4" strokeDasharray="26 18" />
          <line x1="80" y1="246" x2="720" y2="246" stroke="var(--surface)" strokeWidth="5" />
          <line x1="80" y1="260" x2="720" y2="260" stroke="var(--surface)" strokeWidth="5" />
          <text x="675" y="106" textAnchor="middle" className="fill-text-muted text-[13px] font-semibold">
            נתיב נגדי
          </text>
          <text x="648" y="206" textAnchor="middle" className="fill-text-muted text-[13px] font-semibold">
            שני נתיבים בכיוון הנסיעה
          </text>
          <DirectionArrow x1={610} y1={106} x2={515} y2={106} color="var(--text-muted)" />
          <DirectionArrow x1={210} y1={202} x2={318} y2={202} color="var(--brand)" />
          {phase === "move" && <LaneChangeArc />}
          {phase === "signal" && <SignalBlink x={304} y={208} />}
          {phase === "mirror" && <MirrorPanel />}
          {phase === "wait" && <RiskHalo x={236} y={195} />}
          <Car
            id="rear_car"
            x={230}
            y={195}
            rotation={0}
            label="רכב מאחור"
            color="var(--danger)"
            selected={phase === "wait"}
          />
          <Car
            id="student_car"
            x={360}
            y={294}
            rotation={0}
            label="רכב לומד"
            color="var(--brand)"
            selected={phase === "signal" || phase === "move"}
          />
          <ForbiddenMark x={654} y={256} label="אין חצייה לקו רצוף" />
        </SceneSvg>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <VisualButton active={phase === "mirror"} onClick={() => setPhase("mirror")}>
            מראות
          </VisualButton>
          <VisualButton active={phase === "signal"} onClick={() => setPhase("signal")}>
            איתות
          </VisualButton>
          <VisualButton active={phase === "wait"} onClick={() => setPhase("wait")}>
            המתנה
          </VisualButton>
          <VisualButton active={phase === "move"} onClick={() => setPhase("move")}>
            מעבר
          </VisualButton>
        </div>
        <p className="mt-3 rounded-btn bg-surface-2 p-3 text-[14px] leading-relaxed">
          {phaseText[phase]}
        </p>
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function ParkingDistanceScene({ spec }: VisualRendererProps) {
  const targets = parkingTargets(spec);
  const [selected, setSelected] = useState(targets[0]?.id ?? "crosswalk");
  const target = targets.find((item) => item.id === selected) ?? targets[0];

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים מרחקי חניה">
          <rect x="42" y="130" width="716" height="150" rx="20" fill={roadFill} stroke={roadStroke} />
          <line x1="60" y1="205" x2="740" y2="205" stroke={laneStroke} strokeWidth="4" strokeDasharray="24 18" />
          <rect x="188" y="72" width="112" height="208" rx="16" fill={roadFill} stroke={roadStroke} />
          <Crosswalk x={345} y={145} />
          <StopLine x={320} y={154} rotation={0} />
          <BusStop x={500} y={102} />
          <Hydrant x={116} y={112} />
          <RailCrossing x={610} y={128} />
          <Tunnel x={704} y={128} />
          <Car x={250} y={245} rotation={0} label="רכב חונה?" color="var(--brand)" />
          {target && <Measurement target={target} />}
        </SceneSvg>
      </div>

      <div className="p-4">
        <p className="mb-3 text-[14px] font-semibold">בחר אזור כדי לראות את מרחק האיסור:</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {targets.map((item) => (
            <VisualButton key={item.id} active={selected === item.id} onClick={() => setSelected(item.id)}>
              {item.button}
            </VisualButton>
          ))}
        </div>
        {target && (
          <p className="mt-3 rounded-btn bg-surface-2 p-3 text-[14px] font-semibold leading-relaxed text-brand">
            {target.label}
          </p>
        )}
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function SignPriorityScene({ spec }: VisualRendererProps) {
  const isPriorityJunction = includesSpecText(spec, "priority_junction") || includesSpecText(spec, "תמרור 301");
  return isPriorityJunction ? <PrioritySignsJunction spec={spec} /> : <PriorityLadder spec={spec} />;
}

function PrioritySignsJunction({ spec }: VisualRendererProps) {
  const [mode, setMode] = useState("301");
  const modeText: Record<string, string> = {
    "301": "תן זכות קדימה: האט, בדוק את התנועה החוצה, והמתן אם יש רכב בדרך החוצה.",
    "302": "עצור: עצירה מלאה בקו העצירה, אחר כך בדיקה ומתן זכות קדימה.",
    "303": "מעגל תנועה: תן זכות קדימה לתנועה במעגל.",
  };

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תמרורי זכות קדימה בצומת">
          <TJunctionRoad />
          <StopLine x={384} y={300} rotation={0} />
          <DirectionArrow x1={246} y1={192} x2={342} y2={192} color="var(--warn)" />
          <DirectionArrow x1={556} y1={192} x2={462} y2={192} color="var(--warn)" />
          <Car id="learner_car" x={400} y={326} rotation={-90} label="הרכב שלי" color="var(--brand)" />
          <Car id="cross_traffic_left" x={238} y={192} rotation={0} label="תנועה חוצה" color="var(--warn)" />
          <Car id="cross_traffic_right" x={568} y={192} rotation={180} label="תנועה חוצה" color="var(--warn)" />
          <SvgSign signId={mode} x={466} y={252} size={54} selected />
          {mode === "303" && <RoundaboutInset />}
          {mode === "302" && <StopHalo />}
        </SceneSvg>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-3 gap-2">
          <VisualButton active={mode === "301"} onClick={() => setMode("301")}>
            301
          </VisualButton>
          <VisualButton active={mode === "302"} onClick={() => setMode("302")}>
            302
          </VisualButton>
          <VisualButton active={mode === "303"} onClick={() => setMode("303")}>
            303
          </VisualButton>
        </div>
        <p className="mt-3 rounded-btn bg-surface-2 p-3 text-[14px] leading-relaxed">{modeText[mode]}</p>
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function PriorityLadder({ spec }: VisualRendererProps) {
  const choices: Choice[] = [
    { id: "officer", label: "שוטר/גורם מוסמך", correct: true },
    { id: "traffic_light", label: "רמזור", correct: false },
    { id: "sign", label: "תמרור", correct: false },
    { id: "rules", label: "כללי זכות קדימה", correct: false },
  ];
  const [selected, setSelected] = useState<string | null>(null);
  const selectedChoice = choices.find((choice) => choice.id === selected);

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="מדרג ציות בדרך">
          <CrossIntersectionRoad />
          <TrafficLight x={365} y={82} selected={selected === "traffic_light"} />
          <Officer x={540} y={166} selected={selected === "officer"} />
          <SvgSign signId="301" x={246} y={158} size={54} selected={selected === "sign"} />
          <Car x={400} y={324} rotation={-90} label="הרכב שלי" color="var(--brand)" selected={selected === "rules"} />
          <PriorityStack selected={selected} />
        </SceneSvg>
      </div>
      <InteractionPanel
        title="מי גובר אם יש כמה הוראות?"
        choices={choices}
        selected={selected}
        onSelect={setSelected}
        successText="נכון. הוראת שוטר או גורם מוסמך נמצאת בראש מדרג הציות."
        missText="בדוק את מדרג הציות: קודם גורם מוסמך, אחריו רמזור, אחריו תמרור, ואז כללי הדרך."
      />
      <SceneSteps spec={spec} />
      <Feedback choice={selectedChoice} />
    </Card>
  );
}

function SpeedRiskScene({ spec }: VisualRendererProps) {
  const [speed, setSpeed] = useState(50);
  const [wet, setWet] = useState(false);
  const riskWidth = 92 + speed * 2.2 + (wet ? 64 : 0);
  const gapWidth = 86 + speed * 1.15 + (wet ? 42 : 0);
  const level = speed >= 80 || wet ? "גבוה" : speed >= 60 ? "בינוני" : "נמוך";

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים מהירות וסיכון">
          <rect x="60" y="118" width="680" height="176" rx="24" fill={wet ? "color-mix(in srgb, var(--brand) 20%, var(--surface))" : roadFill} stroke={roadStroke} />
          <line x1="72" y1="206" x2="728" y2="206" stroke={laneStroke} strokeWidth="4" strokeDasharray="24 18" />
          <DirectionArrow x1={188} y1={174} x2={578} y2={92} color="var(--brand)" />
          <rect x="246" y="212" width={gapWidth} height="34" rx="15" fill="var(--brand-tint)" stroke="var(--brand)" strokeWidth="3" />
          <rect x="360" y="134" width={riskWidth} height="62" rx="22" fill={level === "גבוה" ? "var(--danger-tint)" : "var(--success-tint)"} stroke={level === "גבוה" ? "var(--danger)" : "var(--success)"} strokeWidth="3" />
          <text x={360 + riskWidth / 2} y="172" textAnchor="middle" className="fill-text text-[14px] font-bold">
            אזור סיכון
          </text>
          <Car x={230} y={230} rotation={0} label="רכב לומד" color="var(--brand)" />
          <Car x={514} y={230} rotation={0} label="רכב מלפנים" color="var(--text-muted)" />
          {wet && (
            <g>
              <path d="M590 146 C610 126 632 126 652 146 C632 166 610 166 590 146Z" fill="var(--brand)" opacity=".45" />
              <text x="626" y="122" textAnchor="middle" className="fill-brand text-[13px] font-bold">
                כביש רטוב
              </text>
            </g>
          )}
          <text x="400" y="340" textAnchor="middle" className="fill-text text-[15px] font-bold">
            מהירות: {speed} קמ"ש · סיכון {level}
          </text>
        </SceneSvg>
      </div>
      <div className="p-4">
        <label className="block text-[14px] font-semibold">
          מהירות
          <input
            type="range"
            min="30"
            max="100"
            step="10"
            value={speed}
            onChange={(event) => setSpeed(Number(event.target.value))}
            className="mt-2 w-full accent-[var(--brand)]"
          />
        </label>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <VisualButton active={!wet} onClick={() => setWet(false)}>יבש</VisualButton>
          <VisualButton active={wet} onClick={() => setWet(true)}>רטוב</VisualButton>
        </div>
        <p className="mt-3 rounded-btn bg-surface-2 p-3 text-[14px] leading-relaxed">
          ככל שהמהירות עולה או שהדרך רטובה, אזור הסיכון והרווח הדרוש גדלים.
        </p>
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function TrafficLightsScene({ spec }: VisualRendererProps) {
  const [state, setState] = useState("red");
  const captions: Record<string, string> = {
    red: "אדום: עצור לפני קו העצירה.",
    green: "ירוק: התקדם רק אם הצומת פנוי.",
    green_blink: "ירוק מהבהב: התכונן לעצירה אם אינך יכול לעבור בבטחה.",
    yellow_blink: "צהוב מהבהב: האט ותן זכות קדימה לפי מצב הדרך.",
  };
  const carX = state === "green" ? 398 : state === "yellow_blink" ? 300 : 238;

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים רמזורים">
          <CrossIntersectionRoad />
          <StopLine x={296} y={252} rotation={90} />
          <Crosswalk x={318} y={154} />
          <TrafficLightState x={250} y={86} state={state} />
          <Pedestrian x={345} y={92} visible />
          <Car x={carX} y={230} rotation={0} label="רכב מתקרב" color="var(--brand)" selected={state !== "green"} />
          {state === "red" && <ForbiddenMark x={360} y={232} label="עצור" />}
          {state === "green" && <DirectionArrow x1={272} y1={230} x2={480} y2={230} color="var(--success)" />}
        </SceneSvg>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <VisualButton active={state === "red"} onClick={() => setState("red")}>אדום</VisualButton>
          <VisualButton active={state === "green"} onClick={() => setState("green")}>ירוק</VisualButton>
          <VisualButton active={state === "green_blink"} onClick={() => setState("green_blink")}>ירוק מהבהב</VisualButton>
          <VisualButton active={state === "yellow_blink"} onClick={() => setState("yellow_blink")}>צהוב מהבהב</VisualButton>
        </div>
        <p className="mt-3 rounded-btn bg-surface-2 p-3 text-[14px] font-semibold leading-relaxed">{captions[state]}</p>
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function OvertakingScene({ spec }: VisualRendererProps) {
  const [variant, setVariant] = useState("clear");
  const forbidden = variant !== "clear";
  const labels: Record<string, string> = {
    clear: "דרך פנויה: עקיפה אפשרית רק כששדה הראייה והמרחק מספיקים.",
    crosswalk: "מעבר חצייה לפני הרכב: אסור לעקוף.",
    junction: "צומת לפני הרכב: אסור לעקוף.",
    rail: "מפגש מסילת ברזל לפני הרכב: אסור לעקוף.",
    solid: "קו הפרדה רצוף: אסור לחצות כדי לעקוף.",
  };

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים עקיפה">
          <rect x="210" y="48" width="380" height="304" rx="24" fill={roadFill} stroke={roadStroke} />
          <line x1="400" y1="58" x2="400" y2="342" stroke="var(--surface)" strokeWidth="5" strokeDasharray={variant === "solid" ? "0" : "24 18"} />
          <Car x={462} y={286} rotation={-90} label="הרכב שלי" color="var(--brand)" />
          <Car x={462} y={184} rotation={-90} label="רכב איטי" color="var(--text-muted)" />
          <Car x={336} y={120} rotation={90} label="תנועה נגדית" color="var(--danger)" />
          {variant === "clear" && <path d="M462 260 C340 236 318 178 388 126" fill="none" stroke="var(--success)" strokeWidth="8" strokeLinecap="round" strokeDasharray="14 10" />}
          {variant === "crosswalk" && <Crosswalk x={422} y={76} />}
          {variant === "junction" && <rect x="210" y="120" width="380" height="80" fill="var(--surface)" opacity=".28" />}
          {variant === "rail" && <RailCrossing x={420} y={70} />}
          {forbidden && <ForbiddenMark x={316} y={250} label="אסור לעקוף" />}
        </SceneSvg>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <VisualButton active={variant === "clear"} tone={variant === "clear" ? "success" : "neutral"} onClick={() => setVariant("clear")}>דרך פנויה</VisualButton>
          <VisualButton active={variant === "crosswalk"} onClick={() => setVariant("crosswalk")}>מעבר חצייה</VisualButton>
          <VisualButton active={variant === "junction"} onClick={() => setVariant("junction")}>צומת</VisualButton>
          <VisualButton active={variant === "rail"} onClick={() => setVariant("rail")}>מסילה</VisualButton>
          <VisualButton active={variant === "solid"} onClick={() => setVariant("solid")}>קו רצוף</VisualButton>
        </div>
        <p className={cn("mt-3 rounded-btn p-3 text-[14px] font-semibold leading-relaxed", forbidden ? "bg-danger-tint text-danger" : "bg-success-tint text-success")}>
          {labels[variant]}
        </p>
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function RailwayCrossingScene({ spec }: VisualRendererProps) {
  const [phase, setPhase] = useState("slow");
  const blocked = phase === "warning" || phase === "stop";
  const text: Record<string, string> = {
    slow: "מתקרבים למפגש: מאטים ומחפשים אותות אזהרה.",
    warning: "אור מהבהב או מחסום יורד: עוצרים לפני קו העצירה.",
    stop: "רכבת עוברת: הרכב נשאר לפני הקו.",
    go: "ממשיכים רק כשהאות נפסק, המחסום פתוח והיציאה פנויה.",
  };

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים מפגש מסילת ברזל">
          <rect x="70" y="172" width="660" height="120" rx="22" fill={roadFill} stroke={roadStroke} />
          <line x1="78" y1="232" x2="722" y2="232" stroke={laneStroke} strokeWidth="4" strokeDasharray="24 18" />
          <RailCrossing x={520} y={92} />
          <StopLine x={456} y={188} rotation={90} />
          <Barrier closed={blocked} />
          <WarningBeacon x={482} y={142} active={blocked} />
          {(phase === "stop" || phase === "warning") && <Train x={610} y={90} />}
          <Car x={phase === "go" ? 590 : 332} y={232} rotation={0} label="רכב לומד" color="var(--brand)" selected={blocked} />
        </SceneSvg>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <VisualButton active={phase === "slow"} onClick={() => setPhase("slow")}>האטה</VisualButton>
          <VisualButton active={phase === "warning"} onClick={() => setPhase("warning")}>אות אזהרה</VisualButton>
          <VisualButton active={phase === "stop"} onClick={() => setPhase("stop")}>עצירה</VisualButton>
          <VisualButton active={phase === "go"} tone={phase === "go" ? "success" : "neutral"} onClick={() => setPhase("go")}>המשך</VisualButton>
        </div>
        <p className="mt-3 rounded-btn bg-surface-2 p-3 text-[14px] font-semibold leading-relaxed">{text[phase]}</p>
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function VehicleLightsScene({ spec }: VisualRendererProps) {
  const [mode, setMode] = useState("low");
  const label: Record<string, string> = {
    low: "אור מעבר: תאורת חזית רגילה לנסיעה.",
    high: "אור דרך: אלומות חזקות ונורית כחולה בלוח המחוונים.",
    fog: "ערפל אחורי: פנס אחורי חזק, רק במצב מתאים.",
    reverse: "נסיעה לאחור: פנס לבן מאחור נדלק.",
  };

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים אורות ופנסים ברכב">
          <CarBodyFront x={205} y={190} high={mode === "high"} low={mode === "low" || mode === "fog"} />
          <CarBodyRear x={520} y={190} fog={mode === "fog"} reverse={mode === "reverse"} />
          <DashboardLights mode={mode} />
          <text x="205" y="320" textAnchor="middle" className="fill-text text-[13px] font-bold">חזית הרכב</text>
          <text x="520" y="320" textAnchor="middle" className="fill-text text-[13px] font-bold">אחורי הרכב</text>
        </SceneSvg>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <VisualButton active={mode === "low"} onClick={() => setMode("low")}>אור מעבר</VisualButton>
          <VisualButton active={mode === "high"} onClick={() => setMode("high")}>אור דרך</VisualButton>
          <VisualButton active={mode === "fog"} onClick={() => setMode("fog")}>ערפל אחורי</VisualButton>
          <VisualButton active={mode === "reverse"} onClick={() => setMode("reverse")}>רוורס</VisualButton>
        </div>
        <p className="mt-3 rounded-btn bg-surface-2 p-3 text-[14px] font-semibold leading-relaxed">{label[mode]}</p>
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function DecisionFlowScene({ spec }: VisualRendererProps) {
  const [path, setPath] = useState("yes");
  const positive = path === "yes";
  const boxes = positive
    ? ["עצור מיד", "אל תזיז רכב אם אין הכרח", "הגש עזרה", "הזעק הצלה", "מסור פרטים"]
    : ["נזק בלבד", "האם מפריע לתנועה?", "פנה את הכביש", "החלף פרטים"];

  return (
    <Card className="overflow-hidden">
      <VisualIntro spec={spec} />
      <div className="border-y border-border bg-surface-2/50 p-3">
        <SceneSvg label="תרשים החלטה">
          <FlowBox x={330} y={34} w={140} h={44} text="אירוע בדרך" active />
          <DirectionArrow x1={400} y1={82} x2={400} y2={116} color="var(--brand)" />
          <Diamond x={400} y={150} text="יש נפגעים?" active />
          <DirectionArrow x1={350} y1={170} x2={210} y2={204} color={positive ? "var(--success)" : "var(--text-muted)"} />
          <DirectionArrow x1={450} y1={170} x2={590} y2={204} color={!positive ? "var(--success)" : "var(--text-muted)"} />
          <FlowPath x={86} y={210} boxes={boxes} activeColor={positive ? "var(--success)" : "var(--brand)"} />
          {!positive && <FlowPath x={506} y={210} boxes={boxes} activeColor="var(--success)" />}
          {positive && <FlowBox x={506} y={214} w={150} h={52} text="נזק בלבד" />}
          <FlowBox x={584} y={52} w={150} h={64} text="נהג עובר: עצור, עזור, הזעק" active={positive} />
        </SceneSvg>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-2 gap-2">
          <VisualButton active={positive} tone={positive ? "success" : "neutral"} onClick={() => setPath("yes")}>יש נפגעים</VisualButton>
          <VisualButton active={!positive} tone={!positive ? "success" : "neutral"} onClick={() => setPath("no")}>נזק בלבד</VisualButton>
        </div>
        <p className="mt-3 rounded-btn bg-surface-2 p-3 text-[14px] font-semibold leading-relaxed">
          {positive ? "במסלול עם נפגעים, סדר הפעולות מתחיל בעצירה ועזרה." : "במסלול נזק בלבד, קודם מפנים הפרעה לתנועה ואז מחליפים פרטים."}
        </p>
      </div>
      <SceneSteps spec={spec} />
    </Card>
  );
}

function GenericVisualSpec({ spec }: VisualRendererProps) {
  const steps = normalizedSteps(spec).slice(0, 4);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap gap-2">
        {spec.type && (
          <span className="rounded-pill bg-brand-tint px-3 py-1 text-[12px] font-semibold text-brand">
            {String(spec.type)}
          </span>
        )}
        <span className="rounded-pill bg-surface-2 px-3 py-1 text-[12px] font-semibold text-text-muted">
          {objectRecords(spec).length} רכיבים
        </span>
        <span className="rounded-pill bg-surface-2 px-3 py-1 text-[12px] font-semibold text-text-muted">
          {normalizedSteps(spec).length} צעדים
        </span>
      </div>
      {spec.scenario && <p className="mt-3 text-[15px] leading-relaxed">{String(spec.scenario)}</p>}
      {spec.task && <p className="mt-2 text-[14px] leading-relaxed text-text-muted">{String(spec.task)}</p>}
      {steps.length > 0 && (
        <ol className="mt-4 flex list-decimal flex-col gap-2 pr-5 text-[14px] leading-relaxed text-text-muted">
          {steps.map((step, index) => (
            <li key={`${step}-${index}`}>{step}</li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function VisualIntro({ spec }: VisualRendererProps) {
  return (
    <div className="p-4">
      {spec.scenario && <p className="text-[15px] font-semibold leading-relaxed">{String(spec.scenario)}</p>}
      {spec.task && <p className="mt-2 text-[14px] leading-relaxed text-text-muted">{String(spec.task)}</p>}
    </div>
  );
}

function InteractionPanel({
  title,
  choices,
  selected,
  onSelect,
  successText,
  missText,
}: {
  title: string;
  choices: Choice[];
  selected: string | null;
  onSelect: (id: string) => void;
  successText: string;
  missText: string;
}) {
  const selectedChoice = choices.find((choice) => choice.id === selected);
  return (
    <div className="p-4">
      <p className="mb-3 text-[14px] font-semibold">{title}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {choices.map((choice) => (
          <VisualButton
            key={choice.id}
            active={selected === choice.id}
            tone={selected === choice.id ? (choice.correct ? "success" : "danger") : "neutral"}
            onClick={() => onSelect(choice.id)}
          >
            {choice.label}
          </VisualButton>
        ))}
      </div>
      {selectedChoice && (
        <p
          className={cn(
            "mt-3 rounded-btn p-3 text-[14px] font-semibold leading-relaxed",
            selectedChoice.correct
              ? "bg-success-tint text-success"
              : "bg-danger-tint text-danger",
          )}
        >
          {selectedChoice.correct ? successText : missText}
        </p>
      )}
    </div>
  );
}

function SceneSteps({ spec }: VisualRendererProps) {
  const steps = normalizedSteps(spec).slice(0, 5);
  if (!steps.length) return null;
  return (
    <details className="border-t border-border p-4">
      <summary className="cursor-pointer text-[14px] font-semibold">צעדי המחשה מה-spec</summary>
      <ol className="mt-3 flex list-decimal flex-col gap-2 pr-5 text-[13px] leading-relaxed text-text-muted">
        {steps.map((step, index) => (
          <li key={`${step}-${index}`}>{step}</li>
        ))}
      </ol>
    </details>
  );
}

function Feedback({ choice }: { choice: Choice | undefined }) {
  if (!choice) return null;
  return (
    <div className="border-t border-border px-4 py-3 text-[13px] text-text-muted">
      בחירה נוכחית: <span className="font-semibold text-text">{choice.label}</span>
    </div>
  );
}

function SceneSvg({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 800 400"
      className="h-auto w-full overflow-visible rounded-btn bg-surface"
    >
      {children}
    </svg>
  );
}

function CrossIntersectionRoad() {
  return (
    <>
      <rect x="88" y="146" width="624" height="108" rx="18" fill={roadFill} stroke={roadStroke} />
      <rect x="346" y="32" width="108" height="336" rx="18" fill={roadFill} stroke={roadStroke} />
      <line x1="100" y1="200" x2="700" y2="200" stroke={laneStroke} strokeWidth="4" strokeDasharray="24 18" />
      <line x1="400" y1="44" x2="400" y2="358" stroke={laneStroke} strokeWidth="4" strokeDasharray="24 18" />
      <circle cx="400" cy="200" r="54" fill="var(--surface)" opacity=".42" />
    </>
  );
}

function TJunctionRoad() {
  return (
    <>
      <rect x="88" y="146" width="624" height="108" rx="18" fill={roadFill} stroke={roadStroke} />
      <rect x="346" y="178" width="108" height="190" rx="18" fill={roadFill} stroke={roadStroke} />
      <line x1="100" y1="200" x2="700" y2="200" stroke={laneStroke} strokeWidth="4" strokeDasharray="24 18" />
      <line x1="400" y1="190" x2="400" y2="358" stroke={laneStroke} strokeWidth="4" strokeDasharray="24 18" />
      <rect x="356" y="154" width="88" height="86" rx="12" fill="var(--surface)" opacity=".35" />
    </>
  );
}

function Car({
  id,
  x,
  y,
  rotation = 0,
  label,
  color,
  selected = false,
  onSelect,
}: {
  id?: string;
  x: number;
  y: number;
  rotation?: number;
  label: string;
  color: string;
  selected?: boolean;
  onSelect?: (id: string) => void;
}) {
  const interactive = Boolean(id && onSelect);
  return (
    <>
      {selected && <ellipse cx={x} cy={y} rx="46" ry="30" fill="var(--brand-tint)" stroke="var(--brand)" strokeWidth="2" />}
      <g
        role={interactive ? "button" : undefined}
        tabIndex={interactive ? 0 : undefined}
        className={interactive ? "cursor-pointer" : undefined}
        transform={`translate(${x} ${y}) rotate(${rotation})`}
        onClick={() => id && onSelect?.(id)}
        onKeyDown={(event) => {
          if ((event.key === "Enter" || event.key === " ") && id) onSelect?.(id);
        }}
      >
        <rect x="-34" y="-17" width="68" height="34" rx="10" fill={color} stroke="var(--surface)" strokeWidth="3" />
        <rect x="-14" y="-12" width="28" height="24" rx="5" fill="var(--surface)" opacity=".6" />
        <circle cx="-20" cy="20" r="6" fill="var(--text)" opacity=".72" />
        <circle cx="20" cy="20" r="6" fill="var(--text)" opacity=".72" />
        <path d="M18 -9 L34 0 L18 9" fill="var(--surface)" opacity=".9" />
      </g>
      <text x={x} y={y + 43} textAnchor="middle" className="fill-text text-[13px] font-semibold">
        {label}
      </text>
    </>
  );
}

function DirectionArrow({
  x1,
  y1,
  x2,
  y2,
  color,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const left = `${x2 - Math.cos(angle) * 18 + Math.sin(angle) * 8},${y2 - Math.sin(angle) * 18 - Math.cos(angle) * 8}`;
  const right = `${x2 - Math.cos(angle) * 18 - Math.sin(angle) * 8},${y2 - Math.sin(angle) * 18 + Math.cos(angle) * 8}`;
  return (
    <>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="5" strokeLinecap="round" />
      <polygon points={`${x2},${y2} ${left} ${right}`} fill={color} />
    </>
  );
}

function StopLine({ x, y, rotation }: { x: number; y: number; rotation: number }) {
  return (
    <rect
      x={x}
      y={y}
      width="64"
      height="7"
      rx="2"
      fill="var(--surface)"
      transform={`rotate(${rotation} ${x + 32} ${y + 3})`}
    />
  );
}

function SvgSign({
  signId,
  x,
  y,
  size,
  selected = false,
}: {
  signId: string;
  x: number;
  y: number;
  size: number;
  selected?: boolean;
}) {
  const sign = getSign(signId);
  return (
    <g>
      {selected && <circle cx={x + size / 2} cy={y + size / 2} r={size / 1.35} fill="var(--brand-tint)" />}
      {sign ? (
        <image href={asset(sign.image)} x={x} y={y} width={size} height={size} preserveAspectRatio="xMidYMid meet" />
      ) : (
        <SignFallback signId={signId} x={x} y={y} size={size} />
      )}
      <line x1={x + size / 2} y1={y + size} x2={x + size / 2} y2={y + size + 42} stroke="var(--text-muted)" strokeWidth="4" />
    </g>
  );
}

function SignFallback({ signId, x, y, size }: { signId: string; x: number; y: number; size: number }) {
  const isStop = signId === "302";
  const isYield = signId === "301";
  if (isStop) {
    return (
      <g>
        <circle cx={x + size / 2} cy={y + size / 2} r={size / 2} fill="var(--danger)" stroke="var(--surface)" strokeWidth="4" />
        <text x={x + size / 2} y={y + size / 2 + 5} textAnchor="middle" className="fill-surface text-[13px] font-bold">
          עצור
        </text>
      </g>
    );
  }
  if (isYield) {
    return (
      <g>
        <polygon
          points={`${x + size / 2},${y + size} ${x},${y} ${x + size},${y}`}
          fill="var(--surface)"
          stroke="var(--danger)"
          strokeWidth="5"
        />
      </g>
    );
  }
  return (
    <g>
      <rect x={x} y={y} width={size} height={size} rx="9" fill="var(--surface)" stroke="var(--border)" strokeWidth="3" />
      <text x={x + size / 2} y={y + size / 2 + 5} textAnchor="middle" className="fill-text text-[13px] font-bold">
        {signId}
      </text>
    </g>
  );
}

function Pedestrian({ x, y, visible }: { x: number; y: number; visible: boolean }) {
  if (!visible) return null;
  return (
    <g>
      <circle cx={x} cy={y} r="11" fill="var(--text)" />
      <line x1={x} y1={y + 12} x2={x} y2={y + 44} stroke="var(--text)" strokeWidth="6" strokeLinecap="round" />
      <line x1={x - 17} y1={y + 25} x2={x + 17} y2={y + 25} stroke="var(--text)" strokeWidth="5" strokeLinecap="round" />
      <line x1={x} y1={y + 44} x2={x - 16} y2={y + 66} stroke="var(--text)" strokeWidth="5" strokeLinecap="round" />
      <line x1={x} y1={y + 44} x2={x + 16} y2={y + 66} stroke="var(--text)" strokeWidth="5" strokeLinecap="round" />
      <text x={x} y={y + 88} textAnchor="middle" className="fill-text text-[12px] font-semibold">
        הולך רגל
      </text>
    </g>
  );
}

function LaneChangeArc() {
  return (
    <path
      d="M 362 288 C 398 252 446 235 500 218"
      fill="none"
      stroke="var(--success)"
      strokeWidth="8"
      strokeLinecap="round"
      strokeDasharray="12 10"
    />
  );
}

function SignalBlink({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="18" fill="var(--warn)" opacity=".28" />
      <path d={`M ${x - 18} ${y} L ${x + 16} ${y - 18} L ${x + 16} ${y + 18} Z`} fill="var(--warn)" />
      <text x={x - 24} y={y - 25} textAnchor="middle" className="fill-text text-[12px] font-semibold">
        איתות
      </text>
    </g>
  );
}

function MirrorPanel() {
  return (
    <g>
      <rect x="130" y="62" width="180" height="72" rx="16" fill="var(--surface)" stroke="var(--brand)" strokeWidth="3" />
      <text x="220" y="88" textAnchor="middle" className="fill-text text-[13px] font-bold">
        מראה פנימית
      </text>
      <rect x="178" y="100" width="44" height="18" rx="7" fill="var(--danger)" opacity=".9" />
      <text x="220" y="126" textAnchor="middle" className="fill-text-muted text-[11px] font-semibold">
        רכב מאחור נראה במראה
      </text>
    </g>
  );
}

function RiskHalo({ x, y }: { x: number; y: number }) {
  return <ellipse cx={x} cy={y} rx="72" ry="42" fill="var(--danger-tint)" stroke="var(--danger)" strokeWidth="3" />;
}

function ForbiddenMark({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r="31" fill="var(--danger-tint)" stroke="var(--danger)" strokeWidth="4" />
      <line x1={x - 16} y1={y - 16} x2={x + 16} y2={y + 16} stroke="var(--danger)" strokeWidth="6" strokeLinecap="round" />
      <line x1={x + 16} y1={y - 16} x2={x - 16} y2={y + 16} stroke="var(--danger)" strokeWidth="6" strokeLinecap="round" />
      <text x={x} y={y + 52} textAnchor="middle" className="fill-danger text-[12px] font-bold">
        {label}
      </text>
    </g>
  );
}

function Crosswalk({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width="72" height="74" fill="var(--surface)" opacity=".24" />
      {Array.from({ length: 5 }, (_, index) => (
        <rect key={index} x={x + index * 14 + 4} y={y + 3} width="7" height="68" fill="var(--surface)" />
      ))}
      <text x={x + 36} y={y + 96} textAnchor="middle" className="fill-text text-[12px] font-semibold">
        מעבר חצייה
      </text>
    </g>
  );
}

function BusStop({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width="44" height="44" rx="7" fill="var(--brand)" />
      <text x={x + 22} y={y + 28} textAnchor="middle" className="fill-surface text-[20px] font-bold">
        B
      </text>
      <line x1={x + 22} y1={y + 44} x2={x + 22} y2={y + 92} stroke="var(--text-muted)" strokeWidth="4" />
      <text x={x + 22} y={y + 112} textAnchor="middle" className="fill-text text-[12px] font-semibold">
        תחנה
      </text>
    </g>
  );
}

function Hydrant({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x - 9} y={y + 16} width="18" height="42" rx="5" fill="var(--danger)" />
      <circle cx={x} cy={y + 13} r="15" fill="var(--danger)" />
      <line x1={x - 22} y1={y + 31} x2={x + 22} y2={y + 31} stroke="var(--danger)" strokeWidth="8" strokeLinecap="round" />
      <text x={x} y={y + 82} textAnchor="middle" className="fill-text text-[12px] font-semibold">
        הידרנט
      </text>
    </g>
  );
}

function RailCrossing({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width="78" height="150" fill="var(--surface)" opacity=".18" />
      <line x1={x + 12} y1={y} x2={x + 66} y2={y + 150} stroke="var(--text)" strokeWidth="4" />
      <line x1={x + 66} y1={y} x2={x + 12} y2={y + 150} stroke="var(--text)" strokeWidth="4" />
      <text x={x + 39} y={y + 170} textAnchor="middle" className="fill-text text-[12px] font-semibold">
        מסילה
      </text>
    </g>
  );
}

function Tunnel({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M ${x} ${y + 150} L ${x} ${y + 55} A 42 42 0 0 1 ${x + 84} ${y + 55} L ${x + 84} ${y + 150} Z`} fill="var(--text-muted)" opacity=".55" />
      <path d={`M ${x + 19} ${y + 150} L ${x + 19} ${y + 64} A 23 23 0 0 1 ${x + 65} ${y + 64} L ${x + 65} ${y + 150} Z`} fill="var(--surface)" />
      <text x={x + 42} y={y + 170} textAnchor="middle" className="fill-text text-[12px] font-semibold">
        מנהרה
      </text>
    </g>
  );
}

interface ParkingTarget {
  id: string;
  button: string;
  label: string;
  x1: number;
  x2: number;
  y: number;
}

function Measurement({ target }: { target: ParkingTarget }) {
  return (
    <g>
      <rect x={target.x1} y={target.y - 24} width={target.x2 - target.x1} height="48" rx="14" fill="var(--brand-tint)" stroke="var(--brand)" strokeWidth="3" />
      <line x1={target.x1} y1={target.y} x2={target.x2} y2={target.y} stroke="var(--brand)" strokeWidth="5" strokeLinecap="round" />
      <line x1={target.x1} y1={target.y - 16} x2={target.x1} y2={target.y + 16} stroke="var(--brand)" strokeWidth="5" strokeLinecap="round" />
      <line x1={target.x2} y1={target.y - 16} x2={target.x2} y2={target.y + 16} stroke="var(--brand)" strokeWidth="5" strokeLinecap="round" />
      <text x={(target.x1 + target.x2) / 2} y={target.y - 34} textAnchor="middle" className="fill-brand text-[14px] font-bold">
        {target.label}
      </text>
    </g>
  );
}

function TrafficLight({ x, y, selected }: { x: number; y: number; selected: boolean }) {
  return (
    <g>
      {selected && <circle cx={x + 19} cy={y + 45} r="56" fill="var(--brand-tint)" />}
      <rect x={x} y={y} width="38" height="94" rx="12" fill="var(--text)" />
      <circle cx={x + 19} cy={y + 22} r="10" fill="var(--danger)" />
      <circle cx={x + 19} cy={y + 47} r="10" fill="var(--warn)" />
      <circle cx={x + 19} cy={y + 72} r="10" fill="var(--success)" />
      <line x1={x + 19} y1={y + 94} x2={x + 19} y2={y + 138} stroke="var(--text-muted)" strokeWidth="5" />
    </g>
  );
}

function TrafficLightState({ x, y, state }: { x: number; y: number; state: string }) {
  const active = {
    red: state === "red",
    yellow: state === "yellow_blink",
    green: state === "green" || state === "green_blink",
  };
  return (
    <g>
      {(state === "green_blink" || state === "yellow_blink") && (
        <circle
          cx={x + 25}
          cy={state === "green_blink" ? y + 104 : y + 68}
          r="28"
          fill={state === "green_blink" ? "var(--success-tint)" : "var(--brand-tint)"}
          stroke={state === "green_blink" ? "var(--success)" : "var(--warn)"}
          strokeWidth="3"
          strokeDasharray="7 6"
        />
      )}
      <rect x={x} y={y} width="50" height="134" rx="15" fill="var(--text)" />
      <circle cx={x + 25} cy={y + 28} r="16" fill={active.red ? "var(--danger)" : "var(--surface-2)"} />
      <circle cx={x + 25} cy={y + 68} r="16" fill={active.yellow ? "var(--warn)" : "var(--surface-2)"} />
      <circle cx={x + 25} cy={y + 108} r="16" fill={active.green ? "var(--success)" : "var(--surface-2)"} />
      <line x1={x + 25} y1={y + 134} x2={x + 25} y2={y + 180} stroke="var(--text-muted)" strokeWidth="5" />
    </g>
  );
}

function Barrier({ closed }: { closed: boolean }) {
  return (
    <g>
      <line x1="500" y1="156" x2="500" y2="288" stroke="var(--text-muted)" strokeWidth="5" />
      <rect x="488" y="150" width="24" height="32" rx="7" fill="var(--text-muted)" />
      <g transform={`rotate(${closed ? -32 : -76} 500 164)`}>
        <rect x="500" y="155" width="142" height="13" rx="5" fill="var(--surface)" stroke="var(--danger)" strokeWidth="3" />
        {Array.from({ length: 4 }, (_, index) => (
          <rect key={index} x={512 + index * 32} y="156" width="15" height="11" fill="var(--danger)" opacity=".82" />
        ))}
      </g>
    </g>
  );
}

function WarningBeacon({ x, y, active }: { x: number; y: number; active: boolean }) {
  return (
    <g>
      {active && <circle cx={x} cy={y} r="34" fill="var(--danger-tint)" stroke="var(--danger)" strokeWidth="3" />}
      <circle cx={x - 12} cy={y} r="11" fill={active ? "var(--danger)" : "var(--surface-2)"} stroke="var(--text-muted)" />
      <circle cx={x + 12} cy={y} r="11" fill={active ? "var(--danger)" : "var(--surface-2)"} stroke="var(--text-muted)" />
      <text x={x} y={y + 52} textAnchor="middle" className="fill-text text-[12px] font-bold">
        אות אזהרה
      </text>
    </g>
  );
}

function Train({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-58" y="0" width="116" height="62" rx="13" fill="var(--danger)" stroke="var(--surface)" strokeWidth="4" />
      <rect x="-42" y="12" width="28" height="20" rx="5" fill="var(--surface)" opacity=".78" />
      <rect x="-6" y="12" width="28" height="20" rx="5" fill="var(--surface)" opacity=".78" />
      <circle cx="-32" cy="68" r="8" fill="var(--text)" />
      <circle cx="32" cy="68" r="8" fill="var(--text)" />
      <text x="0" y="-12" textAnchor="middle" className="fill-danger text-[13px] font-bold">
        רכבת
      </text>
    </g>
  );
}

function CarBodyFront({
  x,
  y,
  high,
  low,
}: {
  x: number;
  y: number;
  high: boolean;
  low: boolean;
}) {
  return (
    <g>
      <path
        d={`M ${x - 118} ${y - 8} C ${x - 82} ${y - 64} ${x + 80} ${y - 64} ${x + 118} ${y - 8} L ${x + 104} ${y + 48} L ${x - 104} ${y + 48} Z`}
        fill="var(--brand)"
        stroke="var(--surface)"
        strokeWidth="4"
      />
      <rect x={x - 54} y={y - 42} width="108" height="32" rx="10" fill="var(--surface)" opacity=".55" />
      <circle cx={x - 72} cy={y + 20} r="13" fill={low || high ? "var(--warn)" : "var(--surface-2)"} />
      <circle cx={x + 72} cy={y + 20} r="13" fill={low || high ? "var(--warn)" : "var(--surface-2)"} />
      {(low || high) && (
        <>
          <path d={`M ${x - 84} ${y + 14} L ${x - 234} ${high ? y - 50 : y - 2} L ${x - 234} ${y + 74} Z`} fill="var(--warn)" opacity={high ? ".34" : ".2"} />
          <path d={`M ${x + 84} ${y + 14} L ${x + 234} ${high ? y - 50 : y - 2} L ${x + 234} ${y + 74} Z`} fill="var(--warn)" opacity={high ? ".34" : ".2"} />
        </>
      )}
    </g>
  );
}

function CarBodyRear({
  x,
  y,
  fog,
  reverse,
}: {
  x: number;
  y: number;
  fog: boolean;
  reverse: boolean;
}) {
  return (
    <g>
      <rect x={x - 104} y={y - 48} width="208" height="102" rx="28" fill="var(--text-muted)" stroke="var(--surface)" strokeWidth="4" />
      <rect x={x - 50} y={y - 34} width="100" height="38" rx="10" fill="var(--surface)" opacity=".48" />
      <circle cx={x - 76} cy={y + 22} r="13" fill={fog ? "var(--danger)" : "var(--surface-2)"} />
      <circle cx={x + 76} cy={y + 22} r="13" fill={fog ? "var(--danger)" : "var(--surface-2)"} />
      <rect x={x - 22} y={y + 16} width="44" height="18" rx="7" fill={reverse ? "var(--surface)" : "var(--surface-2)"} stroke="var(--border)" />
      {fog && <path d={`M ${x + 92} ${y + 12} C ${x + 142} ${y + 4} ${x + 168} ${y + 42} ${x + 214} ${y + 28}`} fill="none" stroke="var(--danger)" strokeWidth="8" strokeLinecap="round" opacity=".45" />}
      {reverse && <path d={`M ${x - 6} ${y + 54} L ${x - 70} ${y + 118} M ${x + 6} ${y + 54} L ${x + 70} ${y + 118}`} stroke="var(--surface)" strokeWidth="7" strokeLinecap="round" opacity=".75" />}
    </g>
  );
}

function DashboardLights({ mode }: { mode: string }) {
  return (
    <g>
      <rect x="292" y="54" width="216" height="82" rx="24" fill="var(--text)" />
      <circle cx="340" cy="95" r="22" fill={mode === "high" ? "var(--brand)" : "var(--surface-2)"} />
      <path d="M332 88 H358 M332 96 H356 M332 104 H352" stroke="var(--surface)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="400" cy="95" r="22" fill={mode === "fog" ? "var(--danger)" : "var(--surface-2)"} />
      <path d="M390 86 C410 86 418 104 392 108 M418 86 H438 M418 96 H434 M418 106 H438" stroke="var(--surface)" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="460" cy="95" r="22" fill={mode === "reverse" ? "var(--success)" : "var(--surface-2)"} />
      <text x="460" y="102" textAnchor="middle" className="fill-surface text-[18px] font-bold">
        R
      </text>
      <text x="400" y="154" textAnchor="middle" className="fill-text text-[13px] font-bold">
        לוח מחוונים
      </text>
    </g>
  );
}

function FlowBox({
  x,
  y,
  w,
  h,
  text,
  active = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  active?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="13"
        fill={active ? "var(--brand-tint)" : "var(--surface)"}
        stroke={active ? "var(--brand)" : "var(--border)"}
        strokeWidth="3"
      />
      <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle" className="fill-text text-[12px] font-bold">
        {text}
      </text>
    </g>
  );
}

function Diamond({ x, y, text, active = false }: { x: number; y: number; text: string; active?: boolean }) {
  return (
    <g>
      <polygon
        points={`${x},${y - 46} ${x + 70},${y} ${x},${y + 46} ${x - 70},${y}`}
        fill={active ? "var(--brand-tint)" : "var(--surface)"}
        stroke={active ? "var(--brand)" : "var(--border)"}
        strokeWidth="3"
      />
      <text x={x} y={y + 5} textAnchor="middle" className="fill-text text-[12px] font-bold">
        {text}
      </text>
    </g>
  );
}

function FlowPath({
  x,
  y,
  boxes,
  activeColor,
}: {
  x: number;
  y: number;
  boxes: string[];
  activeColor: string;
}) {
  const width = 150;
  const height = boxes.length > 4 ? 31 : 38;
  const gap = boxes.length > 4 ? 8 : 12;
  return (
    <g>
      {boxes.map((box, index) => {
        const top = y + index * (height + gap);
        return (
          <g key={`${box}-${index}`}>
            {index > 0 && <DirectionArrow x1={x + width / 2} y1={top - gap + 2} x2={x + width / 2} y2={top - 4} color={activeColor} />}
            <FlowBox x={x} y={top} w={width} h={height} text={box} active />
          </g>
        );
      })}
    </g>
  );
}

function Officer({ x, y, selected }: { x: number; y: number; selected: boolean }) {
  return (
    <g>
      {selected && <circle cx={x} cy={y + 32} r="58" fill="var(--brand-tint)" stroke="var(--brand)" strokeWidth="3" />}
      <circle cx={x} cy={y} r="14" fill="var(--text)" />
      <line x1={x} y1={y + 15} x2={x} y2={y + 58} stroke="var(--text)" strokeWidth="7" strokeLinecap="round" />
      <line x1={x - 34} y1={y + 28} x2={x + 34} y2={y + 18} stroke="var(--text)" strokeWidth="6" strokeLinecap="round" />
      <line x1={x} y1={y + 58} x2={x - 20} y2={y + 90} stroke="var(--text)" strokeWidth="6" strokeLinecap="round" />
      <line x1={x} y1={y + 58} x2={x + 20} y2={y + 90} stroke="var(--text)" strokeWidth="6" strokeLinecap="round" />
      <text x={x} y={y + 118} textAnchor="middle" className="fill-text text-[12px] font-bold">
        שוטר
      </text>
    </g>
  );
}

function PriorityStack({ selected }: { selected: string | null }) {
  const rows = [
    ["officer", "1", "שוטר"],
    ["traffic_light", "2", "רמזור"],
    ["sign", "3", "תמרור"],
    ["rules", "4", "כללים"],
  ];
  return (
    <g>
      <rect x="590" y="58" width="130" height="124" rx="16" fill="var(--surface)" stroke="var(--border)" />
      {rows.map(([id, rank, label], index) => (
        <g key={id}>
          <rect
            x="604"
            y={72 + index * 27}
            width="102"
            height="22"
            rx="9"
            fill={selected === id ? "var(--brand-tint)" : "var(--surface-2)"}
            stroke={selected === id ? "var(--brand)" : "var(--border)"}
          />
          <text x="690" y={88 + index * 27} textAnchor="end" className="fill-text text-[11px] font-bold">
            {rank}. {label}
          </text>
        </g>
      ))}
    </g>
  );
}

function RoundaboutInset() {
  return (
    <g>
      <circle cx="182" cy="92" r="52" fill="var(--surface)" stroke="var(--brand)" strokeWidth="4" />
      <circle cx="182" cy="92" r="22" fill="var(--surface-2)" stroke="var(--border)" />
      <DirectionArrow x1={144} y1={92} x2={162} y2={58} color="var(--brand)" />
      <SvgSign signId="303" x={118} y={126} size={42} selected />
    </g>
  );
}

function StopHalo() {
  return <rect x="358" y="282" width="84" height="36" rx="12" fill="var(--danger-tint)" stroke="var(--danger)" strokeWidth="3" />;
}

function VisualButton({
  active,
  tone = "neutral",
  onClick,
  children,
}: {
  active: boolean;
  tone?: "neutral" | "success" | "danger";
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-[44px] rounded-btn border px-3 py-2 text-[14px] font-semibold transition-colors",
        active && tone === "neutral" && "border-brand bg-brand-tint text-brand",
        active && tone === "success" && "border-success bg-success-tint text-success",
        active && tone === "danger" && "border-danger bg-danger-tint text-danger",
        !active && "border-border bg-surface text-text-muted hover:bg-surface-2",
      )}
    >
      {children}
    </button>
  );
}

function classifyVisualSpec(spec: ManualVisualSpec): ManualVisualFamily {
  if (isManualVisualFamily(spec.visual_family)) return spec.visual_family;

  const haystack = specSearchText(spec);
  const type = String(spec.type ?? "").toLowerCase();
  if (/overtak|עקיפה|לעקוף/.test(haystack)) {
    return "overtaking";
  }
  if (/rail|מסילה|רכבת/.test(haystack)) {
    return "railway_crossing";
  }
  if (/dashboard_and_car_lights|vehicle_light|פנס|פנסים|אורות|נורות אזהרה/.test(haystack)) {
    return "vehicle_lights";
  }
  if (/speed_risk|stopping_distance|reaction|braking|מהירות|מרחק עצירה|זמן תגובה|סיכון/.test(haystack)) {
    return "speed_risk";
  }
  if (/decision_tree|decision_flow|flowchart|תרשים החלטה/.test(haystack)) {
    return "decision_flow";
  }
  if (/traffic_light|רמזור|רמזורים/.test(haystack)) {
    return "traffic_lights";
  }
  if (/parking|חניה|לחנות|חנות|מרחקי חניה|אסור לחנות/.test(haystack)) {
    return "parking_distance";
  }
  if (/priority_ladder|priority_junction|sign_priority|sign_comparison|מדרג הציות/.test(haystack)) {
    return "sign_priority";
  }
  if (/junction|intersection/.test(type)) {
    return "interactive_junction";
  }
  if (/lane_change|lane_choice|lane_diagram|lane-change/.test(type) || /סטייה מנתיב|מעבר בטוח בין נתיבים/.test(haystack)) {
    return "lane_change";
  }
  if (/junction|intersection|צומת|right.of.way|זכות קדימה/.test(haystack)) {
    return "interactive_junction";
  }
  return "generic_sequence";
}

function isManualVisualFamily(value: unknown): value is ManualVisualFamily {
  return (
    value === "interactive_junction" ||
    value === "lane_change" ||
    value === "parking_distance" ||
    value === "sign_priority" ||
    value === "speed_risk" ||
    value === "traffic_lights" ||
    value === "overtaking" ||
    value === "railway_crossing" ||
    value === "vehicle_lights" ||
    value === "decision_flow" ||
    value === "generic_sequence"
  );
}

function rendererLabel(family: ManualVisualFamily): string {
  if (family === "interactive_junction") return "interactive_junction";
  if (family === "lane_change") return "lane_change";
  if (family === "parking_distance") return "parking_distance";
  if (family === "sign_priority") return "sign_priority";
  if (family === "speed_risk") return "speed_risk";
  if (family === "traffic_lights") return "traffic_lights";
  if (family === "overtaking") return "overtaking";
  if (family === "railway_crossing") return "railway_crossing";
  if (family === "vehicle_lights") return "vehicle_lights";
  if (family === "decision_flow") return "decision_flow";
  return "generic_sequence";
}

function junctionChoices(spec: ManualVisualSpec): Choice[] {
  const candidates: Choice[] = [];
  if (hasObject(spec, "right_car") || hasPosition(spec, "right_approach")) {
    candidates.push({ id: "right_car", label: "הרכב מימין", correct: true });
  }
  if (hasObject(spec, "cross_traffic_car") || hasObject(spec, "cross_traffic_left")) {
    candidates.push({ id: "cross_traffic_car", label: "התנועה החוצה", correct: !candidates.some((choice) => choice.correct) });
  }
  if (hasObject(spec, "right_side")) {
    candidates.push({ id: "right_side", label: "הרכב שמימין", correct: !candidates.some((choice) => choice.correct) });
  }
  if (hasObject(spec, "opposite_car") || hasObject(spec, "oncoming")) {
    candidates.push({ id: hasObject(spec, "opposite_car") ? "opposite_car" : "oncoming", label: "הרכב ממול", correct: false });
  }
  candidates.push({ id: "student_car", label: "הרכב שלי", correct: false });
  return candidates.slice(0, 4);
}

function parkingTargets(spec: ManualVisualSpec): ParkingTarget[] {
  const labelsByTarget = new Map(
    normalizedStepRecords(spec)
      .map((step) => [stringField(step, "target"), stringField(step, "label")] as const)
      .filter(([target, label]) => target && label),
  );

  return [
    {
      id: "hydrant",
      button: "הידרנט",
      label: labelsByTarget.get("hydrant") ?? "2 מ'",
      x1: 94,
      x2: 154,
      y: 94,
    },
    {
      id: "stop_line",
      button: "קו עצירה",
      label: labelsByTarget.get("stop_line") ?? "12 מ' לפני קו העצירה",
      x1: 286,
      x2: 350,
      y: 108,
    },
    {
      id: "crosswalk",
      button: "מעבר חצייה",
      label: labelsByTarget.get("crosswalk") ?? "על מעבר החצייה + 12 מ' לפניו",
      x1: 332,
      x2: 450,
      y: 124,
    },
    {
      id: "bus_stop_sign",
      button: "תחנת אוטובוס",
      label: labelsByTarget.get("bus_stop_sign") ?? "20 מ' לפני התמרור ו-20 מ' אחריו",
      x1: 458,
      x2: 584,
      y: 92,
    },
    {
      id: "rail_crossing",
      button: "מסילה",
      label: labelsByTarget.get("rail_crossing") ?? "20 מ' לפני המפגש ו-20 מ' אחריו",
      x1: 584,
      x2: 704,
      y: 102,
    },
    {
      id: "tunnel_portal",
      button: "מנהרה",
      label: labelsByTarget.get("tunnel_portal") ?? "בתוך המנהרה + 50 מ' לפניה ולאחריה",
      x1: 670,
      x2: 768,
      y: 112,
    },
  ];
}

function objectRecords(spec: ManualVisualSpec): SpecRecord[] {
  return Array.isArray(spec.objects) ? spec.objects.filter(isRecord) : [];
}

function normalizedStepRecords(spec: ManualVisualSpec): SpecRecord[] {
  return Array.isArray(spec.animation_steps)
    ? spec.animation_steps.filter(isRecord)
    : [];
}

function normalizedSteps(spec: ManualVisualSpec): string[] {
  if (!Array.isArray(spec.animation_steps)) return [];
  return spec.animation_steps.map((step) => {
    if (typeof step === "string") return step;
    if (!isRecord(step)) return String(step);
    return (
      stringField(step, "label") ??
      stringField(step, "caption") ??
      stringField(step, "note") ??
      stringField(step, "details") ??
      stringField(step, "text") ??
      stringField(step, "action") ??
      stringField(step, "effect") ??
      JSON.stringify(step)
    );
  });
}

function hasObject(spec: ManualVisualSpec, id: string): boolean {
  return objectRecords(spec).some((object) => stringField(object, "id") === id);
}

function hasPosition(spec: ManualVisualSpec, position: string): boolean {
  return objectRecords(spec).some((object) => stringField(object, "position") === position);
}

function includesSpecText(spec: ManualVisualSpec, text: string): boolean {
  return specSearchText(spec).includes(text);
}

function specSearchText(spec: ManualVisualSpec): string {
  return JSON.stringify(spec).toLowerCase();
}

function stringField(record: SpecRecord, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function isRecord(value: unknown): value is SpecRecord {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
