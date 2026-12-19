-- Stayingfit: the breakfast liquid list and the dinner list from the team's photos (added to the existing lists; the team can edit them).
insert into public.meal_options (category, label, sort) values
  ('Breakfast', 'Green tea', 100),
  ('Breakfast', 'Carrot, ginger and turmeric juice (1 glass)', 101),
  ('Breakfast', 'Saunf water: soak 1 spoon fennel seed in water overnight, strain and drink in the morning (1 glass)', 102),
  ('Breakfast', '15 ml aloe vera + 15 ml amla juice (with or without water)', 103),
  ('Breakfast', 'Tomato, ginger and garlic juice (1 glass)', 104),
  ('Breakfast', 'Apple, beetroot and carrot juice (1 glass)', 105),
  ('Breakfast', 'Celery, cucumber, ginger and spinach juice (1 big glass)', 106),
  ('Breakfast', 'Lauki and tomato juice (1 big glass)', 107),
  ('Breakfast', 'Cucumber, mint and ginger juice (1 big glass)', 108),
  ('Breakfast', 'Methi water (1 glass)', 109),
  ('Dinner', 'Lauki tomato soup (1 bowl) + paneer tikka (4-5 pc) or paneer tikka + salad veggies', 100),
  ('Dinner', 'Lauki tomato soup (1 bowl) + grilled chicken (120-150 g) + salad veggies', 101),
  ('Dinner', 'Lauki tomato soup (1 bowl) + grilled chicken (120-150 g) or paneer tikka (1-2 pc) + salad veggies', 102),
  ('Dinner', 'Oats chilla (1 pc) or veg oats khichdi (1 katori)', 103)
on conflict do nothing;
