"""Curation for build_catalog.py: movement-pattern defaults, setup texts, and the exercise list."""


def _p(label, split, mechanic, primary, secondary, reps, breathing, mistakes, safety, category="strength"):
    return {
        "label": label, "split": split, "mechanic": mechanic, "category": category,
        "primary": primary.split(",") if primary else [],
        "secondary": secondary.split(",") if secondary else [],
        "reps": reps, "breathing": breathing,
        "mistakes": mistakes.split("; "), "safety": safety.split("; "),
    }


_PUSH_BREATH = "Breathe in as you lower the weight, breathe out as you press."
_PULL_BREATH = "Breathe out as you pull, breathe in as you return under control."
_LEG_BREATH = "Take a breath and brace before lowering, breathe out as you drive up."
_CURL_BREATH = "Breathe out on the effort, breathe in on the way back."

PATTERNS = {
    "horizontal_push": _p("Horizontal push", "push", "compound", "chest", "front_delts,triceps", [8, 12], _PUSH_BREATH,
        "Flaring the elbows straight out to the sides; Letting the shoulders roll forward off the pad; Bouncing or cutting the range short",
        "Keep shoulder blades back and down; Stop if you feel sharp pain at the front of the shoulder"),
    "chest_fly": _p("Chest fly", "push", "isolation", "chest", "front_delts", [10, 15], _PUSH_BREATH,
        "Turning the fly into a press by bending the elbows; Stretching further than your shoulders allow; Using momentum",
        "Use a modest stretch and a light weight at first"),
    "vertical_push": _p("Vertical push", "push", "compound", "front_delts", "side_delts,triceps,chest", [8, 12], _PUSH_BREATH,
        "Arching the lower back hard; Shrugging toward the ears; Stopping far above shoulder height",
        "Keep ribs down and core braced; Use a range that is pain-free for your shoulders"),
    "horizontal_pull": _p("Horizontal pull", "pull", "compound", "upper_back,lats", "rear_delts,biceps,forearms", [8, 12], _PULL_BREATH,
        "Jerking the torso back to move the weight; Shrugging; Pulling with the hands instead of driving the elbows",
        "Keep a neutral spine; Return the weight slowly"),
    "vertical_pull": _p("Vertical pull", "pull", "compound", "lats", "upper_back,biceps,rear_delts", [8, 12], _PULL_BREATH,
        "Leaning far back and swinging; Pulling behind the neck; Not letting the arms straighten at the top",
        "Pull toward the upper chest; Control the way up"),
    "squat": _p("Knee-dominant", "legs", "compound", "quads", "glutes,adductors", [8, 12], _LEG_BREATH,
        "Knees caving inward; Heels lifting; Lower back rounding off the pad at the bottom",
        "Learn the safety catches before loading; Do not slam the knees into lockout"),
    "hip_hinge": _p("Hip hinge", "legs", "compound", "hamstrings,glutes", "lower_back", [8, 12], _LEG_BREATH,
        "Rounding the back; Turning it into a squat; Letting the weight drift away from the body",
        "Start light and learn the pattern first; Stop if the lower back hurts"),
    "hip_extension": _p("Hip extension", "legs", "compound", "glutes", "hamstrings", [8, 15], "Breathe out as the hips extend, breathe in on the way back.",
        "Over-arching the lower back at the top; Pushing through the toes; Rushing the lowering phase",
        "Finish by squeezing the glutes, not by bending the lower back"),
    "knee_extension": _p("Knee extension", "legs", "isolation", "quads", "", [10, 15], _CURL_BREATH,
        "Kicking the weight up; Lifting the hips off the seat; Dropping the weight",
        "Line the knee up with the machine pivot; Reduce range if the knees hurt"),
    "knee_flexion": _p("Knee flexion", "legs", "isolation", "hamstrings", "calves", [10, 15], _CURL_BREATH,
        "Hips lifting off the pad; Using momentum; Cutting the stretch short",
        "Line the knee up with the machine pivot"),
    "hip_abduction": _p("Hip abduction", "legs", "isolation", "abductors", "glutes", [12, 20], _CURL_BREATH,
        "Bouncing the pads; Using a range you cannot control", "Move smoothly in both directions"),
    "hip_adduction": _p("Hip adduction", "legs", "isolation", "adductors", "", [12, 20], _CURL_BREATH,
        "Starting with the legs wider than comfortable; Letting the pads snap back", "Set a comfortable starting width"),
    "calf_raise": _p("Calf raise", "legs", "isolation", "calves", "", [10, 15], "Breathe out as you rise, in as you lower.",
        "Bouncing at the bottom; Half repetitions", "Pause in the stretch and at the top"),
    "elbow_flexion": _p("Elbow flexion", "pull", "isolation", "biceps", "forearms", [10, 15], _CURL_BREATH,
        "Swinging the body; Elbows drifting forward; Not lowering all the way", "Keep wrists neutral"),
    "elbow_extension": _p("Elbow extension", "push", "isolation", "triceps", "", [10, 15], _CURL_BREATH,
        "Elbows flaring or moving; Leaning bodyweight onto the handle; Stopping short of straight arms",
        "Reduce the weight if the elbows ache"),
    "shoulder_abduction": _p("Shoulder abduction", "push", "isolation", "side_delts", "traps", [10, 15], _CURL_BREATH,
        "Swinging the weight up; Shrugging; Raising far above shoulder height", "Lead with the elbows and go light"),
    "shoulder_flexion": _p("Front raise", "push", "isolation", "front_delts", "chest", [10, 15], _CURL_BREATH,
        "Leaning back to lift; Using momentum", "Stop around shoulder height"),
    "rear_delt": _p("Rear shoulder", "pull", "isolation", "rear_delts", "upper_back,traps", [12, 20], _PULL_BREATH,
        "Turning it into a row; Shrugging; Using too much weight", "Go light and pause at the end"),
    "shoulder_rotation": _p("Shoulder rotation", "pull", "isolation", "rear_delts", "", [12, 20], _CURL_BREATH,
        "Elbow leaving the side; Using heavy weight", "Very light loads only"),
    "shrug": _p("Shrug", "pull", "isolation", "traps", "forearms", [10, 15], _CURL_BREATH,
        "Rolling the shoulders; Bending the elbows", "Lift straight up and lower fully"),
    "wrist": _p("Wrist", "pull", "isolation", "forearms", "", [12, 20], _CURL_BREATH,
        "Using too much weight; Moving the forearm", "Stop if the wrist hurts"),
    "core_flexion": _p("Core flexion", "core", "isolation", "abs", "obliques", [10, 20], "Breathe out as you curl up, in as you return.",
        "Pulling on the neck; Moving from the hips instead of the spine; Using momentum", "Move slowly; stop if the back hurts"),
    "anti_rotation": _p("Anti-rotation", "core", "isolation", "obliques", "abs", [8, 12], "Keep breathing steadily while you brace.",
        "Hips or shoulders turning; Holding the breath", "Start close to the stack with a light weight"),
    "anti_extension": _p("Anti-extension", "core", "isolation", "abs", "obliques,lower_back", [8, 12], "Keep breathing steadily while you brace.",
        "Lower back sagging; Holding the breath", "End the set when you lose position"),
    "rotation": _p("Rotation", "core", "isolation", "obliques", "abs", [10, 15], "Breathe out as you rotate.",
        "Twisting with speed; Turning only the arms", "Use a controlled range and light weight"),
    "back_extension": _p("Back extension", "core", "isolation", "lower_back", "glutes,hamstrings", [10, 15], "Breathe out as you rise, in as you lower.",
        "Over-arching at the top; Swinging", "Stop in line with the legs"),
    "carry": _p("Loaded carry", "full", "compound", "forearms,traps", "abs,obliques,glutes", [1, 3], "Breathe steadily while staying braced.",
        "Leaning to one side; Short rushed steps", "Clear your walking path first"),
    "cardio": _p("Cardio", "full", "compound", "quads", "calves,hamstrings,glutes", [1, 1], "Breathe rhythmically; easy effort means you can still talk.",
        "Starting too hard; Slouching", "Stop if you feel chest pain or dizziness", "cardio"),
    "mobility": _p("Mobility", "full", "isolation", "abs", "", [8, 12], "Breathe slowly; never hold your breath.",
        "Bouncing; Forcing the range", "Stretch to mild tension, not pain", "mobility"),
}

