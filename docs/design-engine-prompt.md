# SceneTalk — UI/UX design prompt

Design a complete, cohesive UI/UX system and connected interactive prototype for **SceneTalk**, a spoiler-safe social companion for TV and film. Act as a senior product designer responsible for information architecture, interaction design, visual design, accessibility, and realistic product states.

Design the actual product experience, with its safety rules and everyday interactions. A polished landing page alone does not satisfy this brief. Follow the requirements below; distinguish proposed design choices from unresolved product decisions.

## 1. Product and audience

SceneTalk helps people discuss exactly what they have watched, find fan polls, and join scheduled creator-hosted watch parties without encountering later spoilers. People watch through their own legal streaming service. **SceneTalk does not host video, embed a player, synchronize playback, or provide streaming controls.**

The initial release is a small, invite-only, mobile-first web beta for a few reality-TV fandoms. Design for someone holding their phone while watching television, returning after an episode, or checking the next community event. Support desktop and tablet equally thoughtfully. The catalog must also accommodate scripted series, films, specials, multiple seasons, and alternate cuts.

Primary audiences:

- First-time viewers who want conversation without learning what happens next.
- Live reality-TV fans who want an accessible, energetic episode community.
- Approved creators who schedule and host public events.
- Viewers seeking a public first-watch room around their next episode.
- Moderators who need to act quickly on spoilers, harassment, and spam.

The core promise: **“Talk about what you’ve watched. Keep what’s next a surprise.”**

Success means a new viewer can choose a show, explicitly confirm their progress, and enter a permitted discussion or event. Returning viewers should immediately understand their saved progress and the next useful action. Trust, attendance, repeat participation, and effective moderation matter more than endless feed consumption.

## 2. Reference patterns to interpret

Use these references for specific patterns, while creating an original identity:

- **Letterboxd:** recognizable poster-led discovery, personal taste expressed through favourites, and community content connected to a title. Adapt this clarity to television and episode progress; do not import its ratings, diary, lists, subscriptions, or unrelated features into the beta.
- **Serializd:** the relationship between tracking television and discussing individual episodes. Keep show, season, episode, and viewer context legible as people move between discovery and conversation.
- **Luma:** clear event information, host identity, visible dates and time zones, a focused registration action, and understandable registration status. Adapt to RSVP and room entry; do not import payments, ticketing, waitlists, or guest registration without a SceneTalk account.
- **Discord:** recognizable chat, host/member distinctions, scheduled-event interest, and moderation affordances. Keep SceneTalk navigation much simpler than a server/channel hierarchy. Discord-style click-to-reveal spoilers must not become SceneTalk’s access model.
- **WCAG 2.2:** accessible forms, keyboard navigation, readable contrast, visible focus, and usable touch targets.

These references are pattern inputs, not instructions to copy branding or proof that a particular interface has been usability-tested for SceneTalk.

## 3. Visual direction

Create a contemporary fan-community identity with the atmosphere of an intimate evening watch gathering: warm, confident, sociable, and editorial. It should feel welcoming to reality-TV fans and remain credible for film and scripted television.

Proposed starting direction, not an existing brand mandate:

- An ink or deep plum dark theme, warm off-white text, distinct raised surfaces, and one controlled coral accent for primary actions.
- A carefully designed light theme with warm neutral surfaces and equally clear hierarchy.
- A separate, consistent positive/protection colour and distinct warning/destructive colours. Do not reuse a success colour to mean “live.” Always pair status colour with text or an icon.
- Expressive but restrained headings paired with highly readable sans-serif body text. Use tabular numerals for timestamps and schedules. Body text should generally be around 16px.
- Generous reading space; compact, useful episode rows; moderate corner rounding; subtle borders; minimal shadows. Conversation should remain comfortable at realistic density.
- Spoiler-safe show artwork as a recognition aid, with a graceful text-led fallback. Do not rely on episode stills, contestant elimination imagery, or large decorative hero art to make the design work.
- A small, consistent SceneLock symbol paired with concise protection text. Explain it once during onboarding and contextually when needed, rather than filling every card with security badges.

