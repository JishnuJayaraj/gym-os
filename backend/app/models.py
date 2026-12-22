"""Weights are always stored in kilograms. Times are ISO-8601 strings."""

from sqlalchemy import JSON, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class Auth(Base):
    __tablename__ = "auth"
    id: Mapped[int] = mapped_column(primary_key=True)
    password_hash: Mapped[str]


class AuthToken(Base):
    __tablename__ = "auth_tokens"
    token_hash: Mapped[str] = mapped_column(primary_key=True)
    expires_at: Mapped[float]


class Preference(Base):
    __tablename__ = "user_preferences"
    key: Mapped[str] = mapped_column(primary_key=True)
    value: Mapped[dict] = mapped_column(JSON)


class MuscleGroup(Base):
    __tablename__ = "muscle_groups"
    id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]
    region: Mapped[str]


class EquipmentType(Base):
    __tablename__ = "equipment_types"
    id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]
    group: Mapped[str]


class Exercise(Base):
    __tablename__ = "exercises"
    id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(index=True)
    equipment: Mapped[str] = mapped_column(ForeignKey("equipment_types.id"))
    category: Mapped[str]
    pattern: Mapped[str] = mapped_column(index=True)
    split: Mapped[str]
    mechanic: Mapped[str]
    difficulty: Mapped[str]
    unilateral: Mapped[bool]
    tracking: Mapped[str]
    rep_min: Mapped[int]
    rep_max: Mapped[int]
    description: Mapped[str] = mapped_column(Text, default="")
    breathing: Mapped[str] = mapped_column(Text, default="")
    aliases: Mapped[list] = mapped_column(JSON, default=list)
    setup: Mapped[list] = mapped_column(JSON, default=list)
    steps: Mapped[list] = mapped_column(JSON, default=list)
    mistakes: Mapped[list] = mapped_column(JSON, default=list)
    safety: Mapped[list] = mapped_column(JSON, default=list)
    alternative_ids: Mapped[list] = mapped_column(JSON, default=list)
    source_ref: Mapped[str] = mapped_column(default="")
    source: Mapped[str] = mapped_column(default="")
    license: Mapped[str] = mapped_column(default="")
    image: Mapped[str] = mapped_column(Text, default="")  # user-uploaded data URL
    custom: Mapped[bool] = mapped_column(default=False)
    modified: Mapped[bool] = mapped_column(default=False)
    favorite: Mapped[bool] = mapped_column(default=False)
    hidden: Mapped[bool] = mapped_column(default=False)
    muscles: Mapped[list["ExerciseMuscle"]] = relationship(cascade="all, delete-orphan", lazy="selectin")


class ExerciseMuscle(Base):
    __tablename__ = "exercise_muscles"
    exercise_id: Mapped[str] = mapped_column(ForeignKey("exercises.id", ondelete="CASCADE"), primary_key=True)
    muscle_id: Mapped[str] = mapped_column(ForeignKey("muscle_groups.id"), primary_key=True)
    role: Mapped[str] = mapped_column(String(10))


class EquipmentInstance(Base):
    __tablename__ = "equipment_instances"
    id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]
    gym: Mapped[str] = mapped_column(default="")
    exercise_ids: Mapped[list] = mapped_column(JSON, default=list)
    seat: Mapped[str] = mapped_column(default="")
    backrest: Mapped[str] = mapped_column(default="")
    handle: Mapped[str] = mapped_column(default="")
    increment_kg: Mapped[float | None]
    pulley_ratio: Mapped[str] = mapped_column(default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    photo: Mapped[str] = mapped_column(Text, default="")
    archived: Mapped[bool] = mapped_column(default=False)


class WorkoutTemplate(Base):
    __tablename__ = "workout_templates"
    id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]
    description: Mapped[str] = mapped_column(Text, default="")
    kind: Mapped[str] = mapped_column(default="workout")  # workout | warmup | cooldown
    archived: Mapped[bool] = mapped_column(default=False)
    slots: Mapped[list["TemplateSlot"]] = relationship(
        cascade="all, delete-orphan", order_by="TemplateSlot.position", lazy="selectin"
    )


