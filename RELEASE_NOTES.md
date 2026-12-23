Offline mesh chat, live location, SOS and calls for iPhone and Android. No internet, no cell signal, no server.

**Install in one prompt:** plug your phone in, open Claude Code and paste the prompt from [INSTALL.md](https://github.com/Swastikkkkk/NoBars/blob/main/INSTALL.md). Or run the one-line installer for your computer from the same page.

**Downloads**
- `NoBars.apk`: Android 10+. Open it on the phone to install.
- `NoBars-unsigned.ipa`: iPhone, iOS 26+. Sideload with Sideloadly, or build with `scripts/install-ios.sh` on a Mac.

**Fixed in 1.6.4**
- iPhone: the app now reports its real version number, so AltStore and SideStore install and update it without a version mismatch

**New in 1.6.3: made for no internet**
- iPhone: a clear banner when Bluetooth is off, with a shortcut to Settings, since the mesh needs it
- iPhone: the map says when street maps can't load offline. Pins, distance and direction to your buddies still work
- Android: location uses GPS and the phone's network fix together, so it finds you faster
- Both apps are checked on every build to make sure nothing in them needs the internet

**Fixed in 1.6.2**
- iPhone: the app now shows the real NoBars icon instead of an old placeholder

**Fixed in 1.6.1**
- Android: one bad voice packet no longer crashes the app mid-call
- Android: chat history saves in the background, so a burst of messages doesn't freeze the screen
- Android: a damaged saved message no longer stops the app from opening
- iPhone: chat kept in memory is capped at 1,000 messages, like the saved history
- iPhone: Leave Mesh also ends any call and stops the compass

**New in 1.6**
- The crowd is the network: any NoBars phone nearby now carries your messages, location, SOS and call signals, even if it's in another group. It stays sealed: only your group can read it
- Voice and video still travel only through your own group, so strangers' phones aren't asked to stream
- Works between iPhone and Android, and alongside older versions (they just don't relay for other groups)

**Fixed in 1.5.1**
- Android: the home radar no longer re-measures labels every frame (smoother, less battery)
- iPhone: the radar stops animating when the app is in the background or the screen is locked

**New in 1.5**
- Opus voice: full-band 48 kHz call audio at about half the data of before, iPhone and Android
- H.264 video over the mesh: frames are 5 to 20 times smaller than before, so the picture is sharper and smoother (240x320, up to 8 fps)
- Phones agree on codecs at the start of each call and fall back to the old formats with older versions
- A lost video frame no longer freezes the picture: the phone asks for a fresh keyframe
- Codecs are tested both ways in CI: Android (emulator) decodes iPhone media, and the Mac decodes Android media

**New in 1.4**
- Sharper video over Bluetooth: quality steps up automatically to 320 px at 4 fps when the link has room, and back down when it's busy
- Voice always goes first: calls get their own priority lane on every Bluetooth link, so video never makes audio stutter

**Fixed in 1.3.1**
- Android updates now install cleanly over older versions (proper build numbers)

**New in 1.3**
- Redesigned app on iPhone and Android: a live mesh radar shows who you reach directly and who through other phones, with link stats and one-tap Chat, Map, Find, Call, Video and SOS
- New dark look, stable colours for every buddy, richer chat bubbles and call screens

**Fixed in 1.2.1**
- Turning Bluetooth off and on no longer breaks the mesh: it rejoins by itself (iPhone and Android)
- Phones that walk out of range mid-connect are found again when they come back
- Call audio recovers smoothly after a gap instead of stuttering, and delay no longer builds up
- iPhone calls keep their audio when AirPods connect or another call interrupts
- Android: no more reconnect storms on failed links, and links can't stall on a lost write

**New in 1.2**
- Video calls between any two phones, iPhone or Android, over Bluetooth and through the mesh (small picture, about 2 frames a second; full video between iPhones on Wi-Fi)
- Turn the camera on mid-call and the other phone answers with theirs
- Voice gets priority over video on busy Bluetooth links, so audio never stutters

**New in 1.1**
- Voice calls between any two phones, iPhone or Android, over Bluetooth and through the mesh
- Calls ring: accept, decline, busy, missed, and a call timer
- Video calls between iPhones in Wi-Fi range; drops to mesh audio instead of hanging up if Wi-Fi goes
- Calls keep running with the screen locked
- One-command installers for Android (Mac, Linux, Windows) and iPhone (Mac)

**Always**
- Multi-hop chat, live location and SOS between iPhones and Android phones
- Keeps relaying in the background over Bluetooth LE, with notifications
- Group code never broadcast; every packet encrypted and signed per phone