SETUP = {
    "machine": ["Adjust the seat so the handles or pads line up with the working joint.",
                "Check the range limiter and pick a light weight for a practice set.",
                "Note your seat and pad settings in the app for next time."],
    "plate_machine": ["Load the same weight on each side.", "Adjust the seat so the handles or pads line up with the working joint.",
                      "Find the safety catches or release handles before your first set.",
                      "Log the total plate weight you added (both sides together)."],
    "cable": ["Set the pulley height for the exercise and attach the right handle.", "Check the pin is fully seated in the weight stack.",
              "Stand far enough away that the stack does not touch down between reps."],
    "smith": ["Set the safety stops just below your lowest point.", "Practise unhooking and re-hooking the bar with no plates.",
              "Smith bars differ in weight; log plate weight consistently."],
    "press_seat": ["Set the seat so the handles are level with mid-chest.", "Keep head, upper back and hips on the pad.",
                   "Use the foot lever, if present, to bring the handles forward."],
    "shoulder_seat": ["Set the seat so the handles start around shoulder height.", "Keep your back against the pad and feet flat."],
    "pulldown": ["Set the thigh pad snugly so your hips cannot lift.", "Choose your bar or handle and grip it before sitting."],
    "row_seat": ["Set the chest pad so you can just reach the handles with straight arms.", "Set the seat so the handles are level with your lower chest."],
    "leg_press": ["Set the back pad so your lower back stays flat at the bottom.", "Place feet about shoulder width in the middle of the platform.",
                  "Learn how the safety handles lock before loading."],
    "knee_machine": ["Align your knee with the machine's pivot point.", "Set the back pad so the thigh is fully supported.",
                     "Place the roller pad just above the heel or ankle."],
    "preacher": ["Set the seat so your upper arms rest flat on the pad.", "Align your elbows with the machine pivot."],
    "assisted": ["Choose the assistance weight: more weight means more help.", "Step onto the platform or kneel on the pad carefully."],
    "cardio": ["Adjust seat or stride and check the emergency stop.", "Start at an easy level."],
}

M, P, C, S, D, B, K, BW, BA = "machine", "plate_machine", "cable", "smith", "dumbbell", "barbell", "kettlebell", "bodyweight", "band"

