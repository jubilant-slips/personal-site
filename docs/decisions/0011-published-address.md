# 0011. The site is published at jubilant-slips.github.io

Status: Accepted, 2026-12-28. Replaces the published address in [0007](0007-visit-counts.md); the rest of that decision stands.

## Context

GitHub Pages serves the site under its owner's account name. The account was renamed from `COValhalla` to `jubilant-slips`, so the site moved to `https://jubilant-slips.github.io/personal-site/` and the old address answers 404. GitHub redirects a renamed repository, but not its Pages site or the account's profile page. The visit counter counts only at the published address, so it stopped counting. The owner chose to keep the new name.

## Decision

- The site's address is `https://jubilant-slips.github.io/personal-site/`. The link-preview tags in `index.html`, `SITE` in `engine/addons/visits.js` and the documents name it.
- The GoatCounter site keeps its code, `covalhalla`, which does not depend on the GitHub account. Counts go on in the same dashboard, beside the earlier ones.
- Where 0007 names `covalhalla.github.io`, read `jubilant-slips.github.io`.

## Consequences

- Links already shared to the old address stay broken; nothing in this repository can redirect them.
- Visits between the rename and this change were not counted.
- A browser keeps its `#toggle-goatcounter` choice per address, so one that stopped counting its own visits at the old address has to do it again at the new one.
- Another rename, or a custom address, moves the site again and needs the same places changed. The smoke test serves the page at the address in `og:url`, so it fails when the counter's address differs from it.
