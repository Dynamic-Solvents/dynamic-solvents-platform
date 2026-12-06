# Movement assignment and task-link confirmation — draft notes

Status: desktop and mobile references are drafts awaiting review. They are design artifacts, not authorization to implement or alter the live product.

## Mobbin patterns considered

- [Jobber Creating a job](https://mobbin.com/flows/1829c2e1-9379-4e0a-8d1c-82e57a30b7b1) and [Jobber Schedule](https://mobbin.com/flows/0eef70db-c7fc-4a96-9128-3133fac2c590) show team assignment within a larger work-setup flow. Dynamic Solvents keeps only the details needed for this movement and does not borrow billing or scheduling fields that are not supported here.
- [7shifts Assign Task List](https://mobbin.com/screens/f500ddbd-e096-4700-b3e5-e72786b89826) makes the location and assignment scope explicit before save. Dynamic Solvents applies the same explicit scoping to one job movement.
- [Asana Assign project roles](https://mobbin.com/screens/cd2d85f3-5b22-49a3-8daa-8d8796c7e0d9) separates each role and assignee so the user can see who owns what. Here, internal driver versus subcontractor recipient remains an explicit first choice.
- [incident.io task assignment](https://mobbin.com/screens/f10501c5-9f0a-4800-8229-4becaefeb170) confirms the selected task and chosen user in a focused assignment dialog. The Dynamic Solvents confirmation repeats job, movement, assignee, vehicle and access duration before offering the scoped link.
- [ClickUp assignee selection](https://mobbin.com/screens/6cca7e1b-17ae-421a-a8b6-29ec78dce247) keeps the assignment action near the selected work item. Do not copy its multi-task actions into a single movement assignment.

## Product rules represented

- Choose a specific accepted/planned movement and recipient type before saving. Internal driver selection and subcontractor name are distinct cases.
- Internal driver choice is blocked when recorded leave overlaps the selected access period; the state offers alternative drivers and does not allow saving the conflict.
- Assignment fields mirror the current product: driver or subcontractor name, vehicle reference, operations contact shown to driver, access duration, and driver instructions/required checks.
- Share only the route, vehicle, contact and instructions entered for that movement. Driver reports and proof require staff review.
- The one-time link is not automatically delivered. The success screen says it is ready to share, masks its example token, and asks staff to share only through their existing channel with the assigned person.
- Replacing an assignment revokes its earlier link and session; access ends after the selected validity interval.
- A saved assignment does not mean the movement was dispatched or completed.
- All IDs, names, vehicle references, instructions and links shown are synthetic.

## References

- [Assignment form — desktop v2](workspace-movement-assignment-desktop-draft-v2.png)
- [Assignment form — mobile v2](workspace-movement-assignment-mobile-draft-v2.png)
- [Assignment saved — desktop v2](workspace-movement-assignment-saved-desktop-draft-v2.png)
- [Assignment saved — mobile v2](workspace-movement-assignment-saved-mobile-draft-v2.png)
- [Subcontractor form — desktop](workspace-subcontractor-assignment-desktop-draft-v1.png) and [mobile v2](workspace-subcontractor-assignment-mobile-draft-v2.png)
- [Recorded leave conflict — desktop](workspace-driver-availability-conflict-desktop-draft-v1.png) and [mobile](workspace-driver-availability-conflict-mobile-draft-v1.png)
- [Subcontractor assignment saved — desktop](workspace-subcontractor-assignment-saved-desktop-draft-v1.png) and [mobile v2](workspace-subcontractor-assignment-saved-mobile-draft-v2.png)