# dataset_id | name | equipment | pattern | primary | secondary | aliases | flags | setup
CURATED = """
Machine_Bench_Press|Machine Chest Press|machine|horizontal_push|||chest press,seated press|||press_seat
Leverage_Chest_Press|Plate-Loaded Chest Press|plate_machine|horizontal_push|||hammer strength chest press|||press_seat
Leverage_Incline_Chest_Press|Incline Chest Press Machine|plate_machine|horizontal_push|chest|front_delts,triceps|incline press|||press_seat
Leverage_Decline_Chest_Press|Decline Chest Press Machine|plate_machine|horizontal_push|||decline press|||press_seat
Smith_Machine_Bench_Press|Smith Machine Bench Press|smith|horizontal_push|||smith bench||int|
Smith_Machine_Incline_Bench_Press|Smith Machine Incline Press|smith|horizontal_push|||smith incline||int|
Smith_Machine_Decline_Press|Smith Machine Decline Press|smith|horizontal_push|||||int|
Smith_Machine_Close-Grip_Bench_Press|Smith Close-Grip Bench Press|smith|horizontal_push|triceps|chest,front_delts|close grip press||int|
Butterfly|Pec Deck (Machine Fly)|machine|chest_fly|||pec dec,butterfly,fly machine||iso|
Dip_Machine|Seated Dip Machine|machine|elbow_extension|triceps|chest,front_delts|tricep dip machine||comp|
Machine_Shoulder_Military_Press|Machine Shoulder Press|machine|vertical_push|||overhead press machine|||shoulder_seat
Leverage_Shoulder_Press|Plate-Loaded Shoulder Press|plate_machine|vertical_push|||hammer strength shoulder press|||shoulder_seat
Smith_Machine_Overhead_Shoulder_Press|Smith Machine Shoulder Press|smith|vertical_push|||smith ohp||int|
Leverage_High_Row|Machine High Row|plate_machine|vertical_pull|lats|upper_back,biceps|high row|||row_seat
Leverage_Iso_Row|Iso-Lateral Row Machine|plate_machine|horizontal_pull|||iso row,low row machine,seated row machine|||row_seat
Lying_T-Bar_Row|Chest-Supported T-Bar Row|plate_machine|horizontal_pull|||t bar row|||
Smith_Machine_Bent_Over_Row|Smith Machine Row|smith|horizontal_pull|||||int|
Reverse_Machine_Flyes|Reverse Pec Deck|machine|rear_delt|||rear delt machine,reverse fly machine|||
Leverage_Shrug|Machine Shrug|plate_machine|shrug|||||||
Calf-Machine_Shoulder_Shrug|Calf Machine Shrug|machine|shrug|||||||
Smith_Machine_Upright_Row|Smith Upright Row|smith|shoulder_abduction|side_delts|traps,biceps|||comp int|
Machine_Bicep_Curl|Machine Biceps Curl|machine|elbow_flexion|||curl machine|||preacher
Machine_Preacher_Curls|Machine Preacher Curl|machine|elbow_flexion|||preacher machine|||preacher
Machine_Triceps_Extension|Machine Triceps Extension|machine|elbow_extension|||tricep machine|||preacher
Leg_Press|Leg Press|plate_machine|squat|||45 degree leg press,quadriceps|||leg_press
Narrow_Stance_Leg_Press|Narrow-Stance Leg Press|plate_machine|squat|||quad press|||leg_press
Hack_Squat|Hack Squat|plate_machine|squat|||hack machine|||
Narrow_Stance_Hack_Squats|Narrow-Stance Hack Squat|plate_machine|squat|||||int|
Lying_Machine_Squat|Lying Squat Machine|plate_machine|squat|||||||
Smith_Machine_Squat|Smith Machine Squat|smith|squat|||smith squat||int|
Smith_Machine_Leg_Press|Smith Machine Leg Press|smith|squat|||||adv|
Smith_Single-Leg_Split_Squat|Smith Split Squat|smith|squat||||bulgarian|uni int|
Chair_Squat|Smith Box Squat|smith|squat|||chair squat|||
Leg_Extensions|Leg Extension|machine|knee_extension|||quad extension,quadriceps|||knee_machine
Single-Leg_Leg_Extension|Single-Leg Extension|machine|knee_extension|||||uni|knee_machine
Seated_Leg_Curl|Seated Leg Curl|machine|knee_flexion|||hamstring curl|||knee_machine
Lying_Leg_Curls|Lying Leg Curl|machine|knee_flexion|||hamstring curl,prone curl|||knee_machine
Standing_Leg_Curl|Standing Leg Curl|machine|knee_flexion|||||uni|knee_machine
Smith_Machine_Stiff-Legged_Deadlift|Smith Romanian Deadlift|smith|hip_hinge|||smith rdl||int|
Leverage_Deadlift|Machine Deadlift|plate_machine|hip_hinge|||||int|
Reverse_Hyperextension|Reverse Hyper|plate_machine|hip_extension|glutes|hamstrings,lower_back|reverse hyperextension||int|
Smith_Machine_Hip_Raise|Smith Machine Hip Thrust|smith|hip_extension|||smith glute bridge|||
Thigh_Abductor|Hip Abduction Machine|machine|hip_abduction|||abductor,outer thigh|||
Thigh_Adductor|Hip Adduction Machine|machine|hip_adduction|||adductor,inner thigh|||
Standing_Calf_Raises|Standing Calf Raise Machine|machine|calf_raise|||calves|||
Seated_Calf_Raise|Seated Calf Raise|plate_machine|calf_raise|||soleus|||
Calf_Press_On_The_Leg_Press_Machine|Leg Press Calf Raise|plate_machine|calf_raise|||calf press|||leg_press
Calf_Press|Seated Calf Press Machine|machine|calf_raise|||||||
Smith_Machine_Calf_Raise|Smith Calf Raise|smith|calf_raise|||||||
Ab_Crunch_Machine|Abdominal Crunch Machine|machine|core_flexion|||ab machine|||
# cable
Cable_Chest_Press|Seated Cable Chest Press|cable|horizontal_push|||cable press|||
Standing_Cable_Chest_Press|Standing Cable Chest Press|cable|horizontal_push|||cable press|||
Incline_Cable_Chest_Press|Incline Cable Chest Press|cable|horizontal_push|||||int|
Cable_Crossover|Cable Crossover|cable|chest_fly|||high to low fly|||
Low_Cable_Crossover|Low-to-High Cable Fly|cable|chest_fly|||low cable fly,upper chest|||
Flat_Bench_Cable_Flyes|Cable Bench Fly|cable|chest_fly|||||int|
Incline_Cable_Flye|Incline Cable Fly|cable|chest_fly|||||int|
Single-Arm_Cable_Crossover|Single-Arm Cable Fly|cable|chest_fly|||||uni|
Seated_Cable_Rows|Seated Cable Row|cable|horizontal_pull|||low pulley row,low row,lats|||
Seated_One-arm_Cable_Pulley_Rows|Single-Arm Seated Cable Row|cable|horizontal_pull|||one arm row|||
Elevated_Cable_Rows|Elevated Cable Row|cable|horizontal_pull|||||int|
Kneeling_High_Pulley_Row|Kneeling High Cable Row|cable|horizontal_pull|||high row|||
Kneeling_Single-Arm_High_Pulley_Row|Single-Arm High Cable Row|cable|vertical_pull|||||uni|
Shotgun_Row|Shotgun Row|cable|horizontal_pull|||||uni int|
Low_Pulley_Row_To_Neck|Cable Row to Neck|cable|rear_delt|||||int|
Wide-Grip_Lat_Pulldown|Wide-Grip Lat Pulldown|cable|vertical_pull|||lat pull down,lats|||pulldown
Close-Grip_Front_Lat_Pulldown|Close-Grip Lat Pulldown|cable|vertical_pull|||lat pull down|||pulldown
V-Bar_Pulldown|V-Bar Lat Pulldown|cable|vertical_pull|||neutral grip pulldown,lats|||pulldown
Underhand_Cable_Pulldowns|Underhand Lat Pulldown|cable|vertical_pull|||reverse grip pulldown,supinated|||pulldown
Full_Range-Of-Motion_Lat_Pulldown|Dual-Handle Lat Pulldown|cable|vertical_pull|||lats|||pulldown
One_Arm_Lat_Pulldown|Single-Arm Lat Pulldown|cable|vertical_pull|||lats|||pulldown
Straight-Arm_Pulldown|Straight-Arm Pulldown|cable|vertical_pull|lats|rear_delts,triceps|lat pushdown,pullover||iso|
Rope_Straight-Arm_Pulldown|Rope Straight-Arm Pulldown|cable|vertical_pull|lats|rear_delts,triceps|lats||iso|
Face_Pull|Face Pull|cable|rear_delt||||rope face pull|||
Cable_Rear_Delt_Fly|Cable Rear Delt Fly|cable|rear_delt|||reverse cable crossover|||
Cable_Rope_Rear-Delt_Rows|Rope Rear Delt Row|cable|rear_delt|||triceps rope,rope|||
Alternating_Cable_Shoulder_Press|Alternating Cable Shoulder Press|cable|vertical_push|||||int|
Cable_Shoulder_Press|Cable Shoulder Press|cable|vertical_push|||||||
Seated_Cable_Shoulder_Press|Seated Cable Shoulder Press|cable|vertical_push|||||||
Standing_Low-Pulley_Deltoid_Raise|Cable Lateral Raise|cable|shoulder_abduction|||side raise,single arm lateral raise||uni|
Cable_Seated_Lateral_Raise|Seated Cable Lateral Raise|cable|shoulder_abduction|||side raise|||
Bent_Over_Low-Pulley_Side_Lateral|Bent-Over Cable Lateral Raise|cable|rear_delt|||||uni|
Front_Cable_Raise|Cable Front Raise|cable|shoulder_flexion|||||||
Upright_Cable_Row|Cable Upright Row|cable|shoulder_abduction|side_delts|traps,biceps|||comp int|
Cable_Shrugs|Cable Shrug|cable|shrug|||||||
External_Rotation_with_Cable|Cable External Rotation|cable|shoulder_rotation|||rotator cuff||uni|
Cable_Internal_Rotation|Cable Internal Rotation|cable|shoulder_rotation|front_delts||rotator cuff||uni|
Standing_Biceps_Cable_Curl|Cable Biceps Curl|cable|elbow_flexion|||bar curl|||
Cable_Hammer_Curls_-_Rope_Attachment|Rope Hammer Curl|cable|elbow_flexion|biceps,forearms|||rope curl|||
Standing_One-Arm_Cable_Curl|Single-Arm Cable Curl|cable|elbow_flexion|||||uni|
High_Cable_Curls|High Cable Curl|cable|elbow_flexion|||double biceps curl|||
Overhead_Cable_Curl|Overhead Cable Curl|cable|elbow_flexion|||||int|
Cable_Preacher_Curl|Cable Preacher Curl|cable|elbow_flexion|||||||preacher
Lying_Cable_Curl|Lying Cable Curl|cable|elbow_flexion|||||||
Reverse_Cable_Curl|Reverse Cable Curl|cable|elbow_flexion|forearms|biceps|||||
Cable_Wrist_Curl|Cable Wrist Curl|cable|wrist|||||||
Triceps_Pushdown|Triceps Pushdown|cable|elbow_extension|||tricep pressdown,bar pushdown|||
Triceps_Pushdown_-_Rope_Attachment|Rope Triceps Pushdown|cable|elbow_extension|||triceps rope,rope pushdown|||
Triceps_Pushdown_-_V-Bar_Attachment|V-Bar Triceps Pushdown|cable|elbow_extension|||vbar pressdown|||
Reverse_Grip_Triceps_Pushdown|Reverse-Grip Pushdown|cable|elbow_extension|||||||
Cable_One_Arm_Tricep_Extension|Single-Arm Pushdown|cable|elbow_extension|||one arm tricep||uni|
Cable_Rope_Overhead_Triceps_Extension|Rope Overhead Triceps Extension|cable|elbow_extension|||triceps rope,overhead extension|||
Cable_Incline_Triceps_Extension|Incline Cable Triceps Extension|cable|elbow_extension|||||int|
Low_Cable_Triceps_Extension|Low Cable Triceps Extension|cable|elbow_extension|||overhead extension|||
Cable_Lying_Triceps_Extension|Lying Cable Triceps Extension|cable|elbow_extension|||cable skull crusher||int|
Kneeling_Cable_Triceps_Extension|Kneeling Cable Triceps Extension|cable|elbow_extension|||||int|
Pull_Through|Cable Pull-Through|cable|hip_extension|glutes|hamstrings,lower_back|rope pull through|||
One-Legged_Cable_Kickback|Cable Glute Kickback|cable|hip_extension|||kickback||uni iso|
Cable_Deadlifts|Cable Deadlift|cable|hip_hinge|||||int|
Cable_Hip_Adduction|Cable Hip Adduction|cable|hip_adduction|||||uni|
Cable_Crunch|Cable Crunch|cable|core_flexion|||kneeling crunch,abs|||
Cable_Seated_Crunch|Seated Cable Crunch|cable|core_flexion|||||||
Cable_Reverse_Crunch|Cable Reverse Crunch|cable|core_flexion|||||int|
Standing_Rope_Crunch|Standing Rope Crunch|cable|core_flexion|||rope|||
Pallof_Press|Pallof Press|cable|anti_rotation|||anti rotation press||uni|
Pallof_Press_With_Rotation|Pallof Press with Rotation|cable|rotation|||||uni int|
Standing_Cable_Wood_Chop|Cable Wood Chop|cable|rotation|||woodchopper||uni|
Standing_Cable_Lift|Cable Lift|cable|rotation|||low to high chop||uni|
One-Arm_High-Pulley_Cable_Side_Bends|Cable Side Bend|cable|rotation|||obliques||uni|
# dumbbell
Dumbbell_Bench_Press|Dumbbell Bench Press|dumbbell|horizontal_push|||||int|
Incline_Dumbbell_Press|Incline Dumbbell Press|dumbbell|horizontal_push|||||int|
Decline_Dumbbell_Bench_Press|Decline Dumbbell Press|dumbbell|horizontal_push|||||int|
Dumbbell_Flyes|Dumbbell Fly|dumbbell|chest_fly|||||int|
Incline_Dumbbell_Flyes|Incline Dumbbell Fly|dumbbell|chest_fly|||||int|
Seated_Dumbbell_Press|Seated Dumbbell Shoulder Press|dumbbell|vertical_push|||||int|
Arnold_Dumbbell_Press|Arnold Press|dumbbell|vertical_push|||||int|
One-Arm_Dumbbell_Row|One-Arm Dumbbell Row|dumbbell|horizontal_pull|||||uni|
Dumbbell_Incline_Row|Incline Dumbbell Row|dumbbell|horizontal_pull|||chest supported row|||
Side_Lateral_Raise|Dumbbell Lateral Raise|dumbbell|shoulder_abduction|||side raise|||
Front_Dumbbell_Raise|Dumbbell Front Raise|dumbbell|shoulder_flexion|||||||
Seated_Bent-Over_Rear_Delt_Raise|Seated Rear Delt Raise|dumbbell|rear_delt|||reverse fly|||
Dumbbell_Shrug|Dumbbell Shrug|dumbbell|shrug|||||||
Dumbbell_Bicep_Curl|Dumbbell Biceps Curl|dumbbell|elbow_flexion|||||||
Hammer_Curls|Dumbbell Hammer Curl|dumbbell|elbow_flexion|biceps,forearms||||||
Incline_Dumbbell_Curl|Incline Dumbbell Curl|dumbbell|elbow_flexion|||||||
Concentration_Curls|Concentration Curl|dumbbell|elbow_flexion|||||uni|
Standing_Dumbbell_Triceps_Extension|Overhead Dumbbell Extension|dumbbell|elbow_extension|||||||
Tricep_Dumbbell_Kickback|Dumbbell Kickback|dumbbell|elbow_extension|||||uni|
Dumbbell_Lunges|Dumbbell Lunge|dumbbell|squat|||||uni int|
Split_Squat_with_Dumbbells|Dumbbell Split Squat|dumbbell|squat|||||uni int|
Dumbbell_Step_Ups|Dumbbell Step-Up|dumbbell|squat|||||uni|
Stiff-Legged_Dumbbell_Deadlift|Dumbbell Romanian Deadlift|dumbbell|hip_hinge|||dumbbell rdl||int|
Standing_Dumbbell_Calf_Raise|Dumbbell Calf Raise|dumbbell|calf_raise|||||||
Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench|Dumbbell Wrist Curl|dumbbell|wrist|||||||
Dumbbell_Side_Bend|Dumbbell Side Bend|dumbbell|rotation|||||uni|
# barbell, ez, trap, landmine
Barbell_Bench_Press_-_Medium_Grip|Barbell Bench Press|barbell|horizontal_push|||||int|
Barbell_Incline_Bench_Press_-_Medium_Grip|Incline Barbell Press|barbell|horizontal_push|||||int|
Standing_Military_Press|Barbell Overhead Press|barbell|vertical_push|||ohp,military press||int|
Bent_Over_Barbell_Row|Barbell Row|barbell|horizontal_pull|||bent over row||int|
T-Bar_Row_with_Handle|Landmine T-Bar Row|landmine|horizontal_pull|||t bar row||int|
Landmine_Linear_Jammer|Landmine Press|landmine|vertical_push|||jammer||int|
Barbell_Curl|Barbell Curl|barbell|elbow_flexion|||||||
EZ-Bar_Curl|EZ-Bar Curl|ez_bar|elbow_flexion|||||||
Preacher_Curl|Preacher Curl|ez_bar|elbow_flexion|||||||preacher
EZ-Bar_Skullcrusher|EZ-Bar Skullcrusher|ez_bar|elbow_extension|||||int|
Close-Grip_Barbell_Bench_Press|Close-Grip Bench Press|barbell|horizontal_push|triceps|chest,front_delts|||int|
Barbell_Squat|Barbell Back Squat|barbell|squat|||||adv|
Romanian_Deadlift|Barbell Romanian Deadlift|barbell|hip_hinge|||rdl||int|
Barbell_Deadlift|Barbell Deadlift|barbell|hip_hinge|||||adv|
Trap_Bar_Deadlift|Trap Bar Deadlift|trap_bar|hip_hinge|glutes,quads|hamstrings,traps|hex bar||int|
Barbell_Shrug|Barbell Shrug|barbell|shrug|||||||
Barbell_Lunge|Barbell Lunge|barbell|squat|||||uni adv|
# kettlebell
Goblet_Squat|Goblet Squat|kettlebell|squat|||||||
One-Arm_Kettlebell_Swings|Kettlebell Swing|kettlebell|hip_hinge|||swing||int|
One-Arm_Kettlebell_Row|Kettlebell Row|kettlebell|horizontal_pull|||||uni|
Kettlebell_Seated_Press|Kettlebell Seated Press|kettlebell|vertical_push|||||int|
Kettlebell_Halo|Kettlebell Halo|kettlebell|mobility|front_delts,side_delts|abs|||||
Kettlebell_Windmill|Kettlebell Windmill|kettlebell|rotation|||||uni adv|
# bodyweight and bars
Pushups|Push-Up|bodyweight|horizontal_push|||press up||bodyweight_reps|
Incline_Push-Up|Incline Push-Up|bodyweight|horizontal_push|||||bodyweight_reps|
Pullups|Pull-Up|pull_up_bar|vertical_pull|||||bodyweight_reps int|
Chin-Up|Chin-Up|pull_up_bar|vertical_pull|lats,biceps|upper_back|||bodyweight_reps int|
V-Bar_Pullup|Neutral-Grip Pull-Up|pull_up_bar|vertical_pull|||||bodyweight_reps int|
Parallel_Bar_Dip|Parallel Bar Dip|dip_bars|horizontal_push|triceps,chest|front_delts|dips||bodyweight_reps int|
Bench_Dips|Bench Dip|bodyweight|elbow_extension|||||bodyweight_reps comp|
Knee_Hip_Raise_On_Parallel_Bars|Captain's Chair Knee Raise|dip_bars|core_flexion|||leg raise||bodyweight_reps|
Bodyweight_Squat|Bodyweight Squat|bodyweight|squat|||air squat||bodyweight_reps|
Bodyweight_Walking_Lunge|Walking Lunge|bodyweight|squat|||||bodyweight_reps uni|
Butt_Lift_Bridge|Glute Bridge|bodyweight|hip_extension|||hip bridge||bodyweight_reps|
Single_Leg_Glute_Bridge|Single-Leg Glute Bridge|bodyweight|hip_extension|||||bodyweight_reps uni|
Hyperextensions_Back_Extensions|Back Extension (45°)|bodyweight|back_extension|||hyperextension,roman chair||bodyweight_reps|
Natural_Glute_Ham_Raise|Nordic / Glute-Ham Raise|bodyweight|knee_flexion|||nordic curl||bodyweight_reps adv|
Plank|Plank|bodyweight|anti_extension|||front plank||timed|
Side_Bridge|Side Plank|bodyweight|anti_rotation|||side bridge||timed uni|
Dead_Bug|Dead Bug|bodyweight|anti_extension|||||bodyweight_reps|
Crunches|Crunch|bodyweight|core_flexion|||||bodyweight_reps|
Reverse_Crunch|Reverse Crunch|bodyweight|core_flexion|||||bodyweight_reps|
Decline_Crunch|Decline Crunch|bodyweight|core_flexion|||||bodyweight_reps|
Flat_Bench_Lying_Leg_Raise|Lying Leg Raise|bodyweight|core_flexion|||||bodyweight_reps|
Russian_Twist|Russian Twist|bodyweight|rotation|||||bodyweight_reps|
Superman|Superman|mat|back_extension|||||bodyweight_reps|
# bands, balls, suspension, sleds
Band_Pull_Apart|Band Pull-Apart|band|rear_delt|||warm up||bodyweight_reps|
External_Rotation_with_Band|Band External Rotation|band|shoulder_rotation|||rotator cuff||bodyweight_reps uni|
Monster_Walk|Band Monster Walk|band|hip_abduction|||glute band walk||bodyweight_reps|
Cross_Over_-_With_Bands|Band Chest Fly|band|chest_fly|||||bodyweight_reps|
Lateral_Raise_-_With_Bands|Band Lateral Raise|band|shoulder_abduction|||||bodyweight_reps|
Band_Assisted_Pull-Up|Band-Assisted Pull-Up|band|vertical_pull|||||bodyweight_reps|
Ball_Leg_Curl|Stability Ball Leg Curl|stability_ball|knee_flexion|||swiss ball||bodyweight_reps int|
Exercise_Ball_Crunch|Stability Ball Crunch|stability_ball|core_flexion|||swiss ball||bodyweight_reps|
Exercise_Ball_Pull-In|Stability Ball Knee Tuck|stability_ball|anti_extension|||||bodyweight_reps int|
One-Arm_Medicine_Ball_Slam|Medicine Ball Slam|medicine_ball|core_flexion|abs|lats,front_delts|slam||comp|
Weighted_Crunches|Medicine Ball Crunch|medicine_ball|core_flexion|||||||
Suspended_Row|TRX Row|trx|horizontal_pull|||suspension row||bodyweight_reps|
Suspended_Push-Up|TRX Push-Up|trx|horizontal_push|||suspension||bodyweight_reps int|
Suspended_Split_Squat|TRX Split Squat|trx|squat|||||bodyweight_reps uni|
Suspended_Fallout|TRX Fallout|trx|anti_extension|||||bodyweight_reps int|
Sled_Row|Sled Row|sled|horizontal_pull|||||int|
# cardio
Rowing_Stationary|Rowing Machine|cardio_machine|cardio|quads,upper_back|hamstrings,lats,biceps|rower,erg||cardio|cardio
Bicycling_Stationary|Stationary Bike|cardio_machine|cardio|||bike,cycling,spin||cardio|cardio
Recumbent_Bike|Recumbent Bike|cardio_machine|cardio|||bike||cardio|cardio
Elliptical_Trainer|Elliptical|cardio_machine|cardio|||cross trainer||cardio|cardio
Walking_Treadmill|Treadmill Walk|cardio_machine|cardio|||incline walk||cardio|cardio
Jogging_Treadmill|Treadmill Jog|cardio_machine|cardio|||jogging||cardio|cardio
Running_Treadmill|Treadmill Run|cardio_machine|cardio|||running||cardio int|cardio
Stairmaster|Stair Climber|cardio_machine|cardio|quads,glutes||stairmaster,stepper||cardio|cardio
Fan_Bike|Air Bike|cardio_machine|cardio|||assault bike,fan bike||cardio int|cardio
Rope_Jumping|Jump Rope|other|cardio|calves||skipping||cardio|
# mobility, stretching, foam rolling
Arm_Circles|Arm Circles|bodyweight|mobility|front_delts,side_delts||warm up,dynamic||bodyweight_reps|
Shoulder_Circles|Shoulder Circles|bodyweight|mobility|front_delts,traps||warm up,dynamic||bodyweight_reps|
Dynamic_Chest_Stretch|Arm Swings|bodyweight|mobility|chest,front_delts||warm up,dynamic chest stretch||bodyweight_reps|
Ankle_Circles|Ankle Circles|bodyweight|mobility|calves||warm up,ankle mobility||bodyweight_reps|
Standing_Hip_Circles|Hip Circles|bodyweight|mobility|glutes,abductors||warm up,hip mobility||bodyweight_reps|
Worlds_Greatest_Stretch|World's Greatest Stretch|bodyweight|mobility|glutes,hamstrings|lats,adductors|warm up,hip mobility||bodyweight_reps|
Inchworm|Inchworm|bodyweight|mobility|hamstrings|abs,front_delts|warm up||bodyweight_reps|
Cat_Stretch|Cat Stretch|mat|mobility|lower_back||cat cow||timed|
Childs_Pose|Child's Pose|mat|mobility|lower_back,lats||cool down||timed|
Kneeling_Hip_Flexor|Hip Flexor Stretch|mat|mobility|quads|glutes|cool down||timed|
Seated_Floor_Hamstring_Stretch|Seated Hamstring Stretch|mat|mobility|hamstrings||cool down||timed|
Standing_Elevated_Quad_Stretch|Quad Stretch|bodyweight|mobility|quads||cool down||timed|
Standing_Gastrocnemius_Calf_Stretch|Calf Stretch|bodyweight|mobility|calves||cool down||timed|
Chest_And_Front_Of_Shoulder_Stretch|Chest and Shoulder Stretch|bodyweight|mobility|chest,front_delts||cool down,doorway||timed|
Shoulder_Stretch|Cross-Body Shoulder Stretch|bodyweight|mobility|rear_delts||cool down||timed|
Triceps_Stretch|Triceps Stretch|bodyweight|mobility|triceps||cool down||timed|
Standing_Biceps_Stretch|Biceps Stretch|bodyweight|mobility|biceps||cool down||timed|
Upper_Back_Stretch|Upper Back Stretch|bodyweight|mobility|upper_back||cool down||timed|
Kneeling_Forearm_Stretch|Forearm Stretch|mat|mobility|forearms||cool down||timed|
Ankle_On_The_Knee|Figure-Four Glute Stretch|mat|mobility|glutes||piriformis,cool down||timed|
Side_Lying_Groin_Stretch|Groin Stretch|mat|mobility|adductors||cool down||timed|
Quadriceps-SMR|Foam Roll Quads|foam_roller|mobility|quads||smr,recovery||timed|
Hamstring-SMR|Foam Roll Hamstrings|foam_roller|mobility|hamstrings||smr,recovery||timed|
Calves-SMR|Foam Roll Calves|foam_roller|mobility|calves||smr,recovery||timed|
Latissimus_Dorsi-SMR|Foam Roll Lats|foam_roller|mobility|lats||smr,recovery||timed|
Rhomboids-SMR|Foam Roll Upper Back|foam_roller|mobility|upper_back||smr,recovery||timed|
Iliotibial_Tract-SMR|Foam Roll Outer Thigh|foam_roller|mobility|abductors||smr,it band||timed|
"""

