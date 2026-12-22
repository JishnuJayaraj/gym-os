"""Preset templates and programs. Seeded once; the user owns them afterwards."""

# Movement slots: default exercise first, then the alternatives offered for that slot.
SLOT = {
    "knee": ["leg-press", "hack-squat", "pendulum-squat", "belt-squat", "smith-machine-squat", "cable-goblet-squat"],
    "knee2": ["hack-squat", "leg-press", "v-squat-machine", "lying-squat-machine", "smith-split-squat"],
    "hpush": ["machine-chest-press", "selectorized-incline-press", "seated-cable-chest-press", "smith-machine-bench-press", "plate-loaded-chest-press"],
    "incline": ["selectorized-incline-press", "incline-chest-press-machine", "incline-cable-chest-press", "smith-machine-incline-press"],
    "fly": ["pec-deck-machine-fly", "cable-crossover", "low-to-high-cable-fly", "single-arm-cable-fly"],
    "vpush": ["machine-shoulder-press", "plate-loaded-shoulder-press", "cable-shoulder-press", "smith-machine-shoulder-press"],
    "hpull": ["seated-cable-row", "chest-supported-row-machine", "iso-lateral-row-machine", "chest-supported-t-bar-row"],
    "vpull": ["wide-grip-lat-pulldown", "v-bar-lat-pulldown", "lat-pulldown-machine", "assisted-pull-up-machine", "close-grip-lat-pulldown"],
    "hipext": ["hip-thrust-machine", "cable-pull-through", "smith-machine-hip-thrust", "back-extension-45"],
    "glute": ["glute-kickback-machine", "cable-glute-kickback", "hip-thrust-machine", "hip-abduction-machine"],
    "hinge": ["cable-pull-through", "smith-romanian-deadlift", "dumbbell-romanian-deadlift", "cable-deadlift"],
    "kflex": ["seated-leg-curl", "lying-leg-curl", "standing-leg-curl"],
    "kext": ["leg-extension", "single-leg-extension"],
    "rear": ["reverse-pec-deck", "face-pull", "cable-rear-delt-fly", "rope-rear-delt-row"],
    "lateral": ["lateral-raise-machine", "cable-lateral-raise", "seated-cable-lateral-raise", "dumbbell-lateral-raise"],
    "curl": ["machine-biceps-curl", "cable-biceps-curl", "rope-hammer-curl", "machine-preacher-curl", "bayesian-cable-curl"],
    "tri": ["rope-triceps-pushdown", "triceps-pushdown", "machine-triceps-extension", "rope-overhead-triceps-extension"],
    "tri2": ["rope-overhead-triceps-extension", "machine-triceps-extension", "v-bar-triceps-pushdown", "single-arm-pushdown"],
    "calf": ["standing-calf-raise-machine", "seated-calf-raise", "leg-press-calf-raise", "seated-calf-press-machine"],
    "abs": ["abdominal-crunch-machine", "cable-crunch", "captain-s-chair-knee-raise", "crunch"],
    "antirot": ["pallof-press", "side-plank", "cable-wood-chop", "rotary-torso-machine"],
    "abduct": ["hip-abduction-machine", "cable-hip-abduction", "band-monster-walk"],
    "adduct": ["hip-adduction-machine", "cable-hip-adduction"],
    "straight": ["straight-arm-pulldown", "rope-straight-arm-pulldown"],
}


def s(key, sets, lo, hi, rest, warmup_sets=0, choices=None):
    ids = choices or SLOT[key]
    return {"exercise_id": ids[0], "alternative_ids": ids[1:], "sets": sets, "rep_min": lo, "rep_max": hi,
            "rest_s": rest, "rir": 2, "warmup_sets": warmup_sets, "duration_s": 0, "notes": ""}


def big(key, sets=2):
    return s(key, sets, 8, 12, 120, warmup_sets=1)


def small(key, sets=2, lo=10, hi=15):
    return s(key, sets, lo, hi, 75)


def timed(exercise_id, seconds, alternatives=()):
    return {"exercise_id": exercise_id, "alternative_ids": list(alternatives), "sets": 1, "rep_min": 1, "rep_max": 1,
            "rest_s": 0, "rir": 3, "warmup_sets": 0, "duration_s": seconds, "notes": ""}


CARDIO = ["rowing-machine", "stationary-bike", "elliptical", "treadmill-walk", "stair-climber", "recumbent-bike"]
WARMUPS = {
    "warmup-standard": ("Standard warm-up", "Easy cardio, then dynamic movements.", [
        timed(CARDIO[1], 360, [c for c in CARDIO if c != CARDIO[1]]),
        s("", 1, 10, 10, 0, choices=["arm-circles"]), s("", 1, 10, 10, 0, choices=["arm-swings"]),
        s("", 1, 10, 10, 0, choices=["bodyweight-squat"]), s("", 1, 10, 10, 0, choices=["hip-hinge-drill"]),
        s("", 1, 8, 8, 0, choices=["knee-to-wall-ankle-rock"]), s("", 1, 15, 15, 0, choices=["band-pull-apart"]),
    ]),
}
COOLDOWNS = {
    "cooldown-standard": ("Standard cool-down", "Easy cardio and gentle stretching.", [
        timed("easy-cool-down-cardio", 240, CARDIO), timed("chest-and-shoulder-stretch", 45),
        timed("hip-flexor-stretch", 45), timed("seated-hamstring-stretch", 45), timed("child-s-pose", 45),
    ]),
}

