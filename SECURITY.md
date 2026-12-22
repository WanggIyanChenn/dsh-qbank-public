# Security and sensitive data

## Sensitive data policy

This repository must not contain:

- personal absolute paths, local device/workspace identifiers, or private backup locations;
- access tokens, API keys, passwords, cookies, private keys, or credentials of any kind;
- private question banks, exam papers, student/teacher records, or other non-public data;
- an individual's private contact details or identity documents.

`fixtures/` is synthetic. When adding content, use synthetic or clearly licensed public material and anonymize any metadata. Remove local configuration files before committing. `.gitignore` excludes build outputs, caches, dependencies, and environment files.

Run:

```bash
npm run scan
npm test
```

The scan script (`tools/scan-sensitive.mjs`) is a guard, not a complete audit. Review the diff before publishing. CI runs the scan and tests on each push and pull request.

## Reporting

- Do not paste secrets or private data into a public issue.
- For a vulnerability or accidental sensitive-data exposure, use GitHub's private vulnerability reporting / security advisory flow for this repository, or open a minimal issue asking for a private channel without including the sensitive content.
