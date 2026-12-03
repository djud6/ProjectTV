# progress

Owner: Workstream A. See docs/workstream-a.md before changing anything here.

`ProgressEditor` is mounted on signed-in show pages. It displays saved progress and uses
`setProgress` only on a user save/confirmation. Forward changes and potentially unlocking edition
switches require confirmation. `helpers.ts` owns timestamp parsing and confirmation decisions.
