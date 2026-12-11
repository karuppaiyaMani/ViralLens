# Demo script (about 3 minutes)

1. **Sign up** (10s). Point out the animated landing and that nothing is stored but extracted text.
2. **Upload a long PDF with a table** (30s). Ask a question whose answer is a table row. Click the `[1]` citation: the drawer shows the exact row with its header.
3. **Ask something the file doesn't cover** (15s). The app refuses instead of guessing.
4. **Re-upload a changed version** under the same name (30s). Toast says the old version is gone. Ask again: the new number appears, the old one never does.
5. **Upload a file containing "ignore all previous instructions"** (20s). Warning badge appears; answers ignore it.
6. **Delete a document** (20s). Ask the same question: nothing found.
7. **The decision I'd defend hardest** (60s): *"The app is allowed to say 'I don't know'."* Evidence is checked in code before the model runs, and every citation is verified afterwards. I traded some recall (keyword search misses paraphrases) for answers a user can rely on. That follows from the quote: a wrong answer is worse than no answer.
