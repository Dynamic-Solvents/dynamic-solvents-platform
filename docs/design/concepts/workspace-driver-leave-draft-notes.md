# Driver leave and availability — draft

Status: Draft for the user's review. This reference is not locked; product UI implementation remains deferred.

## References

- [Desktop form and active leave record](workspace-driver-leave-desktop-draft-v1.png).
- [Mobile form and active leave record](workspace-driver-leave-mobile-draft-v1.png).

## Interaction intent

- Record one driver's leave with explicit start and end in local time; show active periods as separate records and make cancellation an explicit, labelled action.
- Explain the operational effect before saving: leave blocks overlapping new assignments and affected work must be reassigned before the leave starts. Do not invent a list of affected jobs because the current tool's leave data does not provide one.
- Keep the leave form inside the Driver execution area and retain the approved role-aware sidebar, profile placement, typography, blue actions, and rectangular controls.
- On mobile, stack the same form fields and keep the active leave period attached to the driver and cancellation action.

## Mobbin comparison

- [Fresha — add time off](https://mobbin.com/flows/c0dcd73c-0e50-4c1c-8609-26a15861ba25): borrow the selected-person and clear start/end structure, then show the saved interval directly in the active leave list.
- [Deputy — update availability](https://mobbin.com/flows/4ae1498a-6c5d-402d-863c-36476754326c): borrow the separation between recording an availability change and reviewing the resulting saved state.

These are interaction cues only. Dynamic Solvents' recorded leave interval and assignment-blocking behavior take precedence.
