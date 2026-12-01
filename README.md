# GroupMatch

Find your uni project group. Students swipe on classmates and on groups that need members, match on goals,
work style, free time, grades and skills, and then say hi on WhatsApp.

**To put it online, follow [SETUP.md](SETUP.md).** Until `config.js` has Supabase values, the app runs in demo mode with made-up students.

## What's in here

| File | What it does |
| --- | --- |
| `index.html` | The page that loads everything |
| `styles.css` | How it looks |
| `config.js` | Settings: Supabase connection, allowed email endings |
| `js/app.js` | All screens and actions |
| `js/shared.js` | Drawn avatars, match score, WhatsApp links |
| `js/backend-live.js` | Talks to the real database (Supabase) |
| `js/backend-demo.js` | Pretend database with made-up students, saved on the device |
| `supabase/schema.sql` | Database tables, matching logic and privacy rules |

## How matching works

- Each course has solo students ("I need a group") and groups with free spots ("My group needs people").
- Solo + solo both swipe right: a new group starts.
- Solo swipes right on a group, and any group member on the app swipes right back (or accepts in Requests): they join.
- The fit % weighs grade goal, shared free time, work pace, meeting style, similar grades, and whether someone has the skills the group is missing.
- Phone numbers are only visible to people in the same group. Grade screenshots are only visible to admins and are deleted after review.

No build step: it's plain HTML, CSS and JavaScript, so any static host works.
