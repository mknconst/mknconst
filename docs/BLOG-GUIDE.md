# Blog guide – how to add posts

You never edit HTML. You add a **row in a Google Sheet** (or a `.md` file) and the site builds the page,
the blog list, the homepage "latest posts", the sitemap and the Google data for you.

## One-time setup (10 minutes)

1. Open `site.config.json` and set **`siteUrl`** to your real website address (no trailing slash).
2. Google Sheets → New sheet → File → Import → upload `content/posts.csv` (it has the right column names).
3. In the sheet: **File → Share → Publish to web → pick the sheet tab → "Comma-separated values (.csv)" → Publish**.
   Copy the link.
4. GitHub repo → **Settings → Secrets and variables → Actions → Variables → New variable**
   Name `SHEET_CSV_URL`, value = that link.
5. (Contact form) Get a free key at web3forms.com using mknconst@gmail.com and paste it into `site.config.json` → `contactForm.web3formsAccessKey`.

From now on GitHub rebuilds the site **every day at 6:00 AM IST** and whenever you push. Posts whose date has
arrived go live by themselves. You can also press **Actions → Build blog and site → Run workflow** for an instant update.

> Published-to-web sheets refresh in about 5 minutes after you edit them.

## Sheet columns

| Column | Required | What to put |
|---|---|---|
| `title` | yes | Article title (aim for under 60 characters, include the main keyword) |
| `content` | yes | The article in **Markdown** (`## Heading`, `- bullets`, `**bold**`, `[text](url)`). HTML also works. Don't add a `# H1` – the title is the H1 |
| `slug` | no | URL ending, e.g. `house-renovation-cost-chandigarh`. Blank = made from the title |
| `publish_date` | no | `YYYY-MM-DD`. **Blank = next free slot**: posts go out in sheet order, one every `autoScheduleEveryDays` days (default 3) |
| `status` | no | `draft` = never published (review first). Blank or `ready` = publish when the date arrives |
| `category` | no | One category, e.g. `Renovation` |
| `tags` | no | Comma separated |
| `keywords` | no | Main keyword + variations (used in the structured data) |
| `meta_description` | no | 140–155 characters shown in Google. Blank = taken from the excerpt/article |
| `excerpt` | no | 1–2 sentences for the blog cards |
| `image` | no | A full image URL, or a file name you uploaded to `img/blog/`. Blank = one of the default blog images |
| `image_alt` | no | Describe the image (helps Google Images + accessibility) |
| `author` | no | Blank = the team author from `site.config.json` |
| `faq` | no | `Question? :: Answer. \|\| Question 2? :: Answer 2.` → shown on the page and sent to Google as FAQ data |

Tips
- **Delete a row = the post disappears** on the next build. Set `status` to `draft` to hide it but keep it.
- If the sheet can't be downloaded, the build **stops without touching the site**, so posts are never wiped by an outage.
- To paste a long article into one cell: double-click the cell (edit mode) first, then paste.
- No Google Sheet? Put posts in `content/posts.csv` (save from Excel as CSV) or drop `.md` files into `content/posts/` – see the two samples there.

## Prompt to give your AI (copy, fill in the brackets)

```
You are writing a blog post for MKN Constructions, a building, renovation and interior contractor in
Sector 41-A, Chandigarh, serving Chandigarh, Mohali, Panchkula and Zirakpur.

Topic: [topic]
Main keyword: [keyword]   Secondary keywords: [a, b, c]
Reader: [e.g. homeowner planning a renovation]
Local details to include if true: [e.g. sectors, authorities, climate/monsoon issues]
Facts I confirm are correct: [prices, rules, timelines – only use what I give you]

Rules:
- 900–1,400 words, written for a real homeowner, plain English, short paragraphs.
- Use ## headings (no # heading), bullet lists where useful, one small table if it helps.
- Do NOT invent prices, laws, approval rules, statistics, client stories or awards. If unsure, say "check with the local authority" or leave it out.
- Mention a free site visit / quote once, naturally, near the end.
- Then give these fields, each on its own line, exactly in this form:

TITLE:
SLUG:
CATEGORY:
TAGS:
KEYWORDS:
META_DESCRIPTION: (140–155 characters)
EXCERPT: (max 200 characters)
IMAGE_ALT:
FAQ: Question? :: Answer. || Question? :: Answer.   (3–4 questions)
CONTENT: (the article in Markdown)
```

Copy each field into its column. **Always read the post once before it goes live** (change `status` from `draft`
to blank/`ready`). Google ranks helpful, accurate, locally-specific content; mass-produced generic AI text is what
it demotes.
