import json
from pathlib import Path

from sqlalchemy.orm import Session

from .. import models as m
from . import plans

MUSCLES = {
    "upper": "chest front_delts side_delts rear_delts lats upper_back traps lower_back biceps triceps forearms",
    "core": "abs obliques",
    "lower": "glutes quads hamstrings adductors abductors calves",
}
MUSCLE_NAMES = {"front_delts": "Front delts", "side_delts": "Side delts", "rear_delts": "Rear delts",
                "upper_back": "Upper back", "lower_back": "Lower back", "quads": "Quadriceps"}
# id: (name, group)
EQUIPMENT = {
    "machine": ("Selectorized machine", "machine"), "plate_machine": ("Plate-loaded machine", "machine"),
    "smith": ("Smith machine", "machine"), "cable": ("Cable", "cable"),
    "dumbbell": ("Dumbbell", "free_weight"), "barbell": ("Barbell", "free_weight"), "kettlebell": ("Kettlebell", "free_weight"),
    "ez_bar": ("EZ curl bar", "free_weight"), "trap_bar": ("Trap bar", "free_weight"), "landmine": ("Landmine", "free_weight"),
    "bodyweight": ("Bodyweight", "other"), "pull_up_bar": ("Pull-up bar", "other"), "dip_bars": ("Dip bars", "other"),
    "band": ("Resistance band", "other"), "trx": ("Suspension trainer", "other"), "stability_ball": ("Stability ball", "other"),
    "medicine_ball": ("Medicine ball", "other"), "foam_roller": ("Foam roller", "other"), "mat": ("Mat", "other"),
    "sled": ("Sled", "other"), "cardio_machine": ("Cardio machine", "cardio"), "other": ("Other", "other"),
}
CATALOG = Path(__file__).with_name("exercises.json")


def seed(db: Session) -> None:
    for region, ids in MUSCLES.items():
        for mid in ids.split():
            db.merge(m.MuscleGroup(id=mid, name=MUSCLE_NAMES.get(mid, mid.capitalize()), region=region))
    for eid, (name, group) in EQUIPMENT.items():
        db.merge(m.EquipmentType(id=eid, name=name, group=group))
    db.flush()

    existing = {e.id: e for e in db.query(m.Exercise)}
    for item in json.loads(CATALOG.read_text()):
        primary, secondary = item.pop("primary"), item.pop("secondary")
        row = existing.get(item["id"])
        if row is not None and (row.modified or row.custom):
            continue  # never overwrite the user's edits
        if row is None:
            row = m.Exercise(**item)
            db.add(row)
        else:
            for key, value in item.items():
                setattr(row, key, value)
        wanted = {**{x: "secondary" for x in secondary}, **{x: "primary" for x in primary}}
        have = {link.muscle_id: link for link in row.muscles}
        for muscle_id, link in have.items():
            if muscle_id not in wanted:
                row.muscles.remove(link)
        for muscle_id, role in wanted.items():
            if muscle_id in have:
                have[muscle_id].role = role
            else:
                row.muscles.append(m.ExerciseMuscle(muscle_id=muscle_id, role=role))
    db.flush()

    if db.get(m.Preference, "seeded") is None:
        for kind, group in (("warmup", plans.WARMUPS), ("cooldown", plans.COOLDOWNS), ("workout", plans.WORKOUTS)):
            for tid, (name, description, slots) in group.items():
                db.add(m.WorkoutTemplate(
                    id=tid, name=name, description=description, kind=kind,
                    slots=[m.TemplateSlot(position=i, **slot) for i, slot in enumerate(slots)],
                ))
        db.flush()
        for pid, (name, description, days) in plans.PROGRAMS.items():
            db.add(m.Program(id=pid, name=name, description=description, days=[
                m.ProgramDay(position=i, weekday=wd, template_id=tid) for i, (wd, tid) in enumerate(days)
            ]))
        db.add(m.Preference(key="seeded", value={"version": 1}))
        db.add(m.Preference(key="settings", value={"active_program_id": "beginner-3"}))
    db.commit()
