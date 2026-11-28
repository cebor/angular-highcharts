---
name: upkeep
description: Maintenance run for angular-highcharts — update all dependencies, migrate to the newest Angular version via ng update, and realign workspace/config files with what a fresh `ng new` + `ng generate library` of that Angular version scaffolds. Use for "upkeep", "update deps", "update Angular", "bring the scaffolding up to date".
---

# Upkeep: dependencies, Angular version, scaffolding

Goal: after a run the workspace looks as if it had been freshly created with `ng new` +
`ng generate library` of the current Angular version, plus the project's intentional
deviations (list below), and every dependency is on its newest compatible version.

Work in the repo root. User writes German; answer in German.

## 0. Preconditions

```bash
git status --short          # must be clean; otherwise stop and ask
git branch --show-current   # must be master/main (check `git remote show origin`)
node --version              # must satisfy root package.json "engines"
npm view @angular/core dist-tags --json
npm view @angular/cli dist-tags --json
```

- Target = `latest` dist-tag. NEVER use `next`/`rc` tags.
- Current version: `@angular/core` in root `package.json`.
- If the target is a new **major**: also check `npm view @angular/core@<major> peerDependencies`
  (TypeScript, rxjs, zone range) and the Node range in `npm view @angular/cli@<target> engines`.

## 1. Angular update (ng update)

One major per step — for a jump over several majors repeat step 1 per major.

```bash
npx ng update                                   # overview of what is updatable
npx ng update @angular/core@<target> @angular/cli@<target>
npx ng update angular-eslint@<matching major>   # if a matching major exists
```

- Keep all migration changes `ng update` makes (they are the official migration path).
- `ng update` refuses with a dirty tree: commit in between (`chore: update Angular to <target>`)
  or use `--allow-dirty` only if the user agrees.
- Check `@angular/build`, `@angular/compiler-cli` versions afterwards — they must match the
  Angular major/minor. `ng-packagr` (while still in use, see step 3) is not updated by
  `ng update @angular/core`: `npm install -D ng-packagr@<target major>`.
- New **major**: bump the library peerDependencies in
  `projects/angular-highcharts/package.json` (`@angular/common`, `@angular/core` → `>=<major>.0.0`)
  and the "Compatibility" section in `CLAUDE.md` + README if it states versions.
  NEVER touch the `version` field (release-it only).

## 2. Remaining dependencies

```bash
npm outdated
```

For every outdated package (root `package.json` dependencies + devDependencies):

- Within the range: `npm update`.
- New major: `npm install [-D] <pkg>@latest`, but only if its peer dependencies accept the rest
  (`npm view <pkg>@latest peerDependencies`). Known couplings:
  - `typescript` → only the range `@angular/compiler-cli` declares as peer.
  - `eslint` → only a major `angular-eslint` / `typescript-eslint` support.
  - `vitest`, `jsdom` → range supported by `@angular/build` (peer of `@angular/build`).
  - `highcharts` → library peer `>=12.0.0`; on a new Highcharts major check the ESM `.src`
    paths in `CLAUDE.md` still exist (`ls node_modules/highcharts/esm/`).
  - `rxjs`, `tslib` → Angular's peer range.
- `overrides` (currently `esbuild`): check whether still needed — `npm ls esbuild` without
  the override; remove it if Angular's own version is already ≥ the override, otherwise bump it.
- `allowScripts`: versions are pinned (`pkg@x.y.z`). After install, adjust them to the
  installed versions (`npm ls @parcel/watcher esbuild fsevents lmdb msgpackr-extract`);
  drop entries for packages that are no longer in the tree.
- `npm audit` — fix only via regular updates, never `npm audit fix --force`.
- No package that cannot be updated without a breaking adjustment is silently left behind:
  name it in the final report with reason.

## 3. Scaffolding alignment (as if `ng new`)

Generate a reference workspace with exactly the CLI version that is now installed:

```bash
V=$(node -p "require('@angular/cli/package.json').version")
TMP=$(mktemp -d); REF=$TMP/ref
# `ng new` refuses to run inside a workspace → always run it with cwd outside the repo
( cd "$TMP" && npx -y @angular/cli@$V new --help )   # check the available flags of this version first
( cd "$TMP" && npx -y @angular/cli@$V new lib-angular-highcharts --directory ref \
  --defaults --skip-install --skip-git --style=css --ssr=false --routing=false \
  --zoneless --test-runner=vitest --ai-config=none )
# angular-eslint BEFORE generating the library: with >1 project, `ng add` writes no config
( cd "$REF" && npm install --ignore-scripts \
  && npx ng add angular-eslint --skip-confirmation \
  && npx ng generate library angular-highcharts --skip-install )
```

Drop flags `--help` does not list (e.g. once zoneless/vitest are the default); never answer
prompts interactively — `--defaults` plus explicit flags.

Then compare file by file (`diff -u <repo-file> "$REF/<file>"`), and list files that exist
on only one side (`diff -rq --exclude=node_modules --exclude=.git --exclude=dist . "$REF"`):

