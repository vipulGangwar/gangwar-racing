#!/usr/bin/env python3
"""
Sunset Coupe '74 — Vehicle Blueprint & Proportion Validator
Validates all playable hero cars and traffic vehicles against car-designer
proportion rules and writes the validated catalog to cars/catalog.json.
"""

import json
import os
import sys
from dataclasses import asdict, dataclass
from typing import Dict, List, Tuple


@dataclass
class WheelSpec:
    front_radius: float
    front_width: float
    rear_radius: float
    rear_width: float
    front_z: float
    rear_z: float
    front_track_half: float
    rear_track_half: float


@dataclass
class DimensionsSpec:
    length: float
    width: float
    height: float
    ground_clearance: float
    wheelbase: float
    front_overhang: float
    rear_overhang: float
    track_avg: float
    wheel_diameter_avg: float


@dataclass
class VehicleBlueprint:
    id: str
    name: str
    era: str
    category: str          # "hero" | "traffic"
    archetype: str         # "sports" | "supercar" | "rally" | "muscle" | "suv" | "sedan"
    desc: str
    mass: float
    topSpeedMult: float
    accelMult: float
    gripMult: float
    driftMult: float
    offroadMult: float
    defaultBodyHex: str
    defaultStripeHex: str
    dimensions: DimensionsSpec
    wheels: WheelSpec


# Proportion rules derived from car-designer skill references (patterns.md / validations.md)
# Note: Stylized 3D arcade proportions allow slightly bolder wheel-to-body ratios (+0.12 headroom)
# while enforcing realistic wheelbase, overhang balance, and track-to-width stance.
PROPORTION_RULES: Dict[str, Dict[str, Tuple[float, float]]] = {
    "sports": {
        "wbr": (0.35, 0.56),
        "wheelbase_ratio": (0.55, 0.65),
        "track_to_width": (0.88, 1.04),
        "max_overhang_diff": (0.0, 0.10),
    },
    "supercar": {
        "wbr": (0.40, 0.68),
        "wheelbase_ratio": (0.55, 0.65),
        "track_to_width": (0.88, 1.05),
        "max_overhang_diff": (0.0, 0.10),
    },
    "rally": {
        "wbr": (0.36, 0.56),
        "wheelbase_ratio": (0.55, 0.65),
        "track_to_width": (0.88, 1.05),
        "max_overhang_diff": (0.0, 0.10),
    },
    "muscle": {
        "wbr": (0.32, 0.56),
        "wheelbase_ratio": (0.55, 0.65),
        "track_to_width": (0.88, 1.04),
        "max_overhang_diff": (0.0, 0.10),
    },
    "suv": {
        "wbr": (0.28, 0.46),
        "wheelbase_ratio": (0.55, 0.64),
        "track_to_width": (0.86, 1.04),
        "max_overhang_diff": (0.0, 0.10),
    },
    "sedan": {
        "wbr": (0.34, 0.54),
        "wheelbase_ratio": (0.55, 0.63),
        "track_to_width": (0.88, 1.04),
        "max_overhang_diff": (0.0, 0.10),
    },
}


def make_blueprint(
    id: str,
    name: str,
    era: str,
    category: str,
    archetype: str,
    desc: str,
    mass: float,
    topSpeedMult: float,
    accelMult: float,
    gripMult: float,
    driftMult: float,
    offroadMult: float,
    defaultBodyHex: str,
    defaultStripeHex: str,
    length: float,
    width: float,
    height: float,
    ground_clearance: float,
    wheels: WheelSpec,
) -> VehicleBlueprint:
    wheelbase = round(wheels.rear_z - wheels.front_z, 3)
    half_len = length / 2.0
    front_overhang = round(half_len + wheels.front_z, 3)
    rear_overhang = round(half_len - wheels.rear_z, 3)
    track_avg = round(wheels.front_track_half + wheels.rear_track_half, 3)
    wheel_diameter_avg = round(wheels.front_radius + wheels.rear_radius, 3)

    dims = DimensionsSpec(
        length=length,
        width=width,
        height=height,
        ground_clearance=ground_clearance,
        wheelbase=wheelbase,
        front_overhang=front_overhang,
        rear_overhang=rear_overhang,
        track_avg=track_avg,
        wheel_diameter_avg=wheel_diameter_avg,
    )
    return VehicleBlueprint(
        id=id,
        name=name,
        era=era,
        category=category,
        archetype=archetype,
        desc=desc,
        mass=mass,
        topSpeedMult=topSpeedMult,
        accelMult=accelMult,
        gripMult=gripMult,
        driftMult=driftMult,
        offroadMult=offroadMult,
        defaultBodyHex=defaultBodyHex,
        defaultStripeHex=defaultStripeHex,
        dimensions=dims,
        wheels=wheels,
    )


