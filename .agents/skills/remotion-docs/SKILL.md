---
name: remotion-docs
description: Search Remotion documentation
version: 4.0.549
---

This skill teaches you how to discover and read current Remotion documentation.
If this is not relevant, load Remotion Best Practices (`remotion-best-practices` skill) instead.

## Searching the docs

Search at https://www.remotion.dev/docs/ or use the following API with an authorized search-only key for your index. Keep the key out of URLs and source control.

```
POST https://<application-id>-dsn.algolia.net/1/indexes/*/queries
X-Algolia-Application-Id: <application-id>
X-Algolia-API-Key: <search-only-key>
Content-Type: application/json

{
  "requests": [
    {
      "query": "<your search query>",
      "indexName": "remotion",
      "params": "attributesToRetrieve=[\"hierarchy.lvl0\",\"hierarchy.lvl1\",\"hierarchy.lvl2\",\"url\"]&hitsPerPage=10"
    }
  ]
}
```

Each hit contains a `url` field pointing to the documentation page.

## Fetching a page as Markdown

Append `.md` to any Remotion docs URL to retrieve its Markdown source (saves tokens):

```
https://www.remotion.dev/docs/use-video-config.md
https://www.remotion.dev/docs/sequence.md
https://www.remotion.dev/docs/lambda/rendermediaonlambda.md
```

## Workflow

1. Search the documentation site or your configured index for the concept or API you need.
2. Pick the most relevant URL(s) from the results.
3. Fetch each URL with the `.md` suffix.
4. Implement using the current documentation rather than memorized API knowledge.
