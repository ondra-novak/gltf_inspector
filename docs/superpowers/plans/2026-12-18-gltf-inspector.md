# glTF Inspector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lokální single-file stránka, která načte `.gltf` a ukáže jeho technický obsah (strom scény, detaily, křížové odkazy v obou směrech, obsah accessorů, hledání).

**Architecture:** Čistá logika v `src/core/` (TypeScript, bez Vue, testovaná vitestem) postaví z JSONu `Model` (forward/reverse reference, strom scény, sirotci). Vue 3 UI v `src/ui/` je tenká vrstva nad `Model` s historií navigace. Build do jednoho `index.html` bez externích skriptů.

**Tech Stack:** Vue 3, Vite, TypeScript, vitest, `vite-plugin-singlefile`.

**Spec:** `docs/superpowers/specs/2026-12-18-gltf-inspector-design.md`

## Global Constraints

- Běží z `file://` jako jediný `index.html` po buildu; žádný `<script src=…>`, žádný fetch, žádný server, žádná Vite proxy.
- Žádné Web Workery.
- UI v angličtině; dokumentace česky.
- Jediná runtime závislost: Vue. Accessory se dekódují přes `DataView`.
- Vstup při startu: jeden `.gltf`. `.bin` se načítá na vyžádání při otevření obsahu accessoru. `data:` URI se dekódují bez dotazu. `.glb` mimo v1 (loader ho nesmí vylučovat). Textury se nenačítají, jen jméno/`uri`.
- Nedekódovat Draco/meshopt – jen označit „compressed, not decoded“.
- Cílová výkonnost: 100 MB `.bin`, accessor s 1M řádků, 10k uzlů; seznamy/tabulky virtualizované, dekódování lazy.
- Žádná editace a žádná validace spec (neplatný odkaz = „not found“).

## Review Focus

1. Odkaz na neexistující index (`mesh: 99`) – zobrazit jako „not found“, nespadnout.
2. Cyklus v `children` nebo uzel se dvěma rodiči – strom se nesmí zacyklit ani zamrznout.
3. `.gltf` bez `scenes`/`scene`, prázdný soubor, nevalidní JSON – srozumitelná chyba, ne bílá stránka.
4. Accessor bez `bufferView` (nuly) a sparse accessor, `normalized`, `byteStride`, nezarovnaný `byteOffset`.
5. Nahraný `.bin` kratší než `byteLength` – varování, accessory mimo rozsah označit chybou místo výjimky.

(Každý bod má test v úkolu, který kód vlastní – viz kroky označené „RF“.)

---

## Struktura souborů

- `src/core/types.ts` – typy `Gltf`, `Model`, `Ref`, `TreeNode`.
- `src/core/schema.ts` – tabulka polí-indexů (spec + známá rozšíření).
- `src/core/model.ts` – `buildModel`, reference, strom, sirotci.
- `src/core/buffers.ts` – `BufferStore` (data URI, ručně dodané soubory).
- `src/core/accessor.ts` – dekódování accessorů.
- `src/core/search.ts` – index klíčů a stringů.
- `src/ui/store.ts` – stav aplikace + historie navigace.
- `src/ui/*.vue` – `App`, `Loader`, `ViewTabs`, `SceneTree`, `ListView`, `Detail`, `JsonView`, `RefLink`, `AccessorTable`, `BinPrompt`, `SearchPalette`.
- `tests/fixtures.ts` – generátor malých glTF; `tests/*.test.ts`.
- `scripts/check-single-file.mjs` – ověří, že build nemá externí skripty.

---

### Task 1: Scaffold a single-file build

**Files:** Create `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.ts`, `src/ui/App.vue`, `scripts/check-single-file.mjs`, `.gitignore` (node_modules, dist).

**Interfaces:** Produces: `npm run dev`, `npm run build` (→ `dist/index.html`), `npm test` (vitest), `npm run check:build`.

