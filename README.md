# iMG website – demo

A static demo of the iMG website in two styles: **Style A, white / classic** (root folder) and **Style B, deep navy** (`navy/` folder, same pages and file names). It is plain HTML, CSS and a little JavaScript, with no framework and no server needed.

## View it

- **Locally:** open `index.html` in a browser, or run `npx serve .` in this folder.
- **Online:** turn on GitHub Pages (Settings → Pages → Deploy from a branch → `main` / root). The white version is then at `https://celina529.github.io/iMG-website-demo/` and the navy version at `https://celina529.github.io/iMG-website-demo/navy/`.

## Pages

| Page | File |
|---|---|
| Home | `index.html` |
| About › Who We Are | `about.html` |
| About › Team | `team.html` |
| About › Careers | `careers.html` |
| About › Contact Us | `contact.html` |
| Investment Platform › Areas of Focus | `areas-of-focus.html` |
| Areas of Focus › Microgrid | `microgrid.html` |
| Areas of Focus › Utility BESS | `utility-bess.html` |
| Areas of Focus › Distributed & Edge AI Data Centers | `distributed-edge-ai-data-centers.html` |
| Investment Platform › Local Sites | `local-sites.html` |
| Investment Platform › Select Investments | `select-investments.html` |
| Investment Platform › Value Creation | `value-creation.html` |
| News & Insights › News | `news.html` |
| News & Insights › Insights | `insights.html` |
| Disclaimer & Privacy | `disclaimer.html` |

## How it is built

- Each page's content is already written into its `.html` file, so it shows even with JavaScript turned off.
- `assets/dc-lite.js` (about 7 KB) adds the interactions: the dropdown menus, the map hover cards on Local Sites, the filter tabs on News, Insights and Select Investments, and the Contact form's thank-you message.
- The page sources are in `src/pages/*.dc.html` (white) and `src/pages-navy/*.dc.html` (navy), one file per page plus `Header` and `Footer`. To change text or layout, edit the source and rebuild:

```bash
npm install
npm run build
```

This rewrites the `.html` files in the root folder and in `navy/`. Images are in `assets/img/`.

## Placeholders still to fill in

Text in square brackets, such as `[Date]`, `[2-line summary]`, `[Insight title]`, `[HK entity name]` and the Team bios, is placeholder copy to be replaced before launch.
