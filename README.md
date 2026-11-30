# Public Domain Collage

An always-changing audiovisual collage of works that have just entered the public domain. Prints and film clips fade in on a grid, stay a while, and give way. Passages from books, poems, and songs are laid over them, and 78 rpm records play in the corner.

Inspired by [Commonwealth](https://commonwealth.ochre.works/).

## What counts as new

Under US law, works published in 1930 entered the public domain on 1 January 2026, as did sound recordings made in 1925. The collage draws on the last three years of that harvest: works from 1928 to 1930, and recordings from 1923 to 1925.

## Sources

| Medium | Source | How |
| --- | --- | --- |
| Paintings, photographs, prints | [Art Institute of Chicago API](https://api.artic.edu/docs/) | Live: works marked public domain, dated 1926–1930 |
| Paintings, photographs | [Wikimedia Commons](https://commons.wikimedia.org/) | Live: `Category:1928–1930 paintings/photographs` |
| Music | [Internet Archive, Great 78 Project](https://archive.org/details/georgeblood) | Live: random recordings from 1923–1925 |
| Film | [Wikidata](https://www.wikidata.org/) and the [Internet Archive](https://archive.org/details/movies) | Collected weekly into `data/films.json` |
| Poetry | [Wikisource](https://en.wikisource.org/) | Collected weekly into `data/poems.json` |
| Text | Books, poems, and songs of 1928–1930 | Hand-picked passages in `data/texts.js` |

Passages of text (books, poems, songs) are switched off for now: set `SHOW_TEXT` in `src/main.js` to `true` to show them again. The poem collector keeps running, so its list stays current.

Every source fails quietly: the wall shows whatever answers.

## Run it

It is a static site with no build step.

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Collecting films

`scripts/collect-films.mjs` asks Wikidata for films released in the last three public-domain years that have an Internet Archive ID, then checks each one on the Internet Archive for a playable MP4 and its running time. It keeps one copy per film and writes `data/films.json`. The years move forward on their own each 1 January.

```sh
node scripts/collect-films.mjs                 # the current three years
node scripts/collect-films.mjs --years 1931    # any other span
```

If the file cannot be loaded, the site falls back to the hand-picked list in `data/films.js`.

## Collecting poems

`scripts/collect-poems.mjs` reads Wikisource's `Category:<year> works` for the same three years and keeps the pages that are mostly verse. It skips poems first printed after those years (letters published decades later, for instance), anonymous ones, and any page title listed in `data/poems-exclude.json`. From each poem it keeps up to three short runs of two to four lines and writes `data/poems.json`.

```sh
node scripts/collect-poems.mjs
```

The collection is only as wide as Wikisource's transcriptions: in late 2026 it finds about twenty poems from 1928–1929 and none yet from 1930.

## Updating the lists

A GitHub Action (`.github/workflows/collect.yml`) runs both collectors every Monday and on 1 January, and commits when a list changes; Vercel then redeploys.

## Deploy

```sh
npx vercel --prod --name public-domain-collage
```

## Controls

- **Space**: play or pause the record
- **← / →**: back or skip
- Hover over a print or clip for its title, maker, and year
