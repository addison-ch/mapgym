# mapgym

Learn every country on the world map with short, Sporcle-style quizzes. Spaced
repetition (FSRS) decides what each day's quiz asks.

## Run it

Needs Node 22 or later.

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static files in dist/
```

This works with no accounts: progress is saved in the browser. When you host it,
send unknown paths to `index.html` so links like `/daily` load.

## Turn on accounts (optional)

1. Create a Supabase project and run `supabase/migrations/20261223000000_init.sql`
   in its SQL editor, or `supabase link` and `supabase db push`.
2. Under Authentication, set the Site URL and allowed redirect URLs to include
   `http://localhost:5173` and your live address.
3. Copy `.env.example` to `.env.local`, fill in the URL and publishable key, and
   restart the dev server.

Sign-in is by emailed link. Supabase's built-in email is only for testing, so set
up your own SMTP service before inviting people.

## How it fits together

| Folder | What it does |
|---|---|
| `src/data` | The 197 countries, spelling aliases, quiz list |
| `src/srs` | Turns review history into cards and builds the daily quiz |
| `src/quiz` | Quiz rules and typed-answer matching |
| `src/map` | Map drawing, framing, zoom, click targets |
| `src/storage` | Saves to IndexedDB, one database per player |
| `src/sync` | Supabase login and syncing |
| `src/pages` | Home, quiz, results |

`src/data`, `src/srs` and `src/quiz` contain no UI code and are covered by tests.
The sync tests run the real migration on an in-process Postgres.

## Rules worth knowing

- **Reviews are the only truth.** One answer is one review. Reviews are only added,
  and cards are rebuilt from them, so devices can sync in any order.
- **A card is one place and one skill.** Finding Chad and naming it are scheduled
  separately. Naming unlocks in the daily quiz once finding is familiar (7 days).
- **Only the first answer per card each day counts** towards scheduling. Replays are
  still saved.
- **Unseen questions aren't misses** when time runs out. Skipped ones are.
- **Grades are only Again or Good.** Slow answers aren't marked Hard, because typing
  speed and the timer would distort it. Response times are saved in case that changes.
- **Never change a place's `id`.** Saved reviews refer to it.

Daily limits are in `src/srs/daily.ts`; time limits are in `src/data/quizzes.ts`.

## Countries and borders

The list is the 193 UN members, Palestine and Vatican City (UN observers), Kosovo and
Taiwan. Shapes are Natural Earth 1:50m through `world-atlas`, which draws borders as
controlled on the ground. Somaliland counts as Somalia and Northern Cyprus as Cyprus;
Western Sahara and overseas territories are drawn but not asked. Change these in
`src/data/places.ts` and `src/map/geo.ts`.

## Next

- Fill the map: type every country you can before time runs out, as its own skill
- Capitals and flags
