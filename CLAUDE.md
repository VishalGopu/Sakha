# Working on Sakha

## Git
- Never add Claude or any other AI as a co-author. No `Co-Authored-By` lines in commits, and no "Generated with" lines in
  commits or pull requests.
- Ask before every push.
- Use small commits with a clear prefix: `feat`, `fix`, `test`, `docs` or `chore`.

## Rules
- The Sarvam key lives only in `.env.local`. Never print it or commit it.
- Stop and emergency messages stay fixed, and warning signs are checked in code before the model is asked.
- Sakha only listens. It never uses the camera or claims to see the member.

## Checks before a commit
- `npm run typecheck` and `npm test`
- `npm run eval` if understanding changed, `npm run replies` if wording changed, `npm run check:calls` if the call changed.
  Run these one after another, because Sarvam limits requests per minute.
