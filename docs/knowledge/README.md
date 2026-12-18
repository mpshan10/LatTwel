# LatTwel Verified Knowledge Base (`docs/knowledge/`)

Every `.md` file placed in this folder (except `README.md`) is **automatically loaded, indexed, and cited** by LatTwel Intelligence's Burmese + English RAG retriever (`src/lib/ai/retriever.ts`).

## How to Add a New Document

Drop any `.md` file into `docs/knowledge/`. You can use optional frontmatter for rich bilingual citation cards:

```markdown
---
id: md-my-new-guide
category: employment_rights
title_my: မြန်မာခေါင်းစဉ်
title_en: English Title
publisher: LatTwel Verified Guide
keywords: keyword1, keyword2, မြန်မာစကားလုံး
---

## Summary (Burmese)
Short Burmese summary paragraph...

## Summary (English)
Short English summary paragraph...

## Key Points (Burmese)
- အချက် ၁
- အချက် ၂

## Key Points (English)
- Point 1
- Point 2
```

Plain `.md` files without frontmatter also work automatically (titles and bullet points are extracted from `# Headings` and `- ` lists).