class TemplateSlot(Base):
    __tablename__ = "workout_template_slots"
    pk: Mapped[int] = mapped_column(primary_key=True)
    template_id: Mapped[str] = mapped_column(ForeignKey("workout_templates.id", ondelete="CASCADE"), index=True)
    position: Mapped[int]
    exercise_id: Mapped[str] = mapped_column(ForeignKey("exercises.id"))
    alternative_ids: Mapped[list] = mapped_column(JSON, default=list)
    sets: Mapped[int]
    rep_min: Mapped[int]
    rep_max: Mapped[int]
    rest_s: Mapped[int]
    rir: Mapped[int]
    warmup_sets: Mapped[int] = mapped_column(default=0)
    duration_s: Mapped[int] = mapped_column(default=0)
    notes: Mapped[str] = mapped_column(Text, default="")


class Program(Base):
    __tablename__ = "workout_programs"
    id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]
    description: Mapped[str] = mapped_column(Text, default="")
    days: Mapped[list["ProgramDay"]] = relationship(
        cascade="all, delete-orphan", order_by="ProgramDay.position", lazy="selectin"
    )


class ProgramDay(Base):
    __tablename__ = "program_schedule"
    program_id: Mapped[str] = mapped_column(ForeignKey("workout_programs.id", ondelete="CASCADE"), primary_key=True)
    position: Mapped[int] = mapped_column(primary_key=True)
    weekday: Mapped[int]  # 0 = Monday
    template_id: Mapped[str] = mapped_column(ForeignKey("workout_templates.id"))


class WorkoutSession(Base):
    __tablename__ = "workout_sessions"
    id: Mapped[str] = mapped_column(primary_key=True)
    rev: Mapped[int]
    status: Mapped[str] = mapped_column(index=True)
    name: Mapped[str]
    template_id: Mapped[str | None]
    program_id: Mapped[str | None]
    started_at: Mapped[str] = mapped_column(index=True)
    ended_at: Mapped[str | None]
    notes: Mapped[str] = mapped_column(Text, default="")
    warmup: Mapped[list] = mapped_column(JSON, default=list)
    cooldown: Mapped[list] = mapped_column(JSON, default=list)
    exercises: Mapped[list["SessionExercise"]] = relationship(
        cascade="all, delete-orphan", order_by="SessionExercise.position", lazy="selectin"
    )


class SessionExercise(Base):
    __tablename__ = "session_exercises"
    pk: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("workout_sessions.id", ondelete="CASCADE"), index=True)
    position: Mapped[int]
    id: Mapped[str]
    exercise_id: Mapped[str] = mapped_column(ForeignKey("exercises.id"), index=True)
    equipment_id: Mapped[str | None]
    alternative_ids: Mapped[list] = mapped_column(JSON, default=list)
    sets_target: Mapped[int]
    rep_min: Mapped[int]
    rep_max: Mapped[int]
    rest_s: Mapped[int]
    rir_target: Mapped[int]
    notes: Mapped[str] = mapped_column(Text, default="")
    skipped: Mapped[bool] = mapped_column(default=False)
    pain: Mapped[bool] = mapped_column(default=False)
    bad_form: Mapped[bool] = mapped_column(default=False)
    sets: Mapped[list["WorkoutSet"]] = relationship(
        cascade="all, delete-orphan", order_by="WorkoutSet.position", lazy="selectin"
    )


class WorkoutSet(Base):
    __tablename__ = "workout_sets"
    pk: Mapped[int] = mapped_column(primary_key=True)
    session_exercise_pk: Mapped[int] = mapped_column(
        ForeignKey("session_exercises.pk", ondelete="CASCADE"), index=True
    )
    position: Mapped[int]
    id: Mapped[str]
    warmup: Mapped[bool] = mapped_column(default=False)
    weight_kg: Mapped[float | None]
    reps: Mapped[int | None]
    rir: Mapped[int | None]
    seconds: Mapped[int | None]
    distance_m: Mapped[float | None]
    done: Mapped[bool] = mapped_column(default=False)
    done_at: Mapped[str | None]


class DeletedSession(Base):
    """Stops an offline device from re-creating a workout that was deleted elsewhere."""

    __tablename__ = "deleted_sessions"
    id: Mapped[str] = mapped_column(primary_key=True)
