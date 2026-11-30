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
| Text | Books, poems, and songs of 1928–1930 | Curated passages in `data/texts.js` |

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

A GitHub Action (`.github/workflows/collect-films.yml`) runs it every Monday and on 1 January, and commits the file when the list changes; Vercel then redeploys. If the file cannot be loaded, the site falls back to the hand-picked list in `data/films.js`.

## Deploy

```sh
npx vercel --prod --name public-domain-collage
```

## Controls

- **Space**: play or pause the record
- **← / →**: back or skip
- **Hold**: freeze the wall
- **About**: sources, and a list of everything on the wall
