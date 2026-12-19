# Copilot repository instructions

Follow [AGENTS.md](../AGENTS.md) for the full repository conventions.

## Environment and verification

- Use pnpm only and Node >= 22.22.0. If needed, run
  `export PATH="$HOME/.config/nvm/versions/node/v22.22.0/bin:$PATH"`.
- Run `pnpm check` before and after changes, then `pnpm build`.

## Architecture and styling

- Astro 7 uses `<ClientRouter />`; use document-level event delegation for
  interactions that must survive client-side navigation.
- Put global styles in `src/assets/styles/main.scss`. Use Bulma 1.0.4 Sass
  module imports and existing `--aw-*` tokens; support dark mode and
  `[data-theme='light']`. Never override Bulma classes or use `!important`.

## Post-change checklist

For every user-visible or architectural change:

1. Update `CHANGELOG.md` under `## Unreleased` using non-empty Keep a Changelog
   1.1.0 sections: `Added`, `Changed`, `Fixed`, or `Security`.
2. Update `PROJECT_CMS_OVERVIEW.md` when routes, components, `data-*` selectors,
   CSS contracts, workflows, or CMS schemas change; keep it accurate to the code.
3. Run `pnpm check` and then `pnpm build`; confirm zero errors or warnings, or
   report any failures or warnings.

When suggesting commit messages, use Conventional Commits (`feat:`, `fix:`,
`docs:`, `ref:`, `chore:`, or `feat!:`). Release Please derives releases from
the commit history; not every commit type triggers a version bump.
