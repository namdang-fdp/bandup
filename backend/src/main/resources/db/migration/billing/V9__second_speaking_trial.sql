-- Two speaking parts to try instead of one. Whoever has used the first gets the second too.

UPDATE billing.plan_feature f
SET quota = 2
FROM billing.plan p
WHERE p.id = f.plan_id AND p.code = 'FREE' AND f.feature_code = 'AI_SPEAKING_TRIAL';
