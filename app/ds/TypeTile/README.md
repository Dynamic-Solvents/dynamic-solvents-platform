# TypeTile and TagLabel

Small colour-coded icon tiles that show the **service** or **stop type** (D-021). They never show a status; status uses `StatusPill`.

```tsx
<TypeTile kind="service" type={job.service_type} label="Reefer" />
<TypeTile kind="stop" type={stop.stop_type} label="Pickup" size="sm" />
<TagLabel kind="stop" type="delivery">Stop 3 · delivery</TagLabel>
```

| Service | Icon | | Stop | Icon |
|---|---|---|---|---|
| containerised | Cube | | pickup | ArrowCircleUp |
| bulk | Package | | delivery | ArrowCircleDown |
| reefer | Snowflake | | terminal | Anchor |
| general_road | Truck | | depot | Warehouse |
| | | | customer | Storefront |
| | | | border | Flag |
| | | | other | MapPin |

- **`label` is required.** Colour is never the only signal. Use `labelHidden` only when the same words are already right next to the tile; the label then stays available to screen readers.
- **Unknown values** use the neutral tile and the `MapPin` icon.
- **Colours** come from `--ds-tile-<kind>-<type>-fg/bg`. Every pair is checked to reach 4.5:1 or better.
- **`TagLabel`** is the small coloured tag that sits above a journey node or a card (concept B). Without a `kind` it is neutral grey.
