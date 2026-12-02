# Flux Learns to Write (UniFlux) · project page

This is a single static page with no build step. It also works when `index.html` is opened straight from disk.

Intended URL, from the paper: `https://plan-lab.github.io/Fluxwrite/`

## Publish on GitHub Pages

1. Create a repository named `Fluxwrite` under `plan-lab`. Copy everything in this folder to the repository root, including the hidden `.nojekyll` file.
2. Go to **Settings → Pages → Deploy from a branch**, then choose `main` and `/ (root)`.

All paths are relative, so the page also works from a sub-folder.

## Fill in before going public

- **arXiv and Code buttons.** In `index.html`, find each `<span class="soon">` and replace it with a link. For example: `<a href="https://arxiv.org/abs/XXXX">arXiv</a>`.
- **BibTeX.** Update the entry in `<pre id="bib-text">` once the arXiv ID or venue is known.
- **Gallery images.** The images under "It still draws" come from Fig. 19. Their supplementary PDF has the metadata title "Qwen-Image-2512 …", so confirm they are UniFlux outputs.

## Look

The page has a bold, playful style:

* warm cream background;
* big cobalt and orange shapes;
* chunky Bricolage Grotesque headings with Plus Jakarta Sans for body text;
* sticker-style section labels and rounded, slightly tilted cards;
* small coloured squares that echo the pixels in the UniFlux logo.

Colours and fonts are set as variables at the top of `assets/css/style.css`.

## What is on the page

The page is laid out in five labelled sections. Each section opens with a sticker label and a large heading.

1. **Title page.** Title, authors, logos, links (arXiv, Code, BibTeX) and two text-to-image samples. The abstract is behind a "Read the abstract" toggle.
2. **Overview.** One model, both directions. UniFlux answers a question about an image (typed out block by block), and generates an image from a prompt.
3. **The problem.** Three short reasons why image generators don't already "write".
4. **The approach.**
   - Stage I: three ways of writing the same answer, side by side.
   - Stage II (X-GRPO): the write → prompt → redraw → check loop, using the example from Fig. 1.
5. **Results.**
   - An attention before/after slider (Fig. 2).
   - Four short question-and-answer examples.
   - A prompt-following comparison with other models (Fig. 7).
   - A small gallery.
6. **Citation.**

Animations are kept to a few, and each one explains something:

- The title is revealed once: each line appears as coloured squares that turn into letters.
- The overview answer is written block by block.
- The Stage I comparison and the Stage II loop play only while they are on screen.
- The slider moves once to show that it can be dragged.

All motion is turned off for visitors who set "reduce motion" on their device. Clicking any image enlarges it.

## Files

```
index.html
assets/css/style.css      layout and colors (variables at the top)
assets/css/fonts.css      Bricolage Grotesque, Plus Jakarta Sans (SIL OFL), inlined
assets/js/main.js         teaser typing, attention slider, image viewer, BibTeX copy
assets/img/               logos/, ex/ (examples), gen/ (generations), fig-overview.webp, og-image.png
```
