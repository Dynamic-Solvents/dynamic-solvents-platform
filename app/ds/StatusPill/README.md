# StatusPill

A small rounded label that shows a record's status as both text and colour (D-021).

```tsx
<StatusPill domain="job" status={job.status} label={STATUS_LABELS[job.status]} />
```

- **Colour:** comes from `workspace.statusMap` in `tokens.json`, through the generated `app/ds/status-map.ts`. To change which colour a status uses, edit the JSON and run `npm run tokens:build`.
- **Label:** always comes from the app (`STATUS_LABELS` and similar). If no label is passed, the raw status is shown with underscores turned into spaces.
- **Unknown statuses:** shown with the neutral colour and their raw text. The pill never invents a label.
- **Dot:** decorative only, so screen readers read just the text.

| Tone | Job statuses |
|---|---|
| neutral | Draft |
| accepted | Accepted |
| warn | Planned |
| info | Ready |
| progress | Dispatched, Partially completed |
| ok | Completed, Closed |
| err | Cancelled |

## Don't

- Use a pill to show a service or stop type. Use `TypeTile` for those.
- Use pill colours anywhere else to mean a status.
