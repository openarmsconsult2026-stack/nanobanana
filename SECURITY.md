# Security

## Reporting a vulnerability

Please email **openarmsconsult2026@gmail.com** with the subject
`security: nanobanana` rather than opening a public issue.

## Threat model

NanoBanana is a **single-operator creative tool** running on localhost.
The trust boundary is the machine running `npm run dev`. There is no
authentication, no multi-tenancy, and no user-facing deployment.

### API key handling

All API keys (`GEMINI_API_KEY`, `FAL_KEY`) are server-side only and
read from `.env.local` (gitignored). They are **never** prefixed with
`NEXT_PUBLIC_`, so they are not bundled into the client JavaScript.

The keys are used in Next.js API routes (`app/api/*`) that run
server-side. A local attacker with filesystem access could read
`.env.local` directly, but that is the same trust boundary as having
shell access to the machine.

### Generated content

AI-generated images and videos are saved to `public/generated/`
(gitignored, never committed). The `output/` directory stores ad
project metadata as JSON (also gitignored). No generated content
leaves the host unless the operator explicitly exports it.

### Prompt injection surface

The Ad Studio's script-writer flow sends user-provided brand
guidelines, business names, and scene descriptions to Gemini Flash for
prompt engineering. A malicious input could influence the generated
prompts, but the blast radius is limited to the quality of the generated
images — there is no downstream system that trusts the LLM output as
executable code, SQL, or HTML.

## Known limitations

- **No rate limiting on API routes.** A script hitting `/api/generate`
  in a loop could exhaust Gemini/Fal quotas. This is acceptable for a
  localhost tool but would need middleware if deployed publicly.
- **File-based persistence has no locking.** Concurrent writes to
  `output/ad-projects.json` from multiple tabs could corrupt data.
  Single-operator tools do not need file locks.
- **No input sanitization on project names.** Project names are stored
  as JSON strings and rendered in React (which escapes by default), so
  XSS is not a vector. But filenames derived from project names could
  be problematic on some filesystems if they contain path separators.
