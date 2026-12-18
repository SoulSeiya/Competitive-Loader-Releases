-- Read-only preflight. Do not activate a new Worker while either live count is nonzero.
SELECT id AS season, revision,
  (SELECT count(*) FROM json_each(state,'$.players')) AS profiles,
  (SELECT count(*) FROM json_each(state,'$.matches')
    WHERE NOT coalesce(json_extract(value,'$.finished'),0)) AS unfinished_sets,
  (SELECT count(*) FROM json_each(state,'$.queue')
    WHERE json_extract(value,'$.seen') > unixepoch('now')*1000-30000) AS live_searches
FROM btc_ranked_beta WHERE id IN ('btc-beta-publica-1','btc-publica-2026-12');
