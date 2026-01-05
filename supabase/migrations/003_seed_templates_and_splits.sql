-- Seed preset workout templates

INSERT INTO workout_templates (name, description, exercises, is_preset) VALUES
-- Push Day
('Push Day', 'Chest, shoulders, and triceps workout', '[
  {"exercise_name": "Bench Press", "sets": 4, "reps_min": 6, "reps_max": 8, "rest_seconds": 180},
  {"exercise_name": "Incline Dumbbell Press", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Overhead Press", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Lateral Raise", "sets": 3, "reps_min": 12, "reps_max": 15, "rest_seconds": 60},
  {"exercise_name": "Tricep Pushdown", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 60},
  {"exercise_name": "Overhead Tricep Extension", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 60}
]'::jsonb, true),

-- Pull Day
('Pull Day', 'Back and biceps workout', '[
  {"exercise_name": "Deadlift", "sets": 4, "reps_min": 5, "reps_max": 6, "rest_seconds": 180},
  {"exercise_name": "Pull-Up", "sets": 3, "reps_min": 6, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Barbell Row", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Face Pull", "sets": 3, "reps_min": 15, "reps_max": 20, "rest_seconds": 60},
  {"exercise_name": "Barbell Curl", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 60},
  {"exercise_name": "Hammer Curl", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 60}
]'::jsonb, true),