Avoid decorative dashboards, arbitrary KPI cards, excessive gradients, glass effects, neon glow, giant empty headers, autoplay carousels, and layouts that bury conversations below marketing content. Use original typography, composition, and icon treatments rather than imitating a reference brand.

Define actual colour, typography, spacing, radius, elevation, icon, and motion tokens. Validate contrast in both themes rather than assuming the suggested palette passes.

## 4. SceneLock: mandatory interaction rules

SceneLock is an enforced access boundary, not a cosmetic spoiler label.

1. Show current saved progress near decisions involving content: for example, “Your progress: S1E3 · 23:10 · Broadcast.” Use “You’ve finished S1E3” only when the viewer has explicitly marked completion.
2. Default every unstarted show to “Not started.” Missing progress and signed-out access allow only spoiler-free show-level content.
3. Reading a page, selecting an episode, joining a room, RSVPing, voting, following, or receiving a message never advances saved progress.
4. Advancing progress requires an explicit confirmation showing the destination and explaining what becomes visible. Provide “Confirm progress” and “Not now.” Moving backward is supported; newly locked content must disappear from open personalized views after a successful save.
5. Selecting “currently on S1E3” does not unlock whole-episode S1E3 spoilers. Completing S1E3 does. A timestamp can permit content only up to that position within the same edition/cut.
6. Provide understandable edition selection such as “Broadcast” or “Streamer cut,” with a short explanation that timestamps can differ. Without a matching edition, use the stricter whole-episode rule. Do not imply synchronized viewing.
7. Later episode titles, summaries, images, comments, poll options/results, event titles, notifications, search suggestions, and share previews must not leak plot information. Use neutral episode codes and catalog labels, including specials. Treat artwork, alternative text, tooltips, and author-controlled profile text as possible spoiler sources too.
8. Protected content is omitted by the server. Never depict real future content blurred, darkened, hidden behind a reveal button, preloaded in a tooltip, or embedded in a locked preview.
9. A generic state such as “Discussion isn’t available at your saved progress” may be shown where appropriate. Do not reveal locked-content counts, host-written titles, contestant names, or other revealing metadata to explain the lock. Generic unavailable states should not confirm a private resource exists.
10. Authors can declare that a post contains spoilers through a later episode. Replies inherit at least the parent’s boundary. Content may be held for screening, and edited posts return to review. Show clear author-visible pending/review states without promising immediate publication.
11. A private invite link never bypasses SceneLock or blocking. Rewatch rooms are excluded from protected discovery, and eligible viewers see a clear rewatch warning before joining. A warning or consent button never substitutes for access checks.
12. Poll results must reflect the viewer’s permitted cohort/boundary. Do not show global vote totals, options, percentages, or insights derived from viewers further ahead. If safe results are unavailable, say so instead of inventing numbers.
13. Reporting a spoiler immediately hides that item for the reporter while review proceeds. Blocking prevents interaction and visibility in both directions. Provide clear success and failure states without claiming that a report guarantees removal for everyone.

Two existing product requirements need explicit design annotations rather than invented behaviour:

- **Room position:** a host can move the room’s position, and a viewer may opt in while inside the room, but saved show progress must not silently change. The current SceneLock rule uses saved progress. Until temporary room eligibility is explicitly specified, show no messages beyond the viewer’s permitted boundary. If the room moves ahead, show a neutral paused/limited-access explanation and offer an explicit progress update only if the viewer really has watched that far. “Keep up with room” must never silently reveal later content.
- **Next-episode discovery:** Watch With Me intends to find first-watch rooms for the next episode, while event titles/descriptions remain boundary-gated. Show only server-approved event information; if no safe room preview is available, offer a neutral unavailable/empty state. Annotate the need for a spoiler-free discovery representation. Never solve this by exposing a locked event title or asking viewers to falsely mark an unseen episode watched.

