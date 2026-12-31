# Dreamland 3D Multiplayer Date Park

## Run
Requires Node.js 18+.

```bash
npm install
npm start
```
Open http://localhost:3000 on two devices. Enter the same room code (default `SHIVUU2027`) with different player names.

## Deploy
Deploy this folder to a Node.js host supporting persistent WebSocket connections (Render, Railway, Fly.io or a VPS). Build: `npm install`; start: `npm start`. Use the HTTPS URL and share it with your date.

## Controls
PC: WASD/arrows to move, Space to jump, E to interact. Mobile: on-screen joystick, jump and interact.

## Included
3D walkable park, procedural anime-inspired avatars, online shared rooms, live chat, Ferris wheel, roller coaster, carousel, love-test interaction, basketball challenge, claw-machine prize interaction, moon garden and fireworks.

## Limitations
This is a working starter game, not a production-grade MMO. Player position, room presence, chat and ride announcements are synchronized. Ride animations are client-side; mini-games are lightweight playful interactions. The avatars are procedural stylized characters rather than custom high-detail anime models. Three.js is loaded from jsDelivr, so internet access is required. Add server-side validation, rate limiting and more advanced game synchronization before public launch.


## Updated camera and graphics
- Drag on the 3D world with touch or mouse to rotate the third-person camera.
- Use the mouse wheel to zoom on desktop.
- Movement is camera-relative, so joystick forward follows the camera direction.
- Rendering uses sharper pixel ratio, ACES tone mapping, and higher-resolution soft shadows.
- 