-- Leg Day
('Leg Day', 'Quads, hamstrings, and calves workout', '[
  {"exercise_name": "Squat", "sets": 4, "reps_min": 6, "reps_max": 8, "rest_seconds": 180},
  {"exercise_name": "Romanian Deadlift", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Leg Press", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 120},
  {"exercise_name": "Leg Curl", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 90},
  {"exercise_name": "Leg Extension", "sets": 3, "reps_min": 12, "reps_max": 15, "rest_seconds": 60},
  {"exercise_name": "Calf Raise", "sets": 4, "reps_min": 12, "reps_max": 15, "rest_seconds": 60}
]'::jsonb, true),

-- Upper Body
('Upper Body', 'Full upper body workout for upper/lower split', '[
  {"exercise_name": "Bench Press", "sets": 4, "reps_min": 6, "reps_max": 8, "rest_seconds": 180},
  {"exercise_name": "Barbell Row", "sets": 4, "reps_min": 6, "reps_max": 8, "rest_seconds": 180},
  {"exercise_name": "Overhead Press", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Lat Pulldown", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 90},
  {"exercise_name": "Dumbbell Curl", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 60},
  {"exercise_name": "Tricep Pushdown", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 60}
]'::jsonb, true),

-- Lower Body
('Lower Body', 'Full lower body workout for upper/lower split', '[
  {"exercise_name": "Squat", "sets": 4, "reps_min": 6, "reps_max": 8, "rest_seconds": 180},
  {"exercise_name": "Romanian Deadlift", "sets": 4, "reps_min": 8, "reps_max": 10, "rest_seconds": 150},
  {"exercise_name": "Leg Press", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 120},
  {"exercise_name": "Leg Curl", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 90},
  {"exercise_name": "Lunges", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 90},
  {"exercise_name": "Calf Raise", "sets": 4, "reps_min": 15, "reps_max": 20, "rest_seconds": 60}
]'::jsonb, true),

-- Full Body
('Full Body', 'Complete full body workout', '[
  {"exercise_name": "Squat", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 150},
  {"exercise_name": "Bench Press", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 150},
  {"exercise_name": "Barbell Row", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Overhead Press", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Romanian Deadlift", "sets": 3, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Pull-Up", "sets": 3, "reps_min": 6, "reps_max": 10, "rest_seconds": 90}
]'::jsonb, true),

-- Chest Focus
('Chest Focus', 'Chest-dominant workout', '[
  {"exercise_name": "Bench Press", "sets": 5, "reps_min": 5, "reps_max": 5, "rest_seconds": 180},
  {"exercise_name": "Incline Dumbbell Press", "sets": 4, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Dumbbell Fly", "sets": 3, "reps_min": 12, "reps_max": 15, "rest_seconds": 90},
  {"exercise_name": "Cable Fly", "sets": 3, "reps_min": 12, "reps_max": 15, "rest_seconds": 60},
  {"exercise_name": "Push-Up", "sets": 3, "reps_min": null, "reps_max": null, "rest_seconds": 60, "notes": "To failure"}
]'::jsonb, true),

-- Back Focus
('Back Focus', 'Back-dominant workout', '[
  {"exercise_name": "Deadlift", "sets": 5, "reps_min": 5, "reps_max": 5, "rest_seconds": 180},
  {"exercise_name": "Pull-Up", "sets": 4, "reps_min": 6, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Barbell Row", "sets": 4, "reps_min": 8, "reps_max": 10, "rest_seconds": 120},
  {"exercise_name": "Seated Cable Row", "sets": 3, "reps_min": 10, "reps_max": 12, "rest_seconds": 90},
  {"exercise_name": "Face Pull", "sets": 3, "reps_min": 15, "reps_max": 20, "rest_seconds": 60}
]'::jsonb, true);


-- Seed preset gym splits

INSERT INTO gym_splits (name, description, days, is_preset) VALUES
-- PPL
('Push/Pull/Legs (PPL)', 'Classic 6-day split: Push, Pull, Legs, Push, Pull, Legs, Rest', '[
  {"day": 0, "name": "Push", "is_rest": false},
  {"day": 1, "name": "Pull", "is_rest": false},
  {"day": 2, "name": "Legs", "is_rest": false},
  {"day": 3, "name": "Push", "is_rest": false},
  {"day": 4, "name": "Pull", "is_rest": false},
  {"day": 5, "name": "Legs", "is_rest": false},
  {"day": 6, "name": "Rest", "is_rest": true}
]'::jsonb, true),

-- Upper/Lower
('Upper/Lower (4-day)', '4-day split: Upper, Lower, Rest, Upper, Lower, Rest, Rest', '[
  {"day": 0, "name": "Upper", "is_rest": false},
  {"day": 1, "name": "Lower", "is_rest": false},
  {"day": 2, "name": "Rest", "is_rest": true},
  {"day": 3, "name": "Upper", "is_rest": false},
  {"day": 4, "name": "Lower", "is_rest": false},
  {"day": 5, "name": "Rest", "is_rest": true},
  {"day": 6, "name": "Rest", "is_rest": true}
]'::jsonb, true),

-- Bro Split
('Bro Split (5-day)', 'Classic bodybuilding split: Chest, Back, Shoulders, Legs, Arms', '[
  {"day": 0, "name": "Chest", "is_rest": false},
  {"day": 1, "name": "Back", "is_rest": false},
  {"day": 2, "name": "Shoulders", "is_rest": false},
  {"day": 3, "name": "Legs", "is_rest": false},
  {"day": 4, "name": "Arms", "is_rest": false},
  {"day": 5, "name": "Rest", "is_rest": true},
  {"day": 6, "name": "Rest", "is_rest": true}
]'::jsonb, true),

-- Full Body 3-day
('Full Body (3-day)', '3-day full body workout with rest days between', '[
  {"day": 0, "name": "Full Body", "is_rest": false},
  {"day": 1, "name": "Rest", "is_rest": true},
  {"day": 2, "name": "Full Body", "is_rest": false},
  {"day": 3, "name": "Rest", "is_rest": true},
  {"day": 4, "name": "Full Body", "is_rest": false},
  {"day": 5, "name": "Rest", "is_rest": true},
  {"day": 6, "name": "Rest", "is_rest": true}
]'::jsonb, true),

-- Arnold Split
('Arnold Split', '6-day split: Chest/Back, Shoulders/Arms, Legs (2x)', '[
  {"day": 0, "name": "Chest & Back", "is_rest": false},
  {"day": 1, "name": "Shoulders & Arms", "is_rest": false},
  {"day": 2, "name": "Legs", "is_rest": false},
  {"day": 3, "name": "Chest & Back", "is_rest": false},
  {"day": 4, "name": "Shoulders & Arms", "is_rest": false},
  {"day": 5, "name": "Legs", "is_rest": false},
  {"day": 6, "name": "Rest", "is_rest": true}
]'::jsonb, true),

-- PHUL
('PHUL (Power Hypertrophy)', '4-day power and hypertrophy split', '[
  {"day": 0, "name": "Upper Power", "is_rest": false},
  {"day": 1, "name": "Lower Power", "is_rest": false},
  {"day": 2, "name": "Rest", "is_rest": true},
  {"day": 3, "name": "Upper Hypertrophy", "is_rest": false},
  {"day": 4, "name": "Lower Hypertrophy", "is_rest": false},
  {"day": 5, "name": "Rest", "is_rest": true},
  {"day": 6, "name": "Rest", "is_rest": true}
]'::jsonb, true);