- [ ] **Step 1:** Inicializovat Vite+Vue+TS projekt ručně (bez interaktivního scaffoldu), přidat `vitest`, `vite-plugin-singlefile`; `vite.config.ts` s pluginem a `base: './'`, `build.assetsInlineLimit` dost velký, bez code-splittingu.
- [ ] **Step 2:** `scripts/check-single-file.mjs` načte `dist/index.html` a selže (exit 1), pokud obsahuje `<script ... src=`, `<link rel="stylesheet"` nebo `modulepreload`. Skript `check:build` = `vite build && node scripts/check-single-file.mjs`.
- [ ] **Step 3:** Verify: `npm run check:build` → exit 0, `dist` obsahuje jediný `index.html`; `npm test` s placeholder testem projde.
- [ ] **Step 4:** Commit `chore: scaffold vite vue ts single-file build`.

---

### Task 2: Reference schema a Model (forward/reverse, strom, sirotci)

**Files:** Create `src/core/types.ts`, `src/core/schema.ts`, `src/core/model.ts`, `tests/fixtures.ts`, `tests/model.test.ts`.

**Interfaces:**
- Produces:
  - `type Path = (string|number)[]` (cesta v JSON, např. `['nodes',3,'mesh']`).
  - `interface Ref { from: Path; collection: string; index: number; exists: boolean }` (`collection` = např. `'meshes'`).
  - `interface TreeNode { index: number; children: TreeNode[]; cycle?: boolean }`.
  - `interface Model { json: Gltf; forward(path: Path): Ref|undefined; refsFrom(collection: string, index: number): Ref[]; usedBy(collection: string, index: number): Ref[]; sceneTrees: {scene: number; roots: TreeNode[]}[]; orphanNodes: number[]; collections: string[] }`.
  - `buildModel(json: unknown): Model` (vyhodí `Error` se srozumitelnou zprávou, když `json` není objekt).
  - `schema.ts`: `REF_FIELDS: Record<string /*collection*/, Record<string /*field*/, string /*target collection*/>>` a `refTargetFor(path: Path): string|undefined` (rozumí i polím indexů jako `children`, `joints`, `nodes`, a vnořeným `primitives[].attributes.*` → accessors, `.indices`, `.material`, `.targets[].*`, animace `samplers[].input/output`, `channels[].sampler/target.node`, rozšíření `KHR_texture_transform`/`KHR_materials_*` `*Texture.index` → textures, `KHR_lights_punctual` `light` → `extensions.KHR_lights_punctual.lights`).
- `tests/fixtures.ts` produces: `makeGltf(overrides?): Gltf` – minimální scéna (scene 0 → node 0 → child node 1 s mesh 0 → primitive s POSITION accessor 0).

- [ ] **Step 1:** Testy v `tests/model.test.ts`: (a) `usedBy('meshes',0)` obsahuje ref z `['nodes',1,'mesh']`; (b) `refsFrom('nodes',0)` obsahuje `children`→node 1; (c) `sceneTrees[0].roots[0].index===0` a jeho dítě je 1 i když v poli `nodes` jsou uzly v opačném pořadí; (d) uzel nedosažitelný ze scény je v `orphanNodes`; (e) RF: `mesh: 99` → `exists:false`, bez výjimky; (f) RF: `children` cyklus 0→1→0 vrací strom s `cycle:true` na opakovaném uzlu, uzel se dvěma rodiči se objeví pod oběma; (g) RF: JSON bez `scenes` → `sceneTrees=[]`, všechny uzly orphan; (h) `buildModel('x')` vyhodí Error; (i) extension ref `materials[0].pbrMetallicRoughness.baseColorTexture.index` a `extensions.KHR_materials_clearcoat.clearcoatTexture.index` jsou odkazy na `textures`.
- [ ] **Step 2:** `npx vitest run tests/model.test.ts` → FAIL.
- [ ] **Step 3:** Implementovat `schema.ts` a `buildModel` (jedním průchodem JSONem pomocí `refTargetFor`; reverse index jako `Map<string, Ref[]>` klíčované `collection:index`; DFS stromu s množinou „na cestě“ pro detekci cyklu).
- [ ] **Step 4:** testy → PASS.
- [ ] **Step 5:** Commit `feat(core): reference model, scene tree, orphans`.

---

### Task 3: BufferStore a dekódování accessorů

**Files:** Create `src/core/buffers.ts`, `src/core/accessor.ts`, `tests/accessor.test.ts`; Modify `tests/fixtures.ts` (přidat `makeBin(...)` pro sestavení `ArrayBuffer`).

