# Nolu AI icons

`brand` holds the official Nolu artwork, copied unchanged from the design system: the violet wave of an n and a u with an apricot dot. Change it there first, then copy the files here.

`prod`, `nightly`, and `dev` each contain an Icon Composer project and the generated icons for that channel. Production uses the brand violet, nightly uses graphite, and development uses steel blue.

From the repository root, run `pnpm exec vp run icons:export` to regenerate the web, desktop, and iOS icons, including the layers inside the Icon Composer projects. The exporter uses Sharp and includes the macOS safe area. Run `pnpm exec vp run icons:check` to check the generated files without writing them.

Run `node scripts/export-android-icons.ts` for the adaptive, monochrome, and notification icons in both mobile clients. The splash screens, widgets, in-app marks, and disk image backgrounds contain their own copies of the mark, so update them as well.
