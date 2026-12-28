# 0010. The journal is a public page written in the repository

Status: Accepted, 2026-12-28

## Context

The site's owner wants a personal journal beside the story, for new writing, that reads without playing through the acts. The site is static files published from a public repository ([0001](0001-no-build-step.md)).

## Decision

- The journal is its own page, `journal.html`, with its entries in `story/recipes/journal.js` ([0002](0002-recipes-as-javascript.md)). There is no editor, account or service.
- Everything in it is public. Only words approved for publishing are committed, with their real date. Drafts and private writing stay out of the repository.
- An entry's address is `journal.html#id`. A published id is not changed or used again, so links to entries keep working.
- The page counts no visits and unlocks nothing in the story.

## Consequences

- Publishing an entry is a change to the repository, checked like any other and live on merge.
- Removing an entry from the page does not remove it from the repository's history.
- Private writing, comments or posting from a phone would need hosting this decision does not provide.
