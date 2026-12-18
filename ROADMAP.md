# Bike Brawl upgrade plan

The same world.js simulation drives practice, PeerJS host and Node WebSocket rooms. It ticks at 60 Hz and publishes snapshots. Keep all scoring, weather, pickup and movement decisions in the host. The Pages host is a player's browser and cannot provide trusted ranking or resilient host migration. Keep the database-free match model. The current route geometry supplies elevation, lanes, river, ramps, collision proxies and radar. Extend it before introducing another physics library.

The renderer already uses Three.js, separate GLBs, cached and instanced scenery, wheel rigs, projected shadows, animated water and foliage, HDR, ambient occlusion, bloom and a depth-aware lens. Main costs are fill rate, shadow resolution, repeated HUD work and asset downloads. Reuse these assets. Target less than 100 KB new source and no additional model or texture downloads for the initial upgrades. Budget one rain draw, pooled track marks and small effect batches. Extra player state can add several tens of KB/s per peer at 20 Hz. Profile before increasing room capacity.

1. Add coordinated weather, low light, wet surfaces and atmospheric effects on existing routes. Check transitions and visibility.
2. Couple road surface, acceleration, braking, drift and suspension to camera and rider animation. Check ramp, bridge and river tests.
3. Give each bike a handling profile and stunt-charged signature. Check every profile and compare stats in the garage.
4. Add field and defensive pickups, counterplay, HUD, damage feedback and streaks. Test effects across snapshots.
5. Introduce interactive arena events. Expand routes with distinct landmarks, hazards and traversal before shipping more maps.
6. Tune bots for threat, pickup, evasion and difficulty. Run seeded scenarios and full matches.
7. Extend match rules and multiplayer room lifecycle. Validate each with separate clients. Preserve keyboard and simultaneous touch input.
8. Improve garage, HUD, standings and match feedback. Keep career persistence opt-in if added later.
9. Layer positional audio and adaptive music onto recorded engines and Hindi lines. Check mute and cleanup.
10. Offer graphics presets, resolution scaling and optional post effects. Profile frame times on target devices. Verify Pages output against the built tree.