WORKOUTS = {
    "full-a": ("Full Body A — Push emphasis", "Chest, shoulders and triceps first.",
               [big("knee", 3), big("hpush", 3), big("hpull"), small("hipext", 2, 8, 12), big("vpush"), small("tri"), small("abs")]),
    "full-b": ("Full Body B — Pull emphasis", "Back and biceps focus.",
               [small("hinge", 2, 8, 12), big("vpull", 3), big("incline"), big("hpull"), big("knee2"), small("rear"), small("curl")]),
    "full-c": ("Full Body C — Legs and core", "Legs, glutes and core with upper-body maintenance.",
               [big("knee", 3), small("kflex"), small("glute"), big("hpush"), big("vpull"), small("lateral"), small("calf"), small("abs")]),
    "two-a": ("Two-Day A", "Full body.", [big("knee", 3), big("hpush", 3), big("vpull", 3), small("kflex"), small("lateral"), small("curl"), small("abs")]),
    "two-b": ("Two-Day B", "Full body.", [big("hipext", 3), big("incline", 3), big("hpull", 3), small("kext"), small("rear"), small("tri"), small("antirot")]),
    "upper-a": ("Upper A", "Chest and back.", [big("hpush", 3), big("vpull", 3), big("vpush"), big("hpull"), small("curl"), small("tri")]),
    "lower-a": ("Lower A", "Quads focus.", [big("knee", 3), small("kflex", 3), small("kext"), small("abduct"), small("calf", 3), small("abs")]),
    "upper-b": ("Upper B", "Shoulders and arms.", [big("incline", 3), big("hpull", 3), small("fly"), small("lateral", 3), small("rear"), small("curl"), small("tri2")]),
    "lower-b": ("Lower B", "Glutes and hamstrings.", [big("hipext", 3), big("knee2"), small("kflex"), small("adduct"), small("calf", 3), small("antirot")]),
    "push": ("Push", "Chest, shoulders, triceps.", [big("hpush", 3), big("incline"), big("vpush"), small("fly"), small("lateral", 3), small("tri"), small("tri2")]),
    "pull": ("Pull", "Back, rear delts, biceps.", [big("vpull", 3), big("hpull", 3), small("straight"), small("rear"), small("curl", 3), small("abs")]),
    "legs": ("Legs", "Full lower body.", [big("knee", 3), big("hipext"), small("kflex", 3), small("kext"), small("calf", 3), small("abduct")]),
    "machine": ("Machine-only Full Body", "Every slot is a machine.",
                [s("", 2, 8, 12, 120, 1, ["leg-press", "hack-squat"]),
                 s("", 2, 8, 12, 120, 1, ["machine-chest-press", "plate-loaded-chest-press"]),
                 s("", 2, 8, 12, 120, 1, ["lat-pulldown-machine", "assisted-pull-up-machine"]),
                 s("", 2, 8, 12, 120, 0, ["chest-supported-row-machine", "iso-lateral-row-machine"]),
                 small("kflex"), s("", 2, 8, 12, 90, 0, ["machine-shoulder-press"]), s("", 2, 10, 15, 75, 0, ["pec-deck-machine-fly"])]),
    "cable": ("Cable-focused Full Body", "Mostly cable stations.",
              [s("", 3, 10, 12, 90, 1, ["cable-goblet-squat", "leg-press"]), s("", 3, 8, 12, 90, 1, ["seated-cable-chest-press", "standing-cable-chest-press"]),
               s("", 3, 8, 12, 90, 0, ["seated-cable-row"]), small("hinge"), small("straight"),
               s("", 2, 10, 15, 60, 0, ["cable-lateral-raise"]), s("", 2, 10, 15, 60, 0, ["cable-biceps-curl"]), small("tri"), small("antirot")]),
    "upper-focus": ("Upper Body Emphasis", "Chest, shoulders and arms get extra work.",
                    [big("hpush", 3), big("vpull", 3), big("incline"), small("fly"), small("lateral", 3), small("curl", 3), small("tri", 3)]),
    "short": ("30-Minute Express", "Five big movements.", [big("knee"), big("hpush"), big("vpull"), big("hpull"), small("abs")]),
    "standard": ("60-Minute Standard", "Balanced full body.",
                 [big("knee", 3), big("hpush", 3), big("hpull", 3), small("kflex"), big("vpush"), small("curl"), small("tri"), small("calf")]),
    "recovery": ("Low-Fatigue Recovery", "Light loads, stay far from failure.",
                 [s("", 2, 12, 15, 60, 0, ["leg-press"]), s("", 2, 12, 15, 60, 0, ["machine-chest-press"]),
                  s("", 2, 12, 15, 60, 0, ["seated-cable-row"]), s("", 2, 12, 15, 60, 0, ["face-pull"]), small("antirot")]),
    "cardio-mobility": ("Cardio and Mobility", "Steady cardio and stretching.",
                        [timed("elliptical", 1200, CARDIO), timed("world-s-greatest-stretch", 60), timed("hip-flexor-stretch", 60),
                         timed("chest-and-shoulder-stretch", 60), timed("cat-stretch", 60)]),
}

PROGRAMS = {
    "beginner-3": ("Beginner Muscle Building", "Three full-body days per week.", [(0, "full-a"), (2, "full-b"), (4, "full-c")]),
    "beginner-2": ("Two-Day Full Body", "For busy weeks.", [(0, "two-a"), (3, "two-b")]),
    "upper-lower": ("Four-Day Upper / Lower", "Two upper and two lower days.", [(0, "upper-a"), (1, "lower-a"), (3, "upper-b"), (4, "lower-b")]),
    "ppl": ("Three-Day Push / Pull / Legs", "One day per movement group.", [(0, "push"), (2, "pull"), (4, "legs")]),
}
