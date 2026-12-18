# glTF Inspector – design

## Záměr a proč
Lokální nástroj (HTML+JS), který ukazuje **technický obsah glTF souboru**, ne model. Primární motivace: pochopit, **jak exportéry (zejm. Blender) mapují scénu do glTF** a jak data dál zpracovávat. Dokumentace spec nestačí, webové viewery ukazují jen vizuál a skrývají metadata, hex editor / JSON editor neukazují strukturu (pole `nodes[]` je přeházené, hierarchie není vidět).

## Cíle
- Rychlá navigace: strom, odkazy, historie, globální hledání.
- Viditelná skutečná hierarchie scény (rekonstruovaná ze `scenes[].nodes` + `children`).
- Metadata (`extras`, `extensions`, `asset`) viditelná hned, ne zahrabaná.
- Křížové odkazy automaticky, **v obou směrech** („odkazuje na“ i „používá ho“).
- Obsah accessorů dekódovaný podle `componentType`/`type`, stránkovaný; k tomu raw info (bufferView, byteOffset, stride, byteLength).
- Běží z `file://` bez serveru; jeden soubor `index.html` po buildu.

## Non-cíle / anti-cíle
- Žádný 3D renderer, žádný náhled modelu/textur jako hlavní funkce.
- Žádná editace ani zápis glTF.
- Nedekódovat Draco / meshopt (jen označit accessor jako „komprimovaný, nedekódováno“).
- Není to validátor (neřešit konformitu se specifikací; nesprávné odkazy jen označit jako „nenalezeno“).
- Anti-cíl: pomalé UI na velkých souborech; zobrazení plochého JSON dumpu, který nic nevysvětluje.

## Vstup
- Při startu se vybere **jen jeden `.gltf` soubor** (`<input type="file">`, případně drag&drop jednoho souboru). Vše kromě obsahu accessorů funguje hned.
- **`.bin` se načítá na vyžádání:** když uživatel otevře obsah accessoru (tabulku hodnot), zobrazí se v tom místě okno/panel se zprávou „je potřeba načíst BIN soubor“ a vlastním `<input type="file">` pro jeho výběr. Po výběru se obsah zobrazí.
- Každý `buffers[i]` se může načíst zvlášť (glTF jich může mít víc); okno uvádí, který buffer (index + `uri`) chybí. Vybraný soubor se zapamatuje pro další accessory. `data:` URI se dekódují automaticky bez dotazu. Kontrola velikosti proti `byteLength` je jen varování (moje volba).
- Textury/obrázky se nenačítají ani nezobrazují; v pohledu Images/Textures jen jméno, `uri` (resp. bufferView, mimeType).
- `.glb` je mimo v1 (loader ho nesmí vylučovat).

## Rozhraní (varianta C – hybrid)
```
┌ [Scene tree][Meshes][Materials][Accessors][BufferViews][Buffers][Skins][Animations][Images…]  🔍 Ctrl+K ┐
├ strom / seznam aktivního pohledu ─┬ detail vybrané položky (◀ ▶ historie, drobečky) ───────────────────┤
│ ▾ Scene 0                         │ Node 12 "Armature"                                                   │
│   ▾ Armature (12)                 │  translation [0,0,0]   children → node 13, node 14                   │
│     ▸ Bone (13)                   │  skin → skin 0                                                       │
│ Sirotci: …                        │  extras { … }   (zvýrazněno)                                         │
│                                   │  Used by: scene 0, node 3                                            │
└───────────────────────────────────┴──────────────────────────────────────────────────────────────────────┘
```
- Levý panel: strom scény (rozbalování) nebo seznam podle pohledu; uzly vždy s indexem v poli. Nepoužité (sirotčí) uzly zvlášť.
- Pravý panel: detail položky; hodnoty-reference jsou odkazy (klik = přechod, přidá do historie). Zpět/vpřed, drobečková cesta.
- Strukturovaná data s malou hloubkou se vykreslí jako sbalitelný JSON, hlubší se rozbalují lazy.
- Accessor detail: tabulka řádků (index, komponenty) se stránkováním; podpora sparse accessorů a normalized; min/max zobrazeno.
- Hledání (bonus): index přes klíče a stringové hodnoty celého JSONu, výsledek = cesta + hodnota, klik přejde na položku.

## Přístupy (zvažováno)
- **A) DevTools** strom + detail: rychlé, slabší na dlouhé řetězce odkazů.
- **B) Miller columns:** dobré řetězce odkazů, špatné pro hierarchii scény, horizontálně se rozrůstá.
- **C) Hybrid (vybráno uživatelem):** A + přepínač pohledů + historie + globální hledání; nejlépe splňuje „rychlou navigaci“.

## Technická rozhodnutí
(Uživatel zadal: Vue + Vite, npm/node dostupné, nutnost běhu z `file://`. Ostatní jsou moje volby.)
- Vue 3 + Vite + TypeScript (moje volba).
- Build do **jednoho souboru** (`vite-plugin-singlefile` nebo ekvivalent, bez `type=module` skriptů načítaných přes URL, aby to fungovalo z `file://`). Vite dev server jen pro vývoj. Proxy se nepoužije.
- Žádné runtime závislosti kromě Vue; dekódování accessorů přes `DataView`/typed arrays.
- Reverse-reference index se staví jednou po načtení; vyhledávací index také (leniv/ve workeru je na builderovi, pokud to bude nutné).
- Virtualizace dlouhých seznamů/tabulek (accessory mívají statisíce řádků).
- Testy pro čistou logiku (párování URI, dekódování accessorů vč. strideu/sparse/normalized, reverse reference, hledání); UI testováno ručně na vzorcích (Blender export v repu, pokud bude k dispozici).

## Rozhodnutí builder-checku (moje volby, k ověření)
- **Jazyk UI:** angličtina (terminologie glTF je anglická); dokumentace česky.
- **Workery:** nebudou (uživatel: JSON je snadné analyzovat na hlavním vlákně); dekódování accessorů je lazy.
- **Cílová velikost:** 100 MB `.bin`, accessor s 1M řádků, 10k uzlů musí zůstat svižné (virtualizace, lazy parsování, lazy strom).
- **Pohledy v1:** Scene tree + seznamové pohledy pro každé top-level pole glTF (generický fallback), speciální detail jen pro nodes, meshes, accessors, bufferViews, materials, skins, animations.
- **Reference:** hardcoded schéma polí-indexů podle spec (`mesh`→meshes, `material`→materials, …) + známá rozšíření (`KHR_texture_transform`, `KHR_materials_*` textureInfo, `KHR_lights_punctual`, …). Neznámé rozšíření se zobrazí jako JSON bez odkazů.
- **Vzorky/fixtures:** malé ručně generované glTF pro testy; Khronos Sample Assets se dají stáhnout pro ruční ověření (síť je k dispozici jen na vyžádání). Git repo je založen.
- **Ověření `file://`:** build se po dokončení otevře z `file://` v reálném prohlížeči (smoke test).

## Ponecháno na builderovi
Konkrétní komponenty a styling, velikost stránky, formát zobrazení matic (4×4), podrobnosti zvýraznění metadat, způsob indexace hledání, výběr testovacích vzorků (např. Khronos glTF-Sample-Assets).
