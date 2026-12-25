# Family Bingo

Multiplayer bingo for iPhones on your home Wi-Fi. One computer (a Mac, PC or anything with Node 18+) runs a small server; everyone plays in Safari. No App Store, no accounts, nothing leaves your network.

## What you need

- One computer that stays on during the game: a Mac, a Windows 10/11 PC, Windows Server or Linux, with [Node.js](https://nodejs.org) 18 or newer.
- iPhones (or any phones) on the same Wi-Fi network.

## Run it on a Mac (or Linux)

**First time on this Mac?**

1. Install **Node.js LTS** from [nodejs.org](https://nodejs.org) (download the macOS installer and run it).
2. Get the files, either way:
   - **With git:** run the commands below. If macOS says *"The git command requires the command line developer tools"*, click **Install**. That's Apple's free developer toolkit and takes 5 to 15 minutes. Then run the command again.
   - **Without git:** on this GitHub page click **Code > Download ZIP**, unzip it, and in Terminal `cd` into the folder (type `cd `, then drag the folder onto the Terminal window and press Return). Skip the `git clone` line below.

```bash
git clone https://github.com/shaunflynn-dotcom/family-bingo.git
cd family-bingo
npm install      # first time only
npm start
```

The terminal prints the addresses:

- **Players:** `http://<computer-ip>:3000/` (open on each iPhone)
- **Printable QR sign:** `http://<computer-ip>:3000/qr`
- **TV / control screen (optional):** `http://<computer-ip>:3000/host`

There is no caller. The game runs itself from the phones.

The first time, macOS may ask whether to allow incoming connections for `node`. Click **Allow**, or the phones won't be able to connect.

## Run it on Windows (10, 11 or Windows Server)

1. Install **Node.js LTS** from [nodejs.org](https://nodejs.org), or in PowerShell: `winget install OpenJS.NodeJS.LTS`
2. Get the files: on the GitHub page click **Code > Download ZIP** and unzip it somewhere permanent, like `C:\FamilyBingo` (or `git clone` it). The first start installs the two small packages it needs, which takes a few seconds and needs internet once.
3. Pick how to run it:

| | How | Good for |
|---|---|---|
| **Quick start** | Double-click `start-bingo.bat` | Game night on any PC. Close the window to stop. |
| **Always on** | Double-click `install-service.bat` and approve the admin prompt | A server or a PC that stays on. Starts at boot, before anyone signs in, and restarts itself if it stops. |

The installer also opens the firewall port for your private network and prints the addresses to use. The game writes a log to `logs\bingo.log`. To remove the background service, double-click `uninstall-service.bat` (your files are kept).

**Settings on Windows:** edit `windows\settings.cmd` (remove `rem ` from a line to turn it on), then restart the game or run `install-service.bat` again. It covers the port, the address in the QR code, minimum players, starting card type and look, speed and the caller PIN.

**Wrong address in the QR code?** The game asks the computer which network adapter it uses to reach the internet and skips virtual adapters (VMware, VirtualBox, Hyper-V/WSL, Docker, Podman, VPNs). If it still picks the wrong one, the startup window lists the computer's other addresses. Set `BINGO_PUBLIC_HOST` in `windows\settings.cmd` (or before `npm start` on a Mac) to the right one, like `192.168.1.50`.

**Quick start on Windows and the firewall:** the first time, Windows asks whether to allow Node.js on networks. Allow it on **Private** networks. If phones still can't connect, make sure the server's network is set to Private, not Public.

## QR code to join

- **Printable sign:** open `http://localhost:3000/qr` on the Mac while the game runs. It shows a big QR code for the right address (in Christmas colors if that look is on). Print it or put it on the TV.
- **Image file:** `npm run qr` saves `join-qr.png` in this folder. To use a specific address: `npm run qr -- 192.168.1.50`

If the Mac's IP changes, a printed QR stops working. Give the Mac a fixed IP (a DHCP reservation on the router) so the sign keeps working.

## How to play

1. Show the QR sign (`/qr`). Users can also enter the IP address with port number directly in a web browser. Each player scans it with the iPhone Camera, taps the link and enters a name.
2. Before the game, any player can open **⚙️ Game settings** on their phone to pick the card type (numbers or Christmas pictures), the look, the win pattern and the speed.
3. Each player taps their **FREE** space when they're ready. Everyone sees who has joined and who's ready (✅ or ⏳). Tapping FREE again undoes it.
4. When every connected player has tapped FREE, a 5 second countdown runs and the game **starts by itself**. If someone un-taps or a new player joins during the countdown, it cancels.
5. The server draws in random order, one call every few seconds (6 by default). Each phone shows the latest call.
6. Players tap squares to dab them. When they have the pattern, they tap **BINGO!**
7. The server checks the card. A real bingo ends the game for everyone; a false one only tells that player "Not yet!"
8. Everyone taps **Play again**. When all have tapped it, fresh cards are dealt and the next game starts after the countdown.

Tips for players:

- Tap **👥** at the top to see who's playing during the game.
- **Auto-mark** dabs called numbers automatically (good for little kids).
- **Show missed** outlines called numbers you haven't dabbed yet.
- **New card** is available before the game starts.
- Share → **Add to Home Screen** in Safari makes it open full screen like an app.
- If a phone sleeps or Safari reloads, it rejoins with the same card. Calls pause while no phone is connected.

## Game options

Set on any phone under **⚙️ Game settings** (only between games, so nobody can change things mid-round):

- **Card type:** *Numbers (1 to 75)*, *Christmas pictures* or *New Year's pictures*. Picture cards use 24 of 48 items (Santa, Reindeer, Hot Cocoa… or Fireworks, Champagne, Midnight Kiss, 12 Grapes…) plus a FREE center. Switching card type deals everyone a new card, so they tap FREE again.
- **Look:** *Classic*, *Christmas* (red and green with falling snow) or *New Year's* (midnight blue and gold with falling confetti). Any look works with any card type.
- **Win pattern:** any line, four corners, letter X, letter T, around the free space, picture frame, blackout.
- **Speed:** a call every 4, 6, 8, 10 or 15 seconds.

Pictures are 3D illustrations from Microsoft's Fluent Emoji set (MIT license), stored in `public/img/`. To add or swap a picture, edit `CHRISTMAS_ITEMS` or `NEW_YEAR_ITEMS` in `server.js` (keep at least 24 each) and point its entry in `CHRISTMAS_ITEMS_IMG` / `NEW_YEAR_ITEMS_IMG` at a PNG in `public/img/`. If an image is missing, the emoji is shown instead. New patterns go in `PATTERNS` and `hasBingo()`.

## Optional TV / control screen

Open `/host` on the Mac, a TV (AirPlay) or an iPad. It shows the big current call, the board of everything called, the QR code, the player list and an activity log, and it **speaks each call aloud**: "B, 12. B, 12." for numbers (said twice) or "Reindeer." for Christmas pictures. Browsers only allow speech after a click, so click the red banner at the top once when you open the page. Use **Test voice** to check the volume, pick a different voice from the dropdown, or untick **Announce aloud** to mute it. It also has **Pause / Resume**, **Start now** (skip waiting for slow players), **New game**, and the same settings as the phones. The game works fine without it.

## Options

```bash
PORT=8080 npm start               # use a different port
HOST_PIN=1234 npm start           # require a PIN to open /host
MIN_PLAYERS=2 npm start           # don't auto-start until at least 2 players are ready
BINGO_MODE=christmas BINGO_THEME=christmas npm start   # start with Christmas settings
BINGO_MODE=newyear BINGO_THEME=newyear npm start       # start with New Year's settings
BINGO_SPEED=8 npm start           # seconds between calls
BINGO_COUNTDOWN=10 npm start      # seconds of countdown
BINGO_PATTERN=blackout npm start  # line | corners | x | t | around | frame | blackout
BINGO_PUBLIC_HOST=192.168.1.50 npm start   # address to put in the join link and QR code
```

(Phones can still change card type, look, pattern and speed in Game settings.)

## Project layout

```
server.js            HTTP + WebSocket server, game rules, bingo checking
public/index.html    player screen (iPhone)
public/player.js     player logic
public/host.html     optional TV / control screen
public/host.js       its logic
public/style.css     shared styles (incl. Christmas look)
public/theme.js      switches the look and adds the snow
public/qr.html       printable "Scan to play" sign
make-qr.js           saves join-qr.png (npm run qr)
lan.js               finds this computer's home-network address
start-bingo.bat      Windows: start the game in a window
install-service.bat  Windows: run it in the background at boot
uninstall-service.bat
windows/             Windows settings and service scripts
```

Game state lives in memory, so restarting the server ends the current game (phones will prompt to rejoin).

## Troubleshooting

- **Phones can't open the page:** make sure they're on the same Wi-Fi as the computer, not cellular or a guest network. Check that the computer's firewall allows Node.js (macOS: click Allow at the prompt; Windows: allow on Private networks, or run `install-service.bat`, which adds the rule).
- **QR code shows the wrong address:** the startup output lists the computer's other addresses. Set `BINGO_PUBLIC_HOST` to the right one (see Options, or `windows\settings.cmd` on Windows).
- **A printed QR sign stopped working:** the computer got a new IP from the router. Give it a fixed IP (a DHCP reservation in your router) so the sign keeps working.
- **No voice on the TV screen:** click the red banner on `/host` once. Browsers block speech until the page has been clicked.
- **Port 3000 is already in use:** start with another port, like `PORT=8080 npm start` (Windows: set `PORT` in `windows\settings.cmd`).

## Credits

- Christmas and New Year's pictures: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft, MIT License.
- Built with [Claude](https://claude.ai).