def validate_vehicle(v: VehicleBlueprint) -> Tuple[bool, Dict[str, float], List[str]]:
    rules = PROPORTION_RULES[v.archetype]
    d = v.dimensions

    wbr = d.wheel_diameter_avg / d.height
    wb_ratio = d.wheelbase / d.length
    track_stance = d.track_avg / d.width
    overhang_diff = abs(d.front_overhang - d.rear_overhang) / d.length

    metrics = {
        "wheel_to_body_ratio": round(wbr, 3),
        "wheelbase_to_length_ratio": round(wb_ratio, 3),
        "track_to_width_stance": round(track_stance, 3),
        "overhang_balance_delta": round(overhang_diff, 3),
    }

    errors: List[str] = []
    if not (rules["wbr"][0] <= wbr <= rules["wbr"][1]):
        errors.append(
            f"WBR {wbr:.3f} outside {rules['wbr']} for archetype '{v.archetype}'"
        )
    if not (rules["wheelbase_ratio"][0] <= wb_ratio <= rules["wheelbase_ratio"][1]):
        errors.append(
            f"Wheelbase/Length {wb_ratio:.3f} outside {rules['wheelbase_ratio']}"
        )
    if not (rules["track_to_width"][0] <= track_stance <= rules["track_to_width"][1]):
        errors.append(
            f"Track/Width {track_stance:.3f} outside {rules['track_to_width']}"
        )
    if overhang_diff > rules["max_overhang_diff"][1]:
        errors.append(
            f"Overhang imbalance {overhang_diff:.3f} > {rules['max_overhang_diff'][1]}"
        )
    if d.front_overhang <= 0.35 or d.rear_overhang <= 0.35:
        errors.append(
            f"Overhangs too short (F={d.front_overhang:.2f}, R={d.rear_overhang:.2f})"
        )

    return len(errors) == 0, metrics, errors


def build_blueprints() -> List[VehicleBlueprint]:
    return [
        # ---------------- HERO CARS (4) ----------------
        make_blueprint(
            id="coupe74",
            name="Sunset Coupe '74",
            era="1974",
            category="hero",
            archetype="sports",
            desc="Balanced 1974 fastback muscle coupe with ducktail spoiler and twin racing stripes.",
            mass=1.0,
            topSpeedMult=1.0,
            accelMult=1.0,
            gripMult=1.0,
            driftMult=1.0,
            offroadMult=1.0,
            defaultBodyHex="#d93829",
            defaultStripeHex="#fff3d6",
            length=4.96,
            width=2.08,
            height=1.44,
            ground_clearance=0.28,
            wheels=WheelSpec(
                front_radius=0.37,
                front_width=0.26,
                rear_radius=0.39,
                rear_width=0.31,
                front_z=-1.52,
                rear_z=1.44,
                front_track_half=1.01,
                rear_track_half=1.03,
            ),
        ),
        make_blueprint(
            id="wedge82",
            name="Apex Wedge '82",
            era="1982",
            category="hero",
            archetype="supercar",
            desc="Low-slung 1980s Italian wedge supercar with pop-up pods, rear louvers, GT wing & quad pipes.",
            mass=0.92,
            topSpeedMult=1.14,
            accelMult=1.10,
            gripMult=1.12,
            driftMult=0.94,
            offroadMult=0.82,
            defaultBodyHex="#f4b41a",
            defaultStripeHex="#17191f",
            length=4.68,
            width=2.10,
            height=1.18,
            ground_clearance=0.18,
            wheels=WheelSpec(
                front_radius=0.36,
                front_width=0.27,
                rear_radius=0.39,
                rear_width=0.34,
                front_z=-1.38,
                rear_z=1.36,
                front_track_half=1.01,
                rear_track_half=1.05,
            ),
        ),
        make_blueprint(
            id="rally78",
            name="Baja Interceptor '78",
            era="1978",
            category="hero",
            archetype="rally",
            desc="Lifted wide-body 1978 rally coupe with bullbar, roof light pod, skid plate & knobby tires.",
            mass=1.08,
            topSpeedMult=0.97,
            accelMult=1.06,
            gripMult=1.05,
            driftMult=1.16,
            offroadMult=1.28,
            defaultBodyHex="#1e6fb8",
            defaultStripeHex="#ffcf33",
            length=4.64,
            width=2.08,
            height=1.56,
            ground_clearance=0.38,
            wheels=WheelSpec(
                front_radius=0.41,
                front_width=0.30,
                rear_radius=0.41,
                rear_width=0.32,
                front_z=-1.40,
                rear_z=1.38,
                front_track_half=1.03,
                rear_track_half=1.03,
            ),
        ),
        make_blueprint(
            id="interceptor71",
            name="V8 Pursuit '71",
            era="1971",
            category="hero",
            archetype="muscle",
            desc="Heavy menacing muscle interceptor with chrome supercharger blower, pushbar & wide drag slicks.",
            mass=1.24,
            topSpeedMult=1.08,
            accelMult=1.14,
            gripMult=0.94,
            driftMult=1.12,
            offroadMult=0.95,
            defaultBodyHex="#1c1f26",
            defaultStripeHex="#d63031",
            length=5.12,
            width=2.08,
            height=1.42,
            ground_clearance=0.25,
            wheels=WheelSpec(
                front_radius=0.37,
                front_width=0.26,
                rear_radius=0.41,
                rear_width=0.36,
                front_z=-1.56,
                rear_z=1.48,
                front_track_half=1.01,
                rear_track_half=1.04,
            ),
        ),
        # ---------------- TRAFFIC FLEET (3) ----------------
        make_blueprint(
            id="sports",
            name="80s Wedge Sports",
            era="1984",
            category="traffic",
            archetype="sports",
            desc="Sleek 80s low-slung sports coupe for fast highway lane traffic.",
            mass=0.95,
            topSpeedMult=1.05,
            accelMult=1.02,
            gripMult=1.04,
            driftMult=1.0,
            offroadMult=0.85,
            defaultBodyHex="#e63946",
            defaultStripeHex="#1d1e22",
            length=4.46,
            width=1.92,
            height=1.26,
            ground_clearance=0.22,
            wheels=WheelSpec(
                front_radius=0.35,
                front_width=0.25,
                rear_radius=0.35,
                rear_width=0.27,
                front_z=-1.34,
                rear_z=1.34,
                front_track_half=0.94,
                rear_track_half=0.94,
            ),
        ),
        make_blueprint(
            id="suv",
            name="Classic 4x4 SUV",
            era="1986",
            category="traffic",
            archetype="suv",
            desc="Boxy 4x4 utility vehicle with roof rack and rear-mounted spare tire.",
            mass=1.55,
            topSpeedMult=0.88,
            accelMult=0.85,
            gripMult=0.95,
            driftMult=0.82,
            offroadMult=1.22,
            defaultBodyHex="#3b6e52",
            defaultStripeHex="#d8cfc0",
            length=4.78,
            width=2.04,
            height=1.88,
            ground_clearance=0.36,
            wheels=WheelSpec(
                front_radius=0.41,
                front_width=0.28,
                rear_radius=0.41,
                rear_width=0.28,
                front_z=-1.46,
                rear_z=1.42,
                front_track_half=1.00,
                rear_track_half=1.00,
            ),
        ),
        make_blueprint(
            id="police",
            name="Highway Patrol Cruiser",
            era="1979",
            category="traffic",
            archetype="sedan",
            desc="Retro 70s/80s highway patrol cruiser with pushbar, two-tone doors & red/blue lightbar.",
            mass=1.25,
            topSpeedMult=1.04,
            accelMult=1.02,
            gripMult=1.0,
            driftMult=1.02,
            offroadMult=0.92,
            defaultBodyHex="#16181e",
            defaultStripeHex="#f4f5f7",
            length=4.92,
            width=1.98,
            height=1.44,
            ground_clearance=0.26,
            wheels=WheelSpec(
                front_radius=0.36,
                front_width=0.26,
                rear_radius=0.36,
                rear_width=0.26,
                front_z=-1.44,
                rear_z=1.44,
                front_track_half=0.97,
                rear_track_half=0.97,
            ),
        ),
    ]


