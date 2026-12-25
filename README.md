# F1 Chronicles

Every Formula One World Championship race from 1950 to 2026. Plain HTML, CSS and JavaScript: open `index.html`, nothing to install.

## Data

Results come from [F1DB](https://github.com/f1db/f1db), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The season essays and race notes are AI-written commentary from the first version of this project and have not been checked line by line; the site says so where they appear.

## Updating

    cd pipeline
    git clone --depth 1 https://github.com/f1db/f1db
    python3 load.py
    python3 data.py ..

Needs Python 3 with PyYAML. The first version of the site is on the `baseline` branch.
