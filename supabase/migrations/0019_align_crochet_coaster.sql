-- Align the crochet project with the linked square coaster tutorial.
-- Existing submissions and approvals remain unchanged.
update public.learning_modules
set title = 'Square Crochet Coaster – Final Project',
    summary = 'Make a flat square crochet coaster and finish its edges.',
    steps = '["Check all four corners","Measure both sides","Weave in loose ends"]'::jsonb,
    required_photo_count = 2
where id = '72a00000-0000-4000-8000-000000000003';
