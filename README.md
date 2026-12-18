# Bike Brawl

Run `npm ci`, then `npm start` with Node 22. Open http://localhost:3000. Run `npm test` to check the simulation and WebSocket rooms.

## Hosting

[Play on GitHub Pages](https://gautam27-code.github.io/bike-brawl/). The gh-pages branch contains only the contents of dist. To update the static release from main, use `git subtree push --prefix dist origin gh-pages`.


Serve the Node app on one instance behind HTTPS with WebSocket upgrades enabled. The included render.yaml configures a Render web service. PORT defaults to 3000. Rooms live in process memory and disappear on restart. Each browser overwrites the bike-brawl-match localStorage entry with current stats.

The dist directory also runs independently on static HTTPS hosting. Without a /mode endpoint returning socket, multiplayer uses PeerJS Cloud for signaling and WebRTC for direct connections. The first rider hosts, so keep that tab open and active. Strict networks can block direct connections. Peer hosts control simulation and can see connection information. Use the Node deployment for reliable shared rooms. Practice runs locally under How to play.

## Play

Create a code-only match or use Play online for an open room. Up to eight riders can join. AI riders fill quiet matches. Each knockout scores a point, with bonuses for revenge, aerial hits and bounty targets. Ties favor fewer deaths. Ride through a question box with an empty slot. Each box refreshes after three seconds.

Use WASD or arrows, Space to attack, Q or E to kick, C for camera and M for mute. Use landscape on touch screens. Hindi calls play automatically on knockouts when sound is enabled. Open How to play to hear a preview. WebGL 2 is required.

Hold Shift (Trick on touch) at speed to lift a wheel, brake for a stoppie or turn into a drift. Stunts, near misses and combat charge the bike signature. Use R or tap the charged meter. Garage shows each ability and allows drag rotation. Three-second respawns apply outside Royale.

Create room lets you choose an arena, rules, weather, skill and timer, or practice locally. Vote opens a ready-up lobby with a copyable invite. Most votes wins, with preference for the selected map on ties. An interrupted client can rejoin a running room within 20 seconds if space remains. Browser-hosted games end when their host leaves. Reload older tabs before joining this network version.

Arena uses individual scores. Bounty marks the leader in gold. Zone awards points inside the moving ring. Stunt adds three points per signature. Teams and Flags use combined team scores. Bring the opposing flag to your base for five points. Race awards three points per checkpoint and 100 for finishing ten. Royale disables respawns, shrinks the safe area and gives the survivor 100 points. Late arrivals spectate after eight seconds.

The settings gear controls resolution, shadows, post processing and camera shake. Optional local career tracking saves totals and the last ten results on this device. It starts disabled. Scoring starts fresh for every match.

Third-party notices are in dist/licenses.txt.

## 3D release

Drag the home showroom to orbit the selected motorcycle. Each slot uses a separate textured motorcycle mesh. Bike names indicate inspiration. The meshes are generic designs and the helmeted racer uses a shared rig with paint and gear variations. The detailed meshes load on demand. The lightweight procedural bike is a fallback during downloads or if a model fails to load.

Normal speed varies from 17 to 23 m/s by bike, with nitro at 27 m/s. The central east-west flyover climbs from either side over the lower road. Cross the river using the three north-south bridges. Each map uses the same road functions for the game, terrain generation and radar.

The published GLBs are committed to dist. No asset build is required to play. To repack assets, obtain the model originals listed in dist/licenses.txt in order as outputs/m0.glb through outputs/m21.glb and run node pack-assets.mjs. The packer preserves rider and motorcycle detail, simplifies repeated scenery, and converts texture payloads to WebP.


## Cinematic camera and sound

Press V for a low tracking shot and V again for chase. C and the touch camera control cycle through all four views. Web Audio crossfades two loops per bike, extracted from ten different motorcycle field recordings. The sound follows acceleration and simulated gear changes. The Hayabusa, Continental GT 650, Bullet and Panigale use recordings from those models or families. Other slots use similar bikes. See [audio credits](dist/recordings.txt) for all sources and the Hindi voice model. Steering reduces engine load. Falling into the river returns a rider to the nearest road after two seconds with one second of protection and no score or health penalty.
