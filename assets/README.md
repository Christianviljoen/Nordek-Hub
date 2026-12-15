# NORDEK asset library

101 standalone SVG icons and 5 SVG brand assets. The existing demo has 52 menu tiles (3 portal + 16 HUB + 13 FIELD + 12 EXECUTIVE + 8 Control Studio), plus Home. All menu destinations are mapped in manifest.json. Actions and PLC symbols include proposed reusable controls, not promises of implemented functionality.

## Use

- Icons use 24×24 viewBox, 1.65px stroke and fixed cyan #38bdf8 on transparent background. Use 24px for actions, 32px for menu tiles. Put visible text labels beside icons; use empty alt for decorative icons.
- Filenames use lower-case kebab-case. Use paths relative to the app root, for example `assets/icons/hub/customers.svg`. Never use a leading slash on GitHub Pages project sites.
- Letterhead and PDF colour files share the same approved flat wordmark, with industrial navy #0B1624 and NORDEK cyan #00B4F5; the dark UI uses #E5EDF5 and #00B4F5. Monochrome PDF artwork is separate. All wordmarks and lettering are vector paths (no font dependency). The application mark uses the matching angular N and cyan underline; no orbital emblem, glow or gradients. The approved concept preview has been recreated as clean SVG artwork.
- PLC symbols are illustrative UI references only, not engineering-certified or deployable PLC instructions.
- Use SVG-capable PDF rendering or convert the logo to high-resolution PNG for engines that do not support SVG.
- `manifest.json` maps route hashes to asset files; `index.html` in this folder is a static preview gallery.
- Existing application code is unchanged in this asset-only delivery.
