# Launch: shravanrevanna.me

## Headline

**My portfolio doesn't describe my AI agents. It is one.**

Alternates:

- I gave my portfolio an AI clone. It doesn't just answer, it acts.
- Ask my portfolio for something to watch. It opens a music video about my own projects.

## LinkedIn

My portfolio doesn't describe my AI agents. It is one.

TLDR: type `ai` on shravanrevanna.me and my AI clone takes over the terminal. It answers from everything on the site, then acts on the page.

Most portfolios list "AI agents" under skills. Mine hands you one.

Ask "show me his best projects" and it scrolls to Projects while it names three.
Ask how six AI agents turned a ₹10L paper portfolio into ₹23.66L in 10 days, and it walks you through it.
Ask for something to watch and it opens a music video about my own work.
Say you're hiring and it offers my resume and my email.

The model asks. The code decides.
It gets 4 tools and an allowlist. It can only open links that already exist on the site. Anything else gets blocked, and the terminal tells you.

It keeps itself current.
Every deploy pulls my latest GitHub repos into the "recently shipped" feed.
Atlas numbers load live: 347 projects, 1.17M lines of code, 4,979 commits.

There's no app server.
Static files on GitHub Pages, and two Groq models behind the terminal: when one is rate limited, the other answers.

It's open source under MIT.
Fork it, swap in your own portfolio-data.json, and your portfolio starts taking action too.

Try it: shravanrevanna.me → type `ai` → ask "show me his best projects".
Code: github.com/myselfshravan/myselfshravan.github.io

## X thread

**1/**

```text
1/ My portfolio doesn't describe my AI agents. It is one.

Type `ai` on shravanrevanna.me and my AI clone answers from everything on the site, then acts on the page: it scrolls to the right section, opens the project, pulls up my resume, copies my email.
```

**2/**

```text
2/ Ask "show me his best projects" and it scrolls to Projects while it names three.

Ask how six AI agents turned a ₹10L paper portfolio into ₹23.66L in 10 days, and it walks you through it.

Ask for something to watch and it opens a music video about my own work.
```

**3/**

```text
3/ The model asks. The code decides.

It gets 4 tools and an allowlist. It can only open links that already exist on the site. Anything else gets blocked, and the terminal tells you.
```

**4/**

```text
4/ It keeps itself current.

Every deploy pulls my latest GitHub repos into the "recently shipped" feed. Atlas numbers load live: 347 projects, 1.17M lines of code, 4,979 commits.
```

**5/**

```text
5/ No app server.

Static files on GitHub Pages, and two Groq models behind the terminal: when one is rate limited, the other answers.
```

**6/**

```text
6/ Open source under MIT. Fork it, swap in your own portfolio-data.json, and your portfolio starts taking action too.

github.com/myselfshravan/myselfshravan.github.io
```

**7/**

```text
7/ Try it: shravanrevanna.me → type `ai` → ask "show me his best projects".
```

---

## Before you post

Not part of the copy.

1. **Replace `public/og_image.png`.** Every LinkedIn and X preview of the site still shows the 2025 card, with an old internship title and "150+ projects shipped".
2. **Record a 20-second capture** of the AI scrolling to Projects and opening one. Attach it to both posts.
3. **Merge and push the branch,** so the repo matches the post: README, MIT license and a green CI badge. Pushing `main` also publishes the one commit that is still local-only.
4. **Cap the Groq key's spend.** The key ships in the browser bundle, and launch traffic hits it directly.
