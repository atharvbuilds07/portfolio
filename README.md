# Atharva Amar Vadam – Portfolio

A static portfolio website (HTML, CSS, JavaScript + Three.js). No build step, no dependencies to install.

## Folder structure
```
atharva-portfolio/
├── index.html          ← the page (must stay at the top level)
├── style.css           ← all styles
├── script.js           ← animations, planet, navigation, carousel, contact actions
├── .gitignore
└── assets/
    ├── profile.jpg
    ├── Atharva_Amar_Vadam_Resume.pdf     ← the Resume button downloads this file
    └── certificates/                     ← certificate images and PDFs
```
Keep the folder and file names exactly as they are (they are case-sensitive once the site is online).

## Run it on your computer
The page uses JavaScript modules, so open it through a small local server, not by double-clicking `index.html`:
- VS Code: install **Live Server**, right-click `index.html` → **Open with Live Server**, or
- Terminal: `python -m http.server 5500` inside this folder, then open http://localhost:5500

## Deploy (GitHub + Vercel)
1. Put the contents of this folder in a new GitHub repository (files at the top level of the repo).
2. On vercel.com choose **Add New → Project**, import the repository, set **Framework Preset = Other**, leave Build Command and Output Directory empty, and click **Deploy**.
3. Every later change you commit to GitHub is published automatically.

## Things you may want to edit
- Resume file: replace `assets/Atharva_Amar_Vadam_Resume.pdf` (keep the same name).
- Photo: replace `assets/profile.jpg`.
- Project links: the **GitHub** / **Live Demo** buttons are in the Academic Projects section of `index.html` (the Virtual Mouse card has none yet).
- Typed roles in the hero: the `ROLES` list at the top of `script.js`.
- Planet and animation settings: the `CONFIG` block at the top of `script.js`.

## Notes
- The page loads Three.js from the jsDelivr CDN and fonts from Google Fonts, so visitors need an internet connection.
- The Email buttons open Gmail compose; the phone button dials on phones and copies the number on computers.
