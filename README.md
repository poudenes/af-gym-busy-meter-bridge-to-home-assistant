# Anytime Fitness Drukte voor Home Assistant

Zet de live drukte van Anytime Fitness-clubs als sensoren in Home Assistant.
Een custom integration, installeerbaar via HACS.

> Gebruikt de onofficiële privé-API van de AF-app (gebaseerd op
> [af-unofficial-mcp-server](https://github.com/Sajush00/af-unofficial-mcp-server), MIT).
> Die API kan zonder waarschuwing veranderen.

## Installatie via HACS

1. HACS → menu (⋮) → **Custom repositories**
   - Repository: `https://github.com/poudenes/af-gym-busy-meter-bridge-to-home-assistant`
   - Type: **Integration**
2. Zoek **Anytime Fitness Drukte**, installeer en **herstart Home Assistant**.
3. Instellingen → Apparaten & diensten → **Integratie toevoegen** → *Anytime Fitness Drukte*.
4. Vul het telefoonnummer van je AF-account in (`06…` mag, dat wordt `+316…`) en daarna de sms-code.

Handmatig kan ook: kopieer `custom_components/af_drukte` naar `config/custom_components/` en herstart.

## Sensoren

Per club komt er een apparaat met drie sensoren. De entity_id's zijn gelijk aan die van de vroegere Docker-bridge, dus bestaande dashboards blijven werken.

| Entiteit | Waarde | Attributen |
|---|---|---|
| `sensor.af_drukte` | aantal mensen nu | `club`, `af_number`, `typical_count`, `ratio`, `verdict`, `verdict_message`, `rest_of_day`, `updated` |
| `sensor.af_drukte_normaal` | gebruikelijk aantal dit uur | |
| `sensor.af_drukte_advies` | `go-now` / `good-time` / `normal` / `wait` / `skip` (of `no-live-data` / `no-baseline`) | `message` |

Extra clubs krijgen eigen sensoren, bv. `sensor.af_drukte_nl_1001`.

Het advies vergelijkt het live aantal met het gebruikelijke aantal voor dit uur:
≤ 50 % `go-now`, ≤ 85 % `good-time`, ≤ 115 % `normal`, ≤ 150 % `wait`, daarboven `skip`.
Het uur wordt bepaald met de tijdzone van Home Assistant.

## Opties

Instellingen → Apparaten & diensten → Anytime Fitness Drukte → **Configureren**:

- **Extra clubs**: kies uit de clubs binnen 25 km van je thuisclub, of typ een clubnummer (bv. `NL-1001`).
- **Interval**: hoe vaak de drukte wordt opgehaald (standaard 300 s, minimaal 60 s).

## Sessie verlopen

De integratie ververst het AF-token zelf. Verloopt de sessie toch, dan krijg je in Home Assistant een melding
**Opnieuw configureren**. Je krijgt dan een nieuwe sms-code en daarna draait alles weer.

## Dashboard-card

De integratie brengt een eigen card mee, die automatisch wordt geladen. Je hoeft geen resource toe te voegen.
Kies in je dashboard **Kaart toevoegen** → **Anytime Fitness Drukte**, of gebruik YAML:

```yaml
type: custom:af-drukte-card
entity: sensor.af_drukte
```

De card toont het aantal mensen nu met het advies, de vergelijking met normaal, het rustigste moment
en de verwachting per uur. De balken per uur hebben een vloeiend kleurverloop: hoe meer mensen er
verwacht worden, hoe meer van de balk de rechterkleur heeft.

| Optie | Standaard | Betekenis |
|---|---|---|
| `entity` | | De drukte-sensor, bv. `sensor.af_drukte` of `sensor.af_drukte_nl_1001` |
| `title` | clubnaam | Eigen titel |
| `color_busy_left` | `#ffffff` | Kleur links in de balk (rustig) |
| `color_busy_right` | `#7b1fa2` | Kleur rechts in de balk (druk) |
| `color_busy_max` | `25` | Bij dit aantal mensen is de balk (bijna) helemaal de rechterkleur |
| `color_busy_transition` | `0.4` | Hoe geleidelijk de overgang is: `0` = harde grens, `1` = heel zacht |
| `hours` | `0` | Aantal uren tonen (`0` = alle resterende uren van vandaag) |
| `show_best` | `true` | Rustigste moment tonen |
| `show_compare` | `true` | Vergelijking met normaal tonen |

Kleuren mogen `#rrggbb`, een CSS-kleurnaam of `[r, g, b]` zijn. In de visuele editor kies je ze met een kleurkiezer.

Zie je de card na een update niet, of de oude versie? Ververs de pagina hard (Cmd/Ctrl+Shift+R); in de companion-app wis je de frontend-cache in de app-instellingen.

### Markdown-alternatief

[`af-drukte-card.yaml`](af-drukte-card.yaml) is dezelfde informatie als gewone Markdown-kaart, zonder eigen card.
Het kleurverloop gaat daar in stapjes per blokje. De opties staan bovenaan het bestand.

**Kaart blijft leeg?** Bestond `sensor.af_drukte` nog (bv. van de Docker-bridge) toen je de integratie installeerde,
dan heet de sensor `sensor.af_drukte_2`. Hernoem de entiteit-ID's bij Instellingen → Entiteiten
(ook `_normaal_2` en `_advies_2`), of vul de juiste naam in bij `entity`.

## Overstappen van de Docker-bridge

Gebruikte je eerder de Docker-bridge uit deze repo? Installeer dan de integratie, stop de container
en trek het long-lived access token in dat de bridge gebruikte (Profiel → Beveiliging).
De oude bridge staat nog in de git-geschiedenis (tag `docker-bridge`).

## Ontwikkelen

```
pip install pytest-homeassistant-custom-component
python -m pytest
```

## Nieuwe versie uitbrengen

1. Verhoog `version` in `custom_components/af_drukte/manifest.json` (bv. `1.0.1`).
2. Commit en push.
3. Maak een GitHub-release met tag `v1.0.1`. HACS ziet die release als update.
