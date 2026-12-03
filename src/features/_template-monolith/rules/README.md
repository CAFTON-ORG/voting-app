# rules/

Pure business rules: no database, no `server-only`, shared by the UI and the server, unit tested. Use `rules.ts` until there are several areas, then this folder with `core.ts` plus one file per area.

List state (search, sort and filters read from the URL) is `rules/table.ts`: pure, so the table and the repository query agree.