**Interfaces:**
- Consumes: `Gltf` z Task 2.
- Produces:
  - `class BufferStore { constructor(json: Gltf); status(i: number): 'ready'|'needs-file'|'bad'; missing(): {index:number; uri?: string; byteLength:number}[]; supply(i: number, data: ArrayBuffer): {warning?: string}; get(i: number): ArrayBuffer|undefined }` – `data:` URI se dekódují v konstruktoru; buffer bez `uri` (GLB) je `needs-file`.
  - `interface AccessorInfo { count:number; components:number; typeName:string; componentType:number; componentTypeName:string; normalized:boolean; byteOffset:number; byteStride:number|undefined; byteLength:number; min?:number[]; max?:number[]; sparse:boolean; compressed:boolean }`
  - `describeAccessor(json: Gltf, i: number): AccessorInfo`.
  - `type DecodeResult = { ok: true; rows(start:number, n:number): number[][] } | { ok:false; reason: 'needs-buffer'|'compressed'|'out-of-range'; buffer?: number }`.
  - `openAccessor(json: Gltf, store: BufferStore, i: number): DecodeResult` – lazy, dekóduje jen požadované řádky; respektuje `byteStride`, `normalized` (vrací normalizované floaty), sparse (aplikuje na zdroj / nuly), chybějící `bufferView` = nuly; `compressed` když bufferView/primitive používá `KHR_draco_mesh_compression` nebo `EXT_meshopt_compression`.

- [ ] **Step 1:** Testy: VEC3 FLOAT s `byteOffset` nenulovým; `byteStride:16` mezi VEC3 řádky; SCALAR UNSIGNED_SHORT indexy; `normalized` UNSIGNED_BYTE 255 → 1; MAT4 vrací 16 čísel; accessor bez `bufferView` → nuly; sparse přepíše vybrané indexy; `rows(start,n)` mimo rozsah vrátí jen existující řádky; RF: buffer chybí → `needs-buffer` s indexem; RF: `supply` kratšího bufferu vrací `warning`, accessor přesahující data → `out-of-range` (žádná výjimka); `data:` URI buffer je `ready` bez `supply`; Draco accessor → `compressed`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementovat; `DataView` s little-endian čtením podle `componentType` (5120–5126).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(core): buffer store and accessor decoding`.

---

### Task 4: Vyhledávací index

**Files:** Create `src/core/search.ts`, `tests/search.test.ts`.

**Interfaces:**
- Produces: `interface SearchHit { path: Path; kind: 'key'|'value'; text: string; collection?: string; index?: number }`; `buildSearchIndex(json: Gltf): { search(query: string, limit?: number): SearchHit[] }`. Hledání je case-insensitive substring; indexuje názvy klíčů a stringové hodnoty (ne čísla); `collection`/`index` se odvodí z prvních dvou prvků cesty, pokud jde o top-level pole. Výsledky: přesná shoda před prefixem před substringem; výchozí `limit` 200.

- [ ] **Step 1:** Testy: najde klíč `extras` i hodnotu `"Armature"` v `nodes[3].name` (hit má `collection:'nodes'`, `index:3`); case-insensitive; prázdný dotaz vrací `[]`; `limit` platí; přesná shoda je první; RF: JSON s 10k uzly se zaindexuje a hledání doběhne (test s rozumným timeoutem, ne měření času).
- [ ] **Step 2:** FAIL → **Step 3:** implementace (plochý pole záznamů předpočítaných do lower-case) → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(core): search index`.

---

### Task 5: Stav aplikace, historie a načítání souboru

**Files:** Create `src/ui/store.ts`, `src/ui/Loader.vue`, `tests/store.test.ts`; Modify `src/ui/App.vue`.

**Interfaces:**
- Consumes: `buildModel`, `BufferStore`, `buildSearchIndex`.
- Produces: `store` (reactive) s: `model|null`, `buffers|null`, `error: string|null`, `view: string` (`'scene'` nebo název kolekce), `selection: {collection:string; index:number}|null`, `history`, `loadGltfText(text: string, fileName: string): void` (nastaví `error` při nevalidním JSONu, nikdy nevyhodí), `select(collection, index)` (přidá do historie), `back()`, `forward()`, `canBack`, `canForward`, `breadcrumb(): {collection:string; index:number}[]`, `supplyBuffer(i, file: ArrayBuffer): string|undefined` (varování).
- `Loader.vue`: `<input type="file" accept=".gltf,.json">` + drag&drop jednoho souboru; čte `File.text()`.

