# Prism Strike AR
Landscape AR shooter for phone browsers: rear camera, 3D weapons, joystick, solo drones, and 2v2 / 3v3 private rooms (Blue vs Red).

## Put it online (GitHub Pages)
1. Create a repository and upload all files from this folder (to the root).
2. Settings > Pages > Deploy from a branch > `main` / root > Save.
3. Open the `https://...github.io/...` link on your phone. Camera needs https.

## Play
- Turn the phone to aim (or drag the screen). Joystick moves you in a virtual arena.
- Host picks 2v2 or 3v3, creates a room and shares the 5-character code.
- Matches last 3 minutes. Most takedowns wins.

## Notes
- Opponents appear as team-coloured drones in a virtual arena. Real people are not tracked. Never aim at strangers and watch your surroundings.
- Networking uses WebRTC via the free public PeerJS server. Some mobile networks block direct connections; a TURN server fixes that.
- The host's phone runs the match, so this is for friends, not cheat-proof competition.
