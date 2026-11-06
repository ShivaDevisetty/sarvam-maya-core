-- My Journey: the admin's starter journey, once. Only an admin whose journey is still empty gets it, so this never
-- duplicates or overwrites real milestones; members start empty. Every row is tagged "seed". Same rows as
-- prisma/journeySeedData.ts (which seeds CI's fresh database after this runs on no users).
INSERT INTO "life_milestones" ("id", "userId", "title", "category", "subCategory", "year", "status", "description", "metrics", "realmCoordinates", "skillsOrTags", "updatedAt")
SELECT 'seed_j' || v.n || '_' || u."id", u."id", v.title, v.category, v.sub, v.year, v.status, v.description, v.metrics, v.coords, ARRAY['seed']::TEXT[], CURRENT_TIMESTAMP
FROM "users" u
CROSS JOIN (VALUES
    (1, 'Primary School', 'EDUCATION', 'SCHOOL', '2004-2014', 'COMPLETED', 'Where it all began: the first classroom, the first friends.', NULL::jsonb, NULL::jsonb),
    (2, 'Intermediate / Junior Prep', 'EDUCATION', NULL, '2014-2016', 'COMPLETED', 'Two years of preparation for engineering.', NULL::jsonb, NULL::jsonb),
    (3, 'B.Tech Computer Science', 'EDUCATION', 'DEGREE', '2016-2020', 'COMPLETED', 'Computer science fundamentals, systems and first real projects.', NULL::jsonb, NULL::jsonb),
    (4, 'Software Engineer', 'CAREER', 'JOB', '2020-2022', 'COMPLETED', 'The first engineering role: shipping production software.', NULL::jsonb, NULL::jsonb),
    (5, 'Senior Full-Stack Lead', 'CAREER', 'JOB', '2022-2025', 'COMPLETED', 'Leading full-stack delivery, from design to production.', NULL::jsonb, NULL::jsonb),
    (6, 'Sarvix Core Founder & Architect', 'CAREER', 'BUSINESS', '2025+', 'IN_PROGRESS', 'Building Sarvix: one private home for a family''s life and data.', NULL::jsonb, '{"x":640,"y":300,"biome":"citadel"}'::jsonb),
    (7, 'Dream Eco-Villa', 'ASSET_GOAL', 'HOME', '2024-2028', 'IN_PROGRESS', 'An eco-luxury villa with a solar microgrid and a pool.', '{"stage":13,"totalStages":20,"areaSqFt":4200}'::jsonb, NULL::jsonb),
    (8, 'GT Touring EV', 'ASSET_GOAL', 'CAR', '2025-2027', 'IN_PROGRESS', 'Saving towards an electric grand tourer.', '{"saved":49500,"target":110000,"currency":"USD"}'::jsonb, NULL::jsonb),
    (9, 'Physical 24K Gold Reserve', 'ASSET_GOAL', 'GOLD', '2024-2030', 'IN_PROGRESS', 'A physical 24K gold reserve, built gram by gram.', '{"currentGrams":140,"targetGrams":250}'::jsonb, NULL::jsonb),
    (10, 'Equestrian Show Jumping & Trail Riding', 'SPORTS_HOBBIES', 'HORSE_RIDING', '2024+', 'IN_PROGRESS', 'Show jumping in the arena and long rides on the trails.', NULL::jsonb, NULL::jsonb),
    (11, 'Half-Marathon', 'SPORTS_HOBBIES', 'RUNNING', '2024', 'COMPLETED', 'The first 21.1 km, finished.', '{"distanceKm":21.1}'::jsonb, NULL::jsonb),
    (12, 'Autonomous AI Mesh Network', 'FUTURE_HORIZON', 'GOAL', '2027', 'HORIZON', 'A self-running network of AI agents across every device at home.', NULL::jsonb, NULL::jsonb),
    (13, 'Celestial Retreat & Research Lab', 'FUTURE_HORIZON', 'DREAM', '2030+', 'HORIZON', 'A mountain retreat with an observatory and a research lab.', NULL::jsonb, NULL::jsonb)
) AS v(n, title, category, sub, year, status, description, metrics, coords)
WHERE u."role" = 'ADMIN'
  AND NOT EXISTS (SELECT 1 FROM "life_milestones" l WHERE l."userId" = u."id");