- [ ] **Step 1:** Testy store: `select` dvakrát + `back()` vrátí první výběr, `forward()` druhý; nový `select` po `back()` zahodí forward větev; RF: `loadGltfText('{bad', 'x')` nastaví `error` a `model===null`; RF: `loadGltfText('{}', 'x')` projde (prázdný model); opětovné načtení souboru resetuje historii a buffery.
- [ ] **Step 2:** FAIL → **Step 3:** implementace, `App.vue` ukáže `Loader` a chybu → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): app store, history, file loading`.

---

### Task 6: Layout, strom scény a seznamové pohledy

**Files:** Create `src/ui/ViewTabs.vue`, `src/ui/SceneTree.vue`, `src/ui/ListView.vue`, `src/ui/VirtualList.vue`; Modify `src/ui/App.vue`, `tests/store.test.ts`.

**Interfaces:**
- Consumes: `store`, `Model.sceneTrees`, `Model.orphanNodes`, `Model.collections`.
- Produces: `VirtualList` props `{ count: number; rowHeight: number }` se slotem `#row="{ index }"` (renderuje jen viditelné řádky); `SceneTree` zobrazí ploché řádky (rozbalené uzly se vloží do seznamu → virtualizace) „Name (index)“ s rozbalovacím trojúhelníkem, sekce „Orphan nodes“, scény jako kořeny; klik = `store.select('nodes', i)`; `cycle` uzel označen ⟲ a nerozbaluje se. `ViewTabs`: „Scene tree“ + jedna záložka na každou neprázdnou kolekci v `model.collections` (generický `ListView`: řádek „index  name?“).

- [ ] **Step 1:** Test (čistá funkce `flattenTree(roots, expanded: Set<string>) → {key, depth, index, hasChildren, cycle}[]` v `SceneTree.vue`‑adjacent modulu `src/ui/flatten.ts`): respektuje `expanded`, uzel se dvěma rodiči má dva různé `key`, cyklus se nerozbaluje; RF: 10k uzlů v řetězu se zploští bez rekurzivního přetečení zásobníku (iterativně).
- [ ] **Step 2:** FAIL → **Step 3:** implementace `flatten.ts` + komponenty → **Step 4:** PASS.
- [ ] **Step 5:** Ruční ověření v `npm run dev` s fixture souborem (strom, přepínání záložek, klik vybere položku). Commit `feat(ui): scene tree and list views`.

---

### Task 7: Detail, JSON s odkazy, metadata

**Files:** Create `src/ui/Detail.vue`, `src/ui/JsonView.vue`, `src/ui/RefLink.vue`, `src/ui/jsonModel.ts`, `tests/jsonModel.test.ts`.

**Interfaces:**
- Produces: `jsonRows(value: unknown, basePath: Path, model: Model, opts?: {maxInlineDepth?: number}): JsonRow[]` kde `JsonRow = { key: string; path: Path; kind: 'primitive'|'object'|'array'; preview: string; ref?: Ref; children?: () => JsonRow[]; highlight?: boolean }` – hodnota, na kterou `model.forward(path)` vrací `Ref`, má `ref`; objekt/pole s hloubkou ≤ `maxInlineDepth` (výchozí 2) se vykreslí rozbalené, hlubší lazy (`children`); klíče `extras`, `extensions` a `asset` mají `highlight:true`.
- `Detail.vue`: hlavička „Collection[index] name“, tlačítka back/forward + drobečky, sekce: JSON (přes `JsonView`), „Refers to“ (`refsFrom`), „Used by“ (`usedBy`) jako `RefLink`y (neexistující cíl = „not found“, bez navigace), `extras`/`extensions` nahoře zvýrazněné. U `matrix`, `translation` apod. se čísla zobrazí kompaktně (matice 4×4 jako mřížka).