## 5. Navigation and responsive structure

Use a clear, consistent information architecture. Proposed mobile navigation: **Home, Shows, Events, Profile**, with Search and Notifications accessible from the header. On desktop, use the same vocabulary in a compact header or sidebar. Explain any alternative navigation decision.

Home is a useful return point: favourite shows with saved progress, a clear “Continue discussion” action, and eligible upcoming events. A lightweight Following view shows permitted upcoming public events from followed hosts. Avoid a broad algorithmic trending feed.

Use mobile single-column layouts and intentional desktop composition. A show page can pair its main discussion content with a compact progress/events sidebar. A live room can pair chat with room details on desktop; on mobile, chat stays primary while participants, polls, and rules open in accessible sheets or tabs.

Design at representative widths of 390px, 768px, and 1440px, and verify reflow down to 320px. Keep bottom navigation, chat composers, and confirmation actions usable with the phone keyboard open. Do not make essential actions hover-only.

## 6. Screens and connected flows

### A. Invitation, authentication, and onboarding

- A concise beta entry screen communicates the promise, invite requirement, and unofficial community status.
- Sign in/sign up via email and one social provider. The social provider and minimum age are undecided: annotate configurable placeholders, without inventing an age threshold or claiming a provider is selected.
- Include email-check, invalid/expired invitation, session-expired, validation, and recovery states as appropriate to the chosen email flow.
- Use a short onboarding sequence: choose username, choose favourite shows, set progress, review and confirm. Allow skipping favourites and retain “Not started.”
- Searchable show selection should work with a small initial catalog and expand gracefully.
- Default to simple episode-level progress: Not started, Currently on an episode, or Finished an episode. Offer a timestamp progressively, using readable minutes/seconds rather than forcing raw seconds. Ask about edition when relevant.
- Username rules: 3–30 letters, numbers, or underscores; replace generated placeholder names. Show taken-name feedback without erasing the form.
- Confirmation summarizes selected shows and progress. Preserve form state during errors. Account for partial-save failures with honest retry messaging.
- Successful activation leads to a relevant show/discussion when available, or a useful empty home state.

### B. Home, catalog, and show detail

- Home prioritizes the viewer’s selected shows and useful permitted conversations/events. Design empty and quiet-community states, not just a busy established platform.
- Catalog uses recognizable show cards, title search, clear favourites controls, and restrained filtering. No fake recommendation engine or streaming-play button.
- Show detail includes show identity, current progress, a clear progress action, seasons, chronologically ordered episode codes, discussions, polls, and eligible events.
- Clearly distinguish completed, in-progress, and not-started episodes. Specials have readable labels; a film can have one primary discussion/progress unit.
- Future episode rows show safe catalog codes without revealing episode titles. Opening one must not mark it watched.
- Show progress-confirmation, successful save, backward movement, and failure/retry states.

### C. Episode and scene discussions

- The context header identifies the show, episode code, viewer’s permitted range, and edition when relevant.
- Readable threads support replies, newest/time-in-episode sorting, and optional scene timestamps. Do not invent ranking, reactions, or voting systems beyond the planned polls.
- A composer states the post’s spoiler boundary in understandable language and permits raising it. Keep “where this is posted” distinct from “what this post may spoil.”
- Show author-visible pending screening, publication, edit-returned-to-review, removed, and one-time appeal states. Other viewers never see the held content.
- Provide report and block controls in a consistent accessible menu. Reporting offers Spoiler, Harassment or abuse, Spam, and Something else, with an optional note.
- A spoiler report hides the item immediately for that viewer; a failed submission offers a clear retry path.
- Polls have clear selection, submit, voted, closed, and protected-result states. Voting does not change progress.

### D. Events, RSVP, and Watch With Me

