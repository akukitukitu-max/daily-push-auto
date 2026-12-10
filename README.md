# daily-push-auto

Automation for **The Daily Push** quiz Shorts.

## How it works
1. Claude writes quizzes as JSON files into `quizzes/pending/`, following `brain/daily-push.md`.
2. Each push to `quizzes/pending/` starts the **Render quiz Shorts** GitHub job.
3. The job renders every pending quiz with Remotion (1080x1920, about 26 s) and publishes each MP4 as a GitHub Release named `short-<id>`.
4. Rendered quizzes move to `quizzes/done/`.
5. Claude imports the release MP4 into vidIQ and drafts the posts; Akshay approves the week with one reply.

## Run locally
```bash
npm install
npx remotion studio                 # preview the template
node scripts/render-pending.mjs     # render everything in quizzes/pending
```

## Files
- `src/Quiz.tsx` - the video template
- `quizzes/sample.json` - example quiz and default preview
- `public/*.wav` - original tick, ding and whoosh sounds (generated, copyright-free)
- `brain/daily-push.md` - channel rules every task reads first
