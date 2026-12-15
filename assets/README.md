# NORDEK asset library

101 standalone SVG icons and 5 SVG brand assets. The existing demo has 52 menu tiles (3 portal + 16 HUB + 13 FIELD + 12 EXECUTIVE + 8 Control Studio), plus Home. All menu destinations are mapped in manifest.json. Actions and PLC symbols include proposed reusable controls, not promises of implemented functionality.

## Use

- Icons use 24×24 viewBox, 1.65px stroke and fixed cyan #38bdf8 on transparent background. Use 24px for actions, 32px for menu tiles. Put visible text labels beside icons; use empty alt for decorative icons.
- Filenames use lower-case kebab-case. Use paths relative to the app root, for example `assets/icons/hub/customers.svg`. Never use a leading slash on GitHub Pages project sites.
- Letterhead and PDF colour files share the same master artwork. Monochrome PDF artwork is separate. Logo wordmarks are vector paths (no font dependency). The logos are an interpretation of the existing demo's NORDEK Industries wordmark, not a confirmed corporate master.
- PLC symbols are illustrative UI references only, not engineering-certified or deployable PLC instructions.
- Use SVG-capable PDF rendering or convert the logo to high-resolution PNG for engines that do not support SVG.
- `manifest.json` maps route hashes to asset files; `index.html` in this folder is a static preview gallery.
- Existing application code is unchanged in this asset-only delivery.
