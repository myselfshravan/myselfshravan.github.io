# Shravan Revanna - Modern Portfolio

A cutting-edge portfolio website built with the latest web technologies, showcasing expertise in AI, ML, and full-stack development.

## 🚀 Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) with App Router
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) with custom animations
- **UI Components**: [shadcn/ui](https://ui.shadcn.com/)
- **Animations**: [Framer Motion](https://www.framer.com/motion/) + [GSAP](https://greensock.com/gsap/)
- **Theme**: Dark/Light mode with [next-themes](https://github.com/pacocoursey/next-themes)
- **Icons**: [Lucide React](https://lucide.dev/) + [Devicons](https://devicons.github.io/devicon/)
- **Deployment**: GitHub Pages with GitHub Actions

## ✨ Features

### Modern Design

- **Responsive Design**: Optimized for all devices from mobile to desktop
- **Dark/Light Theme**: Seamless theme switching with system preference detection
- **Glass Morphism**: Modern glass-blur effects and gradient backgrounds
- **Interactive Animations**: Advanced GSAP and Framer Motion animations
- **Smooth Scrolling**: Elegant section transitions with scroll-triggered animations

### Performance

- **Static Site Generation**: Optimized build for fast loading
- **Image Optimization**: Next.js Image component with lazy loading
- **Code Splitting**: Automatic code splitting for optimal performance
- **SEO Optimized**: Meta tags, Open Graph, and structured data
- **Accessible**: zero axe WCAG 2 A/AA violations on desktop and mobile

### Always current

- **Projects** come from `src/lib/portfolio-data.json`: featured flagships plus a filterable index.
- **GitHub stars and the "recently shipped" feed** come from `src/lib/github-repos.json`, refreshed by `npm run sync:github` on every deploy.

## 🛠 Development

Requires Node 24 (`.nvmrc`).

```bash
npm ci
npm run dev           # http://localhost:3000
npm test              # jest
npm run lint
npm run sync:github   # refresh repo stars and push dates
npm run build         # static export to out/
```

Every push to `main` builds and deploys to GitHub Pages (`.github/workflows/nextjs.yml`).

## 📬 Contact

**Shravan Revanna**

- Website: [shravanrevanna.me](https://shravanrevanna.me)
- Email: [shravanrevanna@gmail.com](mailto:shravanrevanna@gmail.com)
- LinkedIn: [@shravanrevanna](https://linkedin.com/in/shravanrevanna)
- GitHub: [@myselfshravan](https://github.com/myselfshravan)

---

Built with ❤️ by [Shravan Revanna](https://shravanrevanna.me)
