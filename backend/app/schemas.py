from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Id = Field(min_length=1, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")
ShortText = Field(default="", max_length=200)
LongText = Field(default="", max_length=4000)
Image = Field(default="", max_length=1_500_000, pattern=r"^(data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)?$")
Tracking = Literal["weight_reps", "bodyweight_reps", "assisted", "timed", "cardio"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True, allow_inf_nan=False)


class SetIn(Strict):
    id: str = Id
    warmup: bool = False
    weight_kg: float | None = Field(default=None, ge=0, le=2000)
    reps: int | None = Field(default=None, ge=0, le=1000)
    rir: int | None = Field(default=None, ge=0, le=10)
    seconds: int | None = Field(default=None, ge=0, le=86400)
    distance_m: float | None = Field(default=None, ge=0, le=1_000_000)
    done: bool = False
    done_at: str | None = Field(default=None, max_length=40)


class SessionExerciseIn(Strict):
    id: str = Id
    exercise_id: str = Id
    equipment_id: str | None = Field(default=None, max_length=80)
    alternative_ids: list[str] = Field(default_factory=list, max_length=30)
    sets_target: int = Field(ge=0, le=30)
    rep_min: int = Field(ge=0, le=1000)
    rep_max: int = Field(ge=0, le=1000)
    rest_s: int = Field(ge=0, le=3600)
    rir_target: int = Field(ge=0, le=10)
    notes: str = LongText
    skipped: bool = False
    pain: bool = False
    bad_form: bool = False
    sets: list[SetIn] = Field(default_factory=list, max_length=60)


class ChecklistItem(Strict):
    exercise_id: str = Id
    detail: str = ShortText
    done: bool = False


class SessionIn(Strict):
    id: str = Id
    status: Literal["active", "completed"]
    name: str = Field(min_length=1, max_length=200)
    template_id: str | None = Field(default=None, max_length=80)
    program_id: str | None = Field(default=None, max_length=80)
    started_at: str = Field(min_length=10, max_length=40)
    ended_at: str | None = Field(default=None, max_length=40)
    notes: str = LongText
    warmup: list[ChecklistItem] = Field(default_factory=list, max_length=60)
    cooldown: list[ChecklistItem] = Field(default_factory=list, max_length=60)
    exercises: list[SessionExerciseIn] = Field(default_factory=list, max_length=60)


class SessionPut(Strict):
    base_rev: int = Field(ge=0)
    force: bool = False
    session: SessionIn


class SlotIn(Strict):
    exercise_id: str = Id
    alternative_ids: list[str] = Field(default_factory=list, max_length=30)
    sets: int = Field(ge=1, le=20)
    rep_min: int = Field(ge=1, le=100)
    rep_max: int = Field(ge=1, le=100)
    rest_s: int = Field(ge=0, le=900)
    rir: int = Field(ge=0, le=10)
    warmup_sets: int = Field(default=0, ge=0, le=5)
    duration_s: int = Field(default=0, ge=0, le=7200)
    notes: str = LongText


class TemplateIn(Strict):
    name: str = Field(min_length=1, max_length=120)
    description: str = LongText
    kind: Literal["workout", "warmup", "cooldown"] = "workout"
    archived: bool = False
    slots: list[SlotIn] = Field(default_factory=list, max_length=60)


class ProgramDayIn(Strict):
    weekday: int = Field(ge=0, le=6)
    template_id: str = Id


class ProgramIn(Strict):
    name: str = Field(min_length=1, max_length=120)
    description: str = LongText
    days: list[ProgramDayIn] = Field(min_length=1, max_length=14)


class ExerciseIn(Strict):
    name: str = Field(min_length=1, max_length=120)
    equipment: str = Id
    category: Literal["strength", "cardio", "mobility"] = "strength"
    pattern: str = Id
    split: Literal["push", "pull", "legs", "core", "full"]
    mechanic: Literal["compound", "isolation"]
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"
    unilateral: bool = False
    tracking: Tracking = "weight_reps"
    rep_min: int = Field(default=8, ge=1, le=100)
    rep_max: int = Field(default=12, ge=1, le=100)
    description: str = LongText
    breathing: str = LongText
    aliases: list[str] = Field(default_factory=list, max_length=20)
    setup: list[str] = Field(default_factory=list, max_length=30)
    steps: list[str] = Field(default_factory=list, max_length=30)
    mistakes: list[str] = Field(default_factory=list, max_length=30)
    safety: list[str] = Field(default_factory=list, max_length=30)
    alternative_ids: list[str] = Field(default_factory=list, max_length=30)
    primary: list[str] = Field(min_length=1, max_length=8)
    secondary: list[str] = Field(default_factory=list, max_length=10)
    image: str = Image


class ExerciseFlags(Strict):
    favorite: bool | None = None
    hidden: bool | None = None


class EquipmentIn(Strict):
    name: str = Field(min_length=1, max_length=120)
    gym: str = ShortText
    exercise_ids: list[str] = Field(default_factory=list, max_length=60)
    seat: str = ShortText
    backrest: str = ShortText
    handle: str = ShortText
    increment_kg: float | None = Field(default=None, gt=0, le=100)
    pulley_ratio: str = ShortText
    notes: str = LongText
    photo: str = Image
    archived: bool = False


class AppSettings(Strict):
    unit: Literal["kg", "lb"] = "kg"
    theme: Literal["system", "dark", "light"] = "system"
    sound: bool = True
    vibrate: bool = True
    keep_awake: bool = True
    auto_rest: bool = True
    default_increment_kg: float = Field(default=2.5, gt=0, le=50)
    show_free_weights: bool = True
    active_program_id: str | None = None
    warmup_template_id: str | None = "warmup-standard"
    cooldown_template_id: str | None = "cooldown-standard"
    next_day_index: int | None = Field(default=None, ge=0, le=13)
    next_date: str | None = Field(default=None, max_length=10)


class Password(Strict):
    password: str = Field(min_length=8, max_length=200)


class PasswordChange(Strict):
    current: str = Field(max_length=200)
    new: str = Field(min_length=8, max_length=200)


class Confirm(Strict):
    confirm: str