| Area            | Files                                                                         |
| --------------- | ----------------------------------------------------------------------------- |
| Workspace       | `angular.json`, `package.json` (scripts, devDependency set), `.editorconfig`, `.gitignore`, `.prettierrc`, `.vscode/*` |
| TypeScript      | `tsconfig.json`, `tsconfig.app.json`, `tsconfig.spec.json`                    |
| Lint            | `eslint.config.js`, `projects/angular-highcharts/eslint.config.js`            |
| Library         | `projects/angular-highcharts/{package.json,tsconfig.lib.json,tsconfig.spec.json}`, library `build` target in `angular.json` |
| Demo app        | `src/main.ts`, `src/index.html`, `src/styles.css`, `src/app/*` (file naming!), `public/` |

Observed with CLI 22.2.5 (re-check every run, the scaffold moves): library builds with
`@angular/build:library` (no `ng-package.json`, no `tsconfig.lib.prod.json`, no `ng-packagr`),
per-project `eslint.config.js`, static files in `public/` instead of `src/assets` +
`favicon.ico`, component files `app.ts`/`app.html`/`app.css`, `app.config.ts`, `.prettierrc`,
`.vscode/`.

Files the repo has but the reference does not (e.g. `ng-package.json`) are migrated into the
reference's place and deleted — check that nothing configured there is lost (`assets`,
`allowedNonPeerDependencies`, `dest`). On a builder switch for the library, compare the build
output before/after: `dist/angular-highcharts/package.json` (`exports`, `module`, `typings`,
`sideEffects`), `fesm2022/`, `.d.ts` files — they must stay consumer-compatible.

Apply every difference **unless** it is an intentional deviation:

- Demo app project name `lib-angular-highcharts`, prefix `app`, larger production `budgets`
  (Highcharts bundles are big); demo content itself (gallery components, assets' content).
- `tsconfig.json` `paths` → `angular-highcharts: dist/angular-highcharts` (the demo resolves
  the built library), project `references` for the library tsconfigs.
- Test setup: `providersFile` → `test-providers.ts` (zoneless TestBed), `jsdom`,
  `"types": ["vitest/globals"]` in the spec tsconfigs.
- Root `package.json`: name, `engines`, `release` / `build:lib` scripts, `release-it`,
  `@highcharts/map-collection`, `highcharts`, `overrides`, `allowScripts`.
- Library `package.json`: metadata (author, homepage, repository, keywords, license),
  peerDependencies incl. `highcharts`, `version`.
- `eslint.config.js`: the library-specific relaxations described in `CLAUDE.md`
  (unprefixed selector, NgModule directive, untyped module token) — move them into the
  per-project config if the scaffold splits it.
- `ChartDirective` stays `standalone: false`, `ChartModule` stays — never migrate
  library code to "new style" just because the scaffold does so (breaking for consumers).
- Extra repo files (`.github/`, `CLAUDE.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.gitmessage`,
  `.claude/`, `.omp/`, root `README.md`, `LICENSE`) stay; the reference's `README.md` files
  are ignored.

After a structural change (builder, file layout, lint config split) update the matching
sections in `CLAUDE.md` (Key files, Architecture, Testing) and `CONTRIBUTING.md`.

New compiler options, builder options, lint rules or file conventions from the reference
are adopted. Renaming demo files to the new naming convention (e.g. `app.component.ts` →
`app.ts`) is in scope — adapt imports/specs too. If a newly adopted strict option or lint rule
produces errors: fix the code, do not switch the option off. If adopting it would change the
library's public API: do not adopt, name it in the report.

Remove the reference workspace afterwards (`rm -rf "$TMP"`).

## 4. Verification

Once, after the last change, in this order:

```bash
npm ci                               # lockfile consistent
npm run build:lib
npm test -- --watch=false
npm run lint
npx ng build                         # demo app production build
```

Fix failures at the root cause, then rerun the failed check. No `--force`/`--legacy-peer-deps`
unless the user explicitly agrees.

## 5. Commits

Separate commits via the eval `commit` namespace (only own changes):

1. `chore: update Angular to <target>` — ng update incl. migrations, peerDependencies.
2. `chore: update dependencies` — other packages, overrides, allowScripts.
3. `chore: align workspace with Angular <target> scaffolding` — step 3.

If one of the steps changed nothing, skip its commit. Do not push.

## 6. Release (only on request)

Not part of upkeep unless the user asks for it. Then according to `CLAUDE.md`:

- New Angular **major** → library version follows the major: `npm run release -- <major>.0.0 --ci --dry-run`.
- Otherwise `npm run release -- patch --ci --dry-run`.
- Check the dry run, run without `--dry-run`, then `git push --follow-tags`;
  afterwards `npm view angular-highcharts version` (publish happens via `npmpublish.yml`).

## Final report

Table: package | old | new; plus adopted scaffolding changes, deliberately skipped
deviations with reason, packages not updated with reason, results of the checks.