- [ ] **Step 1:** Testy `jsonRows`: `nodes[1].mesh` row má `ref.collection==='meshes'`; `extras` row `highlight`; hluboký objekt (hloubka 5) má `children` funkci a nevytváří řádky předem; pole 100 000 čísel nevytvoří 100 000 řádků předem (lazy/chunk); RF: `ref.exists===false` pro `mesh:99`; `null` a prázdný objekt se zobrazí bez chyby.
- [ ] **Step 2:** FAIL → **Step 3:** implementace → **Step 4:** PASS.
- [ ] **Step 5:** Ruční ověření: klik na odkaz skočí na cíl, zpět vrací, „Used by“ u mesh ukáže uzly. Commit `feat(ui): detail panel with cross references`.

---

### Task 8: Accessor pohled a BIN dialog

**Files:** Create `src/ui/AccessorTable.vue`, `src/ui/BinPrompt.vue`; Modify `src/ui/Detail.vue`, `tests/accessor.test.ts` (jen pokud se zjistí chybějící případ).

**Interfaces:**
- Consumes: `describeAccessor`, `openAccessor`, `store.buffers`, `store.supplyBuffer`.
- Produces: Detail accessoru (collection `accessors`) vždy ukáže `AccessorInfo` (typ, count, componentType, byteOffset/stride/byteLength, min/max, sparse, bufferView odkaz). Tlačítko „Show data“ otevře `AccessorTable`: stránkovaná/virtualizovaná tabulka (index řádku + sloupce komponent, stránka 100 řádků, skok na řádek). Při `ok:false, reason:'needs-buffer'` se místo tabulky zobrazí `BinPrompt` se zprávou „Buffer N (uri) must be loaded to show this data“ a `<input type="file">`; po výběru `supplyBuffer`, případné varování se zobrazí, tabulka se obnoví. `compressed` → zpráva „Compressed (Draco/meshopt), not decoded“; `out-of-range` → zpráva s důvodem.

- [ ] **Step 1:** Ruční scénář s fixture (`gltf` + vedle `.bin`): bez BIN je vidět prompt, po výběru tabulka; RF: vybrat kratší soubor → varování + chyba místo pádu; druhý accessor ze stejného bufferu se otevře bez nového dotazu.
- [ ] **Step 2:** Implementovat komponenty.
- [ ] **Step 3:** Ověřit scénář v `npm run dev` (zapsat výsledek do commit message). Commit `feat(ui): accessor table and on-demand BIN prompt`.

---

### Task 9: Hledání (Ctrl+K)

**Files:** Create `src/ui/SearchPalette.vue`; Modify `src/ui/store.ts`, `src/ui/App.vue`.

**Interfaces:**
- Consumes: `buildSearchIndex` (staví se líně při prvním otevření palety).
- Produces: `store.searchOpen`; paleta otevřená `Ctrl+K` (a tlačítkem 🔍), vstup s debounce 100 ms, seznam `SearchHit` (cesta + text), šipky + Enter vyberou: hit s `collection`/`index` → `store.select(...)`, jinak (např. `asset`) se zobrazí `asset`; `Esc` zavře.

- [ ] **Step 1:** Test store: `openSearchHit(hit)` volá `select(hit.collection, hit.index)` a zavře paletu; hit bez kolekce neselhává.
- [ ] **Step 2:** FAIL → implementace → PASS.
- [ ] **Step 3:** Ruční ověření klávesnicí. Commit `feat(ui): global search palette`.

---

### Task 10: Ověření z `file://`, vzorky, README

**Files:** Create `README.md`, `scripts/make-sample.mjs` (generuje `samples/triangle.gltf` + `.bin`, bez sítě); Modify `package.json` (`"check:build"`).

- [ ] **Step 1:** `npm run check:build` → exit 0.
- [ ] **Step 2:** Otevřít `dist/index.html` přes `file://` v reálném prohlížeči (Chrome/Chromium), načíst `samples/triangle.gltf`, projít: strom, odkazy, Used by, accessor + BIN prompt, hledání. Výsledek zapsat do README (sekce „Verified“).
- [ ] **Step 3:** Pokud je k dispozici Blender export nebo Khronos vzorek, zkusit ho načíst (jen se svolením uživatele stáhnout); chyby opravit.
- [ ] **Step 4:** README (česky): jak spustit dev/build/test, jak otevřít `dist/index.html`, známá omezení (`.glb`, Draco/meshopt). Commit `docs: readme and sample`.