- Default mobile discovery to a chronological agenda; a calendar is a secondary representation where useful.
- Cards show only permitted show/episode context, host, date/time with explicit viewer time zone, first-watch/rewatch status where eligible, and RSVP/join state.
- Event detail has one dominant context-sensitive action: RSVP, Cancel RSVP, or Join room. Show scheduled, live, ended, cancelled, full, unavailable, and rescheduled states.
- Make “RSVP’d” distinct from “attended.” Event reminders are opt-in; prioritize in-app reminders. Email reminders remain conditional on provider selection.
- Private-link flows handle invalid links, signed-out access, blocked access, and insufficient progress without leaking private metadata.
- Watch With Me is simple next-episode room browsing, soonest first, subject to the safe discovery constraint above. It is not AI matching or one-to-one stranger contact.
- Do not add a waitlist, ticketing, or payment flow.

### E. Live room

- Create a purposeful text-chat companion experience with no video pane or fake playback controls.
- Include show/episode context, host identity, room position, saved viewer progress, connection state, participants, pinned room rules, chat, and available polls.
- Distinguish “Room position” from “Your saved progress” visually and in wording. A host position change is a chat boundary cue, not a synchronized playback command.
- New messages do not yank readers away from earlier messages. Use a “New messages” control and predictable scrolling.
- Include joining, loading history, connected, reconnecting, offline, failed send/retry, rate-limited, chat paused, muted, removed/banned, and room-ended states. Do not replay messages outside the viewer’s boundary after reconnect.
- Moderation actions are accessible and contextual: pause chat, mute, remove, ban, close room. Confirm consequential actions and explain duration/reason where applicable.
- Ending a room offers “Have you finished S1E3?” with explicit confirmation and “Not now.” Neither attendance nor the room ending changes saved progress.

### F. Profiles, creator pages, and hosting

- User profiles include identity, display name, avatar, bio, follow state, and permitted activity. Favourite-show selections are private preferences in the current implementation; do not automatically publish them.
- Private profiles hide activity from non-followers. Do not expose activity through counts, previews, or notifications. Follow approval mechanics remain a product decision if needed; do not invent a complex request system.
- Creator pages include restrained branding, bio, and eligible upcoming public events. Clearly distinguish an approved host role from official affiliation with a show.
- Approved creators/moderators/admins may schedule public events. Ordinary viewers may create private events. Make permissions understandable without presenting unavailable public-hosting controls as a broken form.
- Event creation covers show, episode, spoiler boundary, first-watch/rewatch mode, title, description, date/time/time zone, public/private visibility, and capacity. Include preview, validation, screening, edit, reschedule, cancellation, and share-link states.
- Settings cover display name, avatar upload, bio, privacy, notifications, blocked accounts, JSON data export, and account deletion with deliberate confirmation. No subscriptions or billing.

### G. Search and notifications

- Search covers shows, permitted episodes, and permitted discussions. Autocomplete and no-results states must not suggest future titles or locked comments.
- Notifications use safe wording and are not created for ineligible content. Handle stale links neutrally when a viewer changes progress or content is removed.
- Share/OG preview concepts use safe show/episode context, without unsafe comment text or revealing event titles.

### H. Moderator workspace and supporting pages

- Provide a focused desktop moderation queue, with a usable narrow-screen fallback, sorted/filtered by age and severity.
- Detail view includes reported content, author, declared spoiler boundary, report reason, prior actions, and audit history. Explicit moderator inspection may access reported material; the normal viewer experience never does.
- Support hide/remove/restore, boundary reclassification, warn/suspend, resolution notes, and a single appeal. Require reasons and confirmations proportional to consequences, and show an audit result.
- Include straightforward catalog management screens for shows, editions, seasons, episode ordering, and source attribution; prioritize clarity over dashboard decoration.
- Include Terms, Privacy, Community Guidelines, report contact, and the footer label “Unofficial fan community.” Legal copy and contact details are placeholders for founder-supplied text.

