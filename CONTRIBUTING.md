# Contributing

- Use synthetic data in examples and tests; never commit real question banks, personal data, credentials, or local absolute paths.
- Keep `cordis.patch.yml` free of machine-specific paths. Configure `workspace` in your profile layer (see README).
- Run before opening a pull request:

```bash
npm test
npm run scan
```

- For page changes, also rebuild a sample page and run `tools/test-page.py` (and `tools/test-exam.py` for exam changes), then the build-discipline `preflight.py` checks.
- Keep the public API of Bank v2 and the documented tool parameters stable; add new question types/themes/badges through the registries.
- New fonts must be redistributable and ship with their license text in `assets/fonts-src/`.