# name | equipment | pattern | primary | secondary | aliases | flags | setup | steps (~ separated)
CUSTOM = """
Selectorized Incline Press|machine|horizontal_push|chest|front_delts,triceps|incline chest press machine,upper chest||press_seat|Sit with your upper back firmly on the inclined pad.~Grip the handles with wrists straight and elbows slightly below shoulder height.~Press up and forward until the arms are nearly straight.~Lower slowly until you feel a comfortable chest stretch.
Pendulum Squat|plate_machine|squat|quads|glutes|pendulum||leg_press|Place your shoulders under the pads and back flat on the support.~Set feet slightly forward on the platform and release the safety.~Lower under control as deep as you can while keeping heels down.~Drive through the whole foot to stand without snapping the knees straight.
Belt Squat|plate_machine|squat|quads,glutes|adductors|hip belt squat||leg_press|Fasten the belt low around your hips and attach it to the machine.~Stand tall and release the support while holding the handles lightly.~Squat down between your hips as far as is comfortable.~Drive up through the mid-foot and re-engage the support after the set.
V-Squat Machine|plate_machine|squat|quads|glutes|power squat||leg_press|Set shoulders under the pads and feet shoulder width.~Release the safety handles.~Lower until the thighs are about parallel.~Press back up smoothly.
Hip Thrust Machine|plate_machine|hip_extension|glutes|hamstrings|glute drive,hip thrust|||Rest your upper back on the pad and fasten the belt across your hips.~Set feet so your shins are vertical at the top.~Drive through your heels until your body is flat from shoulders to knees.~Squeeze the glutes, pause, then lower under control.
Glute Kickback Machine|machine|hip_extension|glutes|hamstrings|donkey kick machine|uni iso||Support your torso on the pad and place one foot on the plate.~Keep your hips square.~Push back until the hip is straight without arching.~Return slowly and repeat, then switch sides.
Back Extension Machine|machine|back_extension|lower_back|glutes|lumbar machine|||Sit with hips deep in the seat and the pad across your upper back.~Secure your feet.~Extend backwards until your torso is upright or slightly beyond.~Return slowly.
Rotary Torso Machine|machine|rotation|obliques|abs|torso twist|uni||Sit upright and set the starting angle to a comfortable rotation.~Hold the pads with your hips still.~Rotate smoothly using your trunk.~Return with control, then do the other side.
Lateral Raise Machine|machine|shoulder_abduction|side_delts|traps|machine side raise||shoulder_seat|Set the seat so your shoulders line up with the machine pivots.~Place forearms or upper arms against the pads.~Raise to shoulder height leading with the elbows.~Lower slowly without letting the stack rest.
Assisted Pull-Up Machine|machine|vertical_pull|lats|biceps,upper_back|gravitron|assisted|assisted|Select the assistance weight.~Grip the handles and kneel on the pad.~Pull your chest toward the handles, elbows down.~Lower until the arms are straight.
Assisted Dip Machine|machine|horizontal_push|triceps,chest|front_delts|gravitron dips|assisted|assisted|Select the assistance weight.~Grip the parallel handles and kneel on the pad.~Lower until the elbows are about 90 degrees.~Press up to straight arms.
Chest-Supported Row Machine|machine|horizontal_pull|upper_back,lats|biceps,rear_delts|seated row machine||row_seat|Sit with your chest against the pad.~Grip the handles with arms straight.~Drive elbows back and squeeze the shoulder blades.~Return slowly to a full stretch.
Lat Pulldown Machine|plate_machine|vertical_pull|lats|biceps,upper_back|plate loaded pulldown||pulldown|Secure your thighs under the pad.~Grip the handles overhead.~Pull your elbows down toward your sides.~Return slowly to full arm extension.
Cable Y Raise|cable|shoulder_abduction|side_delts,traps|rear_delts|y raise|int||Set both pulleys low and cross the cables.~Raise your arms in a Y shape with a slight elbow bend.~Stop at head height.~Lower slowly.
Bayesian Cable Curl|cable|elbow_flexion|biceps|forearms|behind the body curl|uni||Stand facing away from a low pulley with the arm slightly behind you.~Keep the elbow still.~Curl the handle forward and up.~Lower until the arm is straight.
Cable Hip Abduction|cable|hip_abduction|abductors|glutes|side leg raise|uni||Attach an ankle strap on a low pulley to the outer leg.~Hold the frame for balance.~Raise the leg out to the side without leaning.~Return slowly, then switch.
Cable Goblet Squat|cable|squat|quads|glutes|cable squat|||Set the pulley low and hold the rope at your chest.~Step back so there is tension.~Squat between your hips.~Stand up and squeeze the glutes.
Cable Pull-Around|cable|chest_fly|chest|front_delts|pull around press|uni int||Set the pulley at chest height and stand side-on.~Reach across your body with the handle.~Squeeze the chest at the end.~Return slowly.
Ski Ergometer|cardio_machine|cardio|lats,triceps|abs,glutes|ski erg|cardio|cardio|Set the damper to a moderate level.~Reach up to the handles.~Hinge and pull down past your thighs.~Stand tall and repeat in a steady rhythm.
Easy Cool-Down Cardio|cardio_machine|cardio|quads|calves|cool down walk|cardio|cardio|Pick any cardio machine.~Keep the effort very easy for 3 to 5 minutes.~Let your breathing settle.
Farmer's Carry|dumbbell|carry|forearms,traps|abs,glutes|farmers walk|||Pick up a heavy weight in each hand with a flat back.~Stand tall with shoulders down.~Walk with controlled steps.~Set the weights down carefully.
Suitcase Carry|dumbbell|carry|obliques,forearms|abs,traps|one arm carry|uni||Hold one weight at your side.~Stay upright without leaning.~Walk the distance.~Swap hands.
Sled Push|sled|squat|quads,glutes|calves|prowler|cardio int||Load the sled lightly.~Grip the uprights with arms extended or bent.~Lean in and drive with short powerful steps.~Rest fully between pushes.
Dead Hang|pull_up_bar|carry|forearms|lats|hang|timed||Grip the bar just wider than the shoulders.~Hang with straight arms.~Keep shoulders gently engaged.~Step down when the grip fades.
Bird Dog|mat|anti_extension|abs|lower_back,glutes|quadruped|bodyweight_reps||Start on hands and knees.~Brace your trunk.~Extend the opposite arm and leg without rotating.~Return and switch.
Leg Swings|bodyweight|mobility|hamstrings,adductors|glutes|dynamic warm up,hip mobility|bodyweight_reps||Hold a support.~Swing one leg forward and back.~Then swing side to side.~Keep it relaxed and switch legs.
Hip Hinge Drill|bodyweight|mobility|hamstrings,glutes||good morning warm up,dynamic|bodyweight_reps||Stand with soft knees and hands on hips.~Push your hips back with a flat back.~Feel the hamstrings load.~Drive the hips forward to stand.
Knee-to-Wall Ankle Rock|bodyweight|mobility|calves||ankle mobility,dorsiflexion|bodyweight_reps||Stand facing a wall with one foot close to it.~Bend the knee to touch the wall keeping the heel down.~Return and repeat.~Switch sides.
Thoracic Rotation|mat|mobility|upper_back|obliques|open book|bodyweight_reps||Lie on your side with knees bent.~Reach both arms forward.~Open the top arm toward the other side, following it with your eyes.~Return and repeat, then switch.
"""
