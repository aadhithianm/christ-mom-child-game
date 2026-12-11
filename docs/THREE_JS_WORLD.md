# Three.js World — Santa, Sleigh and Christmas Village

## Creative concept

Build an original, coherent Christmas world. Santa travels in a flying sleigh with reindeer, crosses the student's screen, delivers a short contextual message and continues his journey. The village and the recurring gift create continuity between the landing, waiting and reveal experiences.

The result should feel like a short, carefully directed Christmas film—not a game that users must play to complete a form.

## Scene inventory

### Village scene
- snow-covered ground and pine trees;
- small cottages with warm window lights;
- a central Christmas tree;
- distant hills and winter sky;
- lanterns and a pathway;
- restrained snow particle field;
- Santa's sleigh flight path.

### Santa delivery scene
- one consistent rigged Santa character;
- red/gold sleigh;
- reindeer team;
- gift bag;
- waving or greeting animation;
- envelope delivery animation;
- golden particle trail.

### Gift reveal scene
- emerald gift box;
- gold ribbon and bow;
- animated lid;
- warm internal light;
- restrained golden particles;
- HTML overlay for student's child's name and registration number.

## Page use

- Landing: full village, Santa flies into frame and delivers welcome message.
- Registration: compact Santa/envelope moment; keep form dominant.
- Confirmation: Santa gives a brief congratulatory gesture.
- Email sent: envelope delivery.
- Waiting: village clock and distant sleigh fly-by.
- Authentication: lightweight doorway/lantern visual; no heavy scene required.
- Reveal: dedicated gift animation.
- Student dashboard: static or low-cost Santa/gift visual.
- Admin: avoid a 3D canvas; use small static decorative details only.

## Technical direction

Use Three.js through React Three Fiber:
- `<Canvas>` for the scene;
- GLB/GLTF models for character, sleigh, reindeer and environment props;
- Drei helpers selectively for loading, environment, camera and controls;
- `useFrame` for direct object animation;
- GSAP timelines for choreographed sleigh/envelope/gift sequences;
- React state for application state and message content.

Do not update React state every animation frame. Mutate Three.js object refs for frame-level motion.

## Animation choreography

### Santa entrance
1. Sleigh begins outside the visible camera frame.
2. Sleigh travels across a curved flight path.
3. Reindeer and sleigh remain spatially coherent.
4. Santa waves once.
5. An envelope detaches and travels to a designated HTML message card.
6. Santa exits.
7. Main page remains fully interactive throughout.

### Waiting fly-by
- Santa is distant and small.
- One short pass near the village clock.
- Countdown remains server-configured.
- No repeated attention-grabbing animation.

### Gift reveal
1. Show closed gift.
2. Camera eases closer.
3. Golden particles gather.
4. Ribbon loosens.
5. Lid opens.
6. Warm light appears.
7. React displays authorised child details as HTML.

Only run the reveal animation after backend confirms reveal activation and returns the current user's permitted result. Never embed assignment data in the model or public asset.

## Performance rules

- Lazy-load scenes and models.
- Optimise GLB/GLTF geometry and textures.
- Use compressed textures where appropriate.
- Use instancing for repeated snowflakes/trees.
- Limit lights, transparent particles and post-processing.
- Pause rendering when page is hidden/off-screen.
- Use a static image or simplified 2D fallback on unsupported/low-end devices.
- Reduce scene complexity on mobile.
- Honour `prefers-reduced-motion`.
- Core forms and content must work if WebGL fails or takes time to load.

## Asset direction

Use original commissioned/generated assets or properly licensed assets. Keep one consistent art direction and scale. Do not mix cartoon Santa with photorealistic village or unrelated asset styles. Keep an asset register documenting source, licence and optimisation status.

## Acceptance

- Santa model is consistent across appearances.
- Sleigh path is smooth and does not cover controls.
- Message card is readable and keyboard accessible.
- Animation can be skipped or reduced.
- No autoplay audio.
- 3D failure does not break page.
- Desktop and mobile performance tested.