def main() -> int:
    blueprints = build_blueprints()
    all_passed = True
    catalog_entries = []

    print("=" * 78)
    print("SUNSET COUPE '74 — VEHICLE PROPORTION VALIDATION REPORT")
    print("=" * 78)
    print(
        f"{'ID':<14} {'CAT':<8} {'ARCH':<9} {'WBR':>6} {'WB/L':>6} {'TRK/W':>6} {'OHΔ':>6}  STATUS"
    )
    print("-" * 78)

    for bp in blueprints:
        ok, metrics, errors = validate_vehicle(bp)
        status = "PASS" if ok else "FAIL"
        print(
            f"{bp.id:<14} {bp.category:<8} {bp.archetype:<9} "
            f"{metrics['wheel_to_body_ratio']:>6.3f} "
            f"{metrics['wheelbase_to_length_ratio']:>6.3f} "
            f"{metrics['track_to_width_stance']:>6.3f} "
            f"{metrics['overhang_balance_delta']:>6.3f}  {status}"
        )
        if not ok:
            all_passed = False
            for err in errors:
                print(f"   -> ERROR: {err}")

        entry = asdict(bp)
        entry["validation"] = {"passed": ok, "metrics": metrics, "errors": errors}
        catalog_entries.append(entry)

    print("-" * 78)

    if not all_passed:
        print("VALIDATION FAILED. Fix proportion errors before writing catalog.json.")
        return 1

    out_dir = os.path.dirname(os.path.abspath(__file__))
    out_path = os.path.join(out_dir, "catalog.json")
    payload = {
        "version": 1,
        "hero_cars": [e for e in catalog_entries if e["category"] == "hero"],
        "traffic_cars": [e for e in catalog_entries if e["category"] == "traffic"],
        "vehicles": {e["id"]: e for e in catalog_entries},
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)

    print(f"ALL {len(blueprints)} VEHICLES PASSED. Wrote {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
