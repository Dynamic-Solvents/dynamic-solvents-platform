# Your Google Flow video instructions

## What is ready

The website images are already installed in the local site. You do not need to upload those images to the website yourself. The genuine company logo is preserved. Generated scenes are illustrative, not photographs of actual company staff, fleet or premises.

Your four upload frames are in `site/output/media/video-kit/`. Use the JPEG files below, not screenshots, website WebP files or the older truck video. The updated hero end frame includes changed worker poses following your feedback.

| Clip | Start upload | End upload | Save finished video as |
| --- | --- | --- | --- |
| 1. Port hero | `hero-port-start-16x9.jpeg` | `hero-port-end-16x9.jpeg` | `hero-port-8s.mp4` |
| 2. Regional road | `road-freight-start-16x9.jpeg` | `road-freight-end-16x9.jpeg` | `road-freight-8s.mp4` |

All four inputs are 1664 × 936, exact 16:9. Masters are retained separately at their generated resolution; these are not claimed to be native 4K. Image generation used the built-in tool, which does not expose its exact model version.

## Settings and upload steps — do clip 1 first

1. Open [Google Flow](https://flow.google.com/) on your computer and open your existing project or create a project named `Dynamic Solvents — Website Films`.
2. Use the standard prompt box, with Agent mode off if shown. Click the model name, then select **Video → Frames**.
3. Drag `hero-port-start-16x9.jpeg` into **+ Add start frame**.
4. Drag `hero-port-end-16x9.jpeg` into **+ Add end frame**. Check that the full truck is the START and the almost-departed trailer is the END.
5. Select **Veo 3.1 Quality**, **16:9**, **8 seconds**, **1 output**. Confirm the model and displayed credit cost before generating. Do not use Ingredients for this paired-frame workflow.
6. If an audio-off control appears, turn it off. If not, leave the audio setting alone; the prompt below requests no audible speech and I will remove any audio from the eventual website file.
7. Paste the complete clip 1 prompt below and select **Generate** once.
8. Watch the entire result, then scrub through the beginning, middle and end using the checklist below.
9. Open the finished clip's download control. Download the original MP4; also download **1080p** if offered. If it is labelled **upscaled**, retain that label in your notes—it is not native 1080p. There is no need to upgrade for 4K. If your menu differs, send me a screenshot rather than buying an upgrade.
10. Rename the preferred downloaded copy `hero-port-8s.mp4` and attach it here for review.

Repeat steps 2–10 for clip 2 with the road filenames and its prompt. Keep clips separate; do not join, loop, reverse or add titles in Flow.

The paired-frame steps and supported eight-second Veo 3.1 Quality mode were checked against [Google's video creation instructions](https://support.google.com/flow/answer/16353334?hl=en) and [model feature list](https://support.google.com/flow/answer/16352836?hl=en). Controls and availability can vary by region and account.

## Clip 1 — copy this entire prompt

```text
Create one continuous eight-second photorealistic documentary shot that starts at the supplied first image and finishes at the supplied last image. This is a living working terminal, not a still photograph with only a moving truck.

CAMERA AND TRUCK
The camera is locked to a stationary tripod. No pan, zoom, dolly, orbit, shake, reframing or cuts. The same unbranded white container truck drives smoothly forward along its existing clear lane toward and past the right side of the camera. At the beginning the whole truck is visible in the middle distance. At the end the cab and tractor have cleared the right edge, leaving the rear portion of the trailer visible, matching the supplied end image. Movement is purposeful and controlled, faster than a crawl, not racing or slow motion. Use smooth near-constant forward motion to cover the distance between the supplied frames within eight seconds. Preserve the truck, wheel count, coupling, container dimensions and straight ribs. Tyres roll with the road and never slide or float.

PEOPLE — IMPORTANT
Keep exactly the same six workers, their identities, PPE colours and three groupings. Their activity continues naturally throughout the shot with small unsynchronised movements. Do not freeze them. All stay behind the pedestrian safety barriers and outside the truck lane.

The nearest orange-and-lime pair takes a few slow, relaxed steps along the protected walkway, slightly away from the camera. They converse with each other: brief natural head turns, small jaw/lip movement where visible, a listening nod and restrained hand gestures at waist or chest height. One speaks briefly while the other listens, then the listener responds with a glance and small gesture. Natural weight shifts and alternating footfalls, no sliding feet. Finish in the changed orientations shown in the end frame. Do not have them stare at the camera or move in synchronised steps.

The middle pair quietly reviews their shared clipboard. One tilts it slightly toward the other, the other leans a little to look, gives a small nod and adjusts the hand supporting it. A brief work-related exchange is visible through body language. They remain in their protected checkpoint area; no large clipboard handoff or exaggerated gestures.

The farthest pair makes only subtle movement: a short pointing gesture toward the terminal, the arm returns to rest, and the companion turns slightly toward the speaker as if replying. They remain tiny distant background figures. Do not enlarge or bring them closer.

TIMING AND RESTRAINT
Stagger the gestures across the eight seconds. Nobody performs the same motion at the same time. Allow short natural pauses between actions, but not total frozen bodies. Human activity is secondary to the truck and must not compete with the website headline. Small conversational mouth movement is welcome where it is visible; no exaggerated lip-sync, scripted dialogue or large open mouths.

CONTINUITY
Keep the quiet bright upper-left headline area, pale dawn light, exposure, road markings, barriers, cranes, ship and weather consistent. No moving cranes, new vehicles, added people, disappearing people, duplicated bodies, warped faces, extra limbs, smoke, birds, logos, text, subtitles or watermarks. Preserve perspective and solid road contact. No focus breathing or exposure flicker.

AUDIO
No audible dialogue, narration, music or designed sound effects. The people may visibly converse naturally even though the intended website presentation is silent.
```

### Check clip 1 before generating another version

- The complete truck is visible at the start; the cab is gone at the end.
- All six workers remain throughout. The nearest pair visibly changes pose and takes natural steps; the other groups show restrained interaction.
- People do not move in unison, glide, freeze for the entire clip, enter the road or look at the viewer.
- Wheels do not merge, stop rotating while moving, or change count. The trailer does not stretch.
- Cranes, road lines and lighting stay stable; the left headline area remains calm.
- Conversation reads through posture and glances. Detailed lip motion is not required on tiny distant figures.

If only the people are frozen, keep the SAME two frames, retain the main prompt, and append this correction for a fresh generation:

```text
Correction priority: the previous result froze the people. Add continuous but restrained living-body motion to all six workers, using unsynchronised head turns, weight shifts, small conversational gestures and natural footfalls for the nearest pair. Preserve their identities and final-frame poses. They visibly interact with each other, not the camera. Keep the truck trajectory and locked camera unchanged. Do not exaggerate the gestures to compensate.
```

If geometry, safety or identities fail, send me the result before spending credits on repeated retries.

## Clip 2 — copy this entire prompt

```text
Create a single continuous eight-second photorealistic regional-road freight shot, transitioning from the supplied starting image to the supplied ending image.

The elevated aerial camera is completely locked: no tracking, pan, tilt, zoom, orbit, shake or reframing. The same single white articulated truck drives forward away from the camera toward the upper right, becoming naturally smaller with distance until it reaches the supplied end-frame position. It moves steadily, with no braking, lane change, speed ramp or slow motion.

Keep the truck fully within its left-hand travel lane: yellow shoulder boundary on its left, dashed white centre divider on its right. No tyres touch or cross a lane boundary. Wheels roll naturally, trailer follows the tractor with correct geometry, no sliding or bending. Preserve the exact cab, trailer, wheel arrangement and shadow direction.

All mountains, field boundaries, shrubs, road markings and road edges remain fixed and identical. Preserve soft dawn lighting, exposure, muted earth colours and natural atmospheric depth. No new traffic, people, animals, buildings, signs, dust cloud, smoke, logos, text or weather changes. No transitions, cuts or camera movement. No dialogue, narration, music or designed sound effects.
```

Check that the truck progresses continuously, stays within its lane, retains its geometry and does not teleport. At this distance lane clearance matters more than visible wheel detail. Reject a result with a centre-line crossing; do not assume the frame constraints guarantee correct intermediate motion.

For a camera-drift retry, append:

```text
Correction: lock every background pixel to the stationary camera. Only the truck and its physically attached shadow move. No artificial crop, zoom, stabilisation drift, tracking or landscape morphing.
```

## What happens after you send the videos

Attach both MP4s in this conversation; keep the original downloads as backups. I will inspect them, remove audio from web copies, compress for delivery and integrate them into the existing image placements. The hero will play once per page load and hold the last frame. The supporting road clip will play once when visible. Neither will hard-loop. Mobile, reduced-motion and failed-video-loading cases will retain still images.

No videos are wired into the website yet, so it cannot request missing MP4s. The images are installed locally, not publicly deployed. Publication remains a separate step after review.
