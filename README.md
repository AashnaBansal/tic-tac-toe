# Tic Tac Toe

A browser-based tic tac toe game with local multiplayer, a computer opponent, and online play with a friend. It is plain HTML, CSS and JavaScript: no build step and no server of your own.

**Play it here:** https://aashnabansal.github.io/tic-tac-toe/

## Features

- **2 Players**: two people take turns on the same screen.
- **vs Computer (Easy)**: the computer wins when it can, blocks your winning move, and otherwise plays at random.
- **vs Computer (Unbeatable)**: the computer uses the minimax algorithm to search every possible game, so the best you can do is draw.
- **Online (with a friend)**: play from two different devices using a short game code.
- Scoreboard for X wins, O wins and draws, kept across rounds.
- Winning line highlight, move animations, and a layout that works on phones.

## How to play

Open `index.html` in any modern browser.

Players take turns placing X and O on the 3×3 grid. X always goes first. The first player to get three in a row (horizontally, vertically or diagonally) wins. If all nine squares fill up with no winner, the round is a draw.

- **New Round** clears the board and keeps the scores.
- **Reset Scores** clears the board and the scores.
- Changing the mode resets the scores.

### Playing online

1. Both players open the game and choose **Online (with a friend)**.
2. One player clicks **Create game** and sends the 6-character code to the other.
3. The other player enters the code and clicks **Join**.
4. The player who created the game is X and moves first. Moves, new rounds and score resets appear on both screens.

Both players need an internet connection. The game must be opened from a web address (for example a hosted copy, see below) for a friend on another device to load it.

## Running it locally

Opening `index.html` directly works for everything on one computer.

To open it from a phone on the same Wi‑Fi, serve the folder and visit your computer's local IP address:

```sh
python3 -m http.server 8000
# then open http://<your-computer-ip>:8000 on the phone
```

## How online play works

Online mode uses [PeerJS](https://peerjs.com/), loaded from a CDN, which wraps WebRTC:

1. The host registers a peer ID made from a fixed prefix and a random code on the free public PeerJS server.
2. The guest connects to that ID. The PeerJS server only introduces the two browsers; after that, moves go directly between them.
3. Each browser runs the same game rules. A browser sends a small message (`move`, `restart` or `reset`) for each action, and only accepts a remote move when it is the other player's turn.

Some strict networks (such as certain school or office Wi‑Fi) block direct WebRTC connections. A different network or a phone hotspot usually works.

## Project structure

```
tic-tac-toe/
├── index.html   # Page layout: mode picker, online panel, scoreboard, board, buttons
├── style.css    # Dark theme, board grid, animations
└── script.js    # Game rules, computer opponent (minimax), online play (PeerJS)
```

`script.js` is split into sections:

| Section | Responsibility |
| --- | --- |
| Game rules | Board state, win/draw detection, turns, rendering |
| Computer opponent | Easy strategy and unbeatable minimax search |
| Rounds & scores | Starting new rounds and resetting scores |
| Online play | Creating and joining games, syncing moves between browsers |
| Event wiring | Connecting buttons and the board to the logic |

## Built with

- HTML5, CSS3 and vanilla JavaScript
- [PeerJS](https://peerjs.com/) for peer-to-peer online play