## 7. System, accessibility, and resilience

Create reusable Button, Input, Textarea, Select, Dialog, Sheet, Card, Tabs, Avatar, Badge, Toast, EmptyState, Skeleton, progress summary, episode row, event card, thread item, chat message, and poll components. Specify default, hover, focus, pressed, selected, disabled, pending, and error states where applicable.

Target WCAG 2.2 AA: appropriate text and non-text contrast, visible unobscured focus, keyboard-complete flows, labelled controls, text alternatives, accessible errors, logical headings, and dialogs with focus restoration. Prefer approximately 44px touch targets as a usability goal, while meeting applicable target-size requirements. Respect reduced motion. Announce important connection/status changes without making screen readers announce every incoming chat message. Never encode progress or safety through colour alone.

Maintain readable line lengths, accessible text scaling, and stable loading layouts. Preserve drafts and form data on recoverable failures. Distinguish empty, loading, filtered, offline, unavailable, and permission-denied states. Do not reveal hidden content through skeletons, hidden accessibility labels, or error messages.

## 8. Prototype data and deliverables

Use **Villa Confidential**, a fictional reality show, as the primary prototype fixture. It has Broadcast and Streamer cut editions, two seasons, five numbered first-season episodes, a reunion special, and four second-season episodes. Use neutral codes such as S1E3 and S1 Reunion. Keep internal chronological ordering out of the visible interface.

Demonstrate four roles/states: a new viewer with no progress; Mia at S1E3, 23:10, Broadcast, not completed; a viewer who has finished the available catalog; and a moderator. Add a clearly fictional approved creator for hosting flows. Label all attendance, chat, and poll examples as prototype data; keep the beta population plausible. Avoid real-show spoilers and unlicensed real-show imagery.

Deliver:

1. A concise design rationale, navigation map, and visual/token system.
2. High-fidelity responsive screens sharing one component system.
3. Connected prototypes for onboarding → confirmed progress → permitted discussion; show → RSVP → room → optional confirmed progress update; and spoiler report → hidden item → moderation review.
4. State variants covering safety, permissions, errors, empty communities, and reconnect behaviour.
5. Component specifications, responsive rules, content examples, and interaction annotations sufficient for implementation.
6. A short list of unresolved decisions, including room eligibility, next-episode discovery, social login provider, age gate, and conditional email reminders. Do not silently resolve these in visuals.

If output capacity is limited, complete these first: onboarding/progress confirmation, returning-viewer home, show detail, episode discussion, event detail, and live room, plus report/progress dialogs. Continue with creator, settings, search, and moderator screens using the same system. Prioritize connected flows and meaningful states over many disconnected mockups.

If producing code, use semantic responsive components compatible with Next.js App Router, TypeScript, and Tailwind. Keep demonstration data separate from authorization. Mocked filtering does not implement SceneLock; annotate the required server-enforced contracts. Do not build or invent a backend outside this design brief.

Do not add DMs, friends networks, subscriptions, ads, payments, native apps, external social scraping, fantasy/prediction leagues, AI matching, video playback, synchronized streaming, or implied official show affiliations. Do not add future roadmap features merely to fill space.

Before finalizing, walk through these questions: Can someone tell what they can safely discuss? Can they join without falsely claiming progress? Does a room moving ahead preserve protection? Can they report or block quickly? Does every screen work on a phone with the keyboard open? Does the product still feel useful when the community is small?

Reference links: [Letterboxd](https://letterboxd.com/about/what-is-letterboxd/), [Serializd](https://www.serializd.com/), [Luma event creation](https://help.luma.com/p/creating-an-event), [Luma registration](https://help.luma.com/p/event-registration-process), [Discord scheduled events](https://support.discord.com/hc/en-us/articles/4409494125719-Scheduled-Events), [Discord spoiler tags](https://support.discord.com/hc/en-us/articles/360022320632-Spoiler-Tags), [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
