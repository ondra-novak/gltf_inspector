# glTF Inspector

Lokální nástroj pro technický rozbor `.gltf` souborů (ne renderer): strom scény, detaily uzlů,
křížové odkazy v obou směrech („Refers to“ / „Used by“), obsah accessorů a hledání.
Běží z `file://` jako jediný `index.html`.

## Použití

```bash
npm install
npm run build          # -> dist/index.html (jediný soubor, otevřít dvojklikem / file://)
npm run dev            # vývojový server
npm test               # jednotkové testy (vitest)
npm run check:build    # build + kontrola, že dist neobsahuje externí zdroje
node scripts/make-sample.mjs   # vygeneruje samples/triangle.gltf + .bin
node scripts/smoke.mjs [out.png]  # smoke test z file:// v headless Chrome (vyžaduje google-chrome a build)
```

- Při startu vyberte jeden `.gltf`. Obsah accessoru (`Show data`) vyžádá příslušný `.bin` až ve chvíli, kdy je potřeba.
- `Ctrl+K` otevře hledání přes klíče a řetězcové hodnoty.

## Verified

`npm run check:build && node scripts/smoke.mjs` – otevření `dist/index.html` přes `file://`, načtení
`samples/triangle.gltf`, strom + sirotci, extras, navigace odkazem a zpět, „Used by“, výzva k načtení BIN
a tabulka accessoru, hledání přes `Ctrl+K`; bez chyb v konzoli.

## Omezení

- `.glb` není podporováno (v1). Textury se nenačítají, zobrazí se jen jméno/`uri`.
- Draco / meshopt se nedekódují (accessor je označen jako komprimovaný).
- Kontrola mezí čte proti celému bufferu, ne proti `byteLength` bufferView.
