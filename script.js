const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6],            // diagonals
];

// Online play: the host registers "<prefix><code>" with the PeerJS server,
// and the friend connects to that id. Moves then go directly between browsers.
const PEER_PREFIX = "tictactoe-web-game-";
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
const CODE_LENGTH = 6;

const cells = [...document.querySelectorAll(".cell")];
const statusEl = document.getElementById("status");
const modeEl = document.getElementById("mode");
const onlinePanel = document.getElementById("online-panel");
const onlineMsg = document.getElementById("online-msg");
const joinInput = document.getElementById("join-code");
const scoreEls = {
  X: document.getElementById("score-x"),
  O: document.getElementById("score-o"),
  draw: document.getElementById("score-draw"),
};
const labelEls = {
  X: document.getElementById("label-x"),
  O: document.getElementById("label-o"),
};

let board = Array(9).fill(null);
let current = "X";
let gameOver = false;
let scores = { X: 0, O: 0, draw: 0 };

let peer = null;
let conn = null;
let connected = false;
let mySymbol = null;

// ---------- Game rules ----------

/**
 * Checks a board for a finished game.
 * Returns { player, line } for a win, { player: null, line: [] } for a draw,
 * or null if the game is still in progress.
 */
function getWinner(cellsState) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    const mark = cellsState[a];
    if (mark && mark === cellsState[b] && mark === cellsState[c]) {
      return { player: mark, line };
    }
  }
  return cellsState.every(Boolean) ? { player: null, line: [] } : null;
}

function isOnline() {
  return modeEl.value === "online";
}

function isComputerTurn() {
  return modeEl.value !== "pvp" && !isOnline() && current === "O";
}

function canClick() {
  if (gameOver) return false;
  if (isOnline()) return connected && current === mySymbol;
  return !isComputerTurn();
}

function turnText() {
  if (isOnline()) {
    if (!connected) return "Create or join a game to start";
    return current === mySymbol ? `Your turn (${mySymbol})` : `Friend's turn (${current})…`;
  }
  if (isComputerTurn()) return "Computer is thinking…";
  return `${current}'s turn`;
}

function render() {
  const clickable = canClick();
  cells.forEach((cell, i) => {
    cell.textContent = board[i] ?? "";
    cell.classList.toggle("x", board[i] === "X");
    cell.classList.toggle("o", board[i] === "O");
    cell.disabled = !clickable || board[i] !== null;
  });
  scoreEls.X.textContent = scores.X;
  scoreEls.O.textContent = scores.O;
  scoreEls.draw.textContent = scores.draw;

  for (const sym of ["X", "O"]) {
    labelEls[sym].textContent =
      isOnline() && mySymbol ? `${sym} (${sym === mySymbol ? "You" : "Friend"})` : sym;
  }
}

function play(index, fromRemote = false) {
  if (gameOver || board[index] !== null || !(index >= 0 && index < 9)) return;

  if (isOnline() && !fromRemote) {
    if (!connected || current !== mySymbol) return;
    conn.send({ type: "move", index });
  }

  board[index] = current;
  cells[index].classList.add("placed");

  const result = getWinner(board);
  if (result) {
    gameOver = true;
    if (result.player) {
      scores[result.player]++;
      result.line.forEach((i) => cells[i].classList.add("win"));
      if (isOnline()) {
        statusEl.textContent = result.player === mySymbol ? "You win! 🎉" : "Your friend wins!";
      } else {
        statusEl.textContent = `${result.player} wins!`;
      }
    } else {
      scores.draw++;
      statusEl.textContent = "It's a draw!";
    }
    render();
    return;
  }

  current = current === "X" ? "O" : "X";
  statusEl.textContent = turnText();
  render();

  if (isComputerTurn()) {
    setTimeout(computerMove, 400);
  }
}

// ---------- Computer opponent ----------

function computerMove() {
  if (gameOver || !isComputerTurn()) return;
  const empty = board.map((v, i) => (v ? null : i)).filter((i) => i !== null);
  let move;

  if (modeEl.value === "easy") {
    // Easy: win if possible, block if needed, else random.
    move = findLineCompletion("O") ?? findLineCompletion("X") ??
      empty[Math.floor(Math.random() * empty.length)];
  } else {
    move = minimax(board, "O").index;
  }
  play(move);
}

function findLineCompletion(player) {
  for (const [a, b, c] of WIN_LINES) {
    const vals = [board[a], board[b], board[c]];
    if (vals.filter((v) => v === player).length === 2 && vals.includes(null)) {
      return [a, b, c][vals.indexOf(null)];
    }
  }
  return null;
}

// Minimax: O maximizes, X minimizes. Prefers faster wins / slower losses.
function minimax(b, player, depth = 0) {
  const result = getWinner(b);
  if (result) {
    if (result.player === "O") return { score: 10 - depth };
    if (result.player === "X") return { score: depth - 10 };
    return { score: 0 };
  }

  let best = { score: player === "O" ? -Infinity : Infinity, index: null };
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = player;
    const { score } = minimax(b, player === "O" ? "X" : "O", depth + 1);
    b[i] = null;
    if (player === "O" ? score > best.score : score < best.score) {
      best = { score, index: i };
    }
  }
  return best;
}

// ---------- Rounds & scores ----------

function newRound(broadcast = true) {
  if (isOnline() && broadcast && connected) conn.send({ type: "restart" });
  board = Array(9).fill(null);
  current = "X";
  gameOver = false;
  cells.forEach((c) => c.classList.remove("win", "placed"));
  statusEl.textContent = turnText();
  render();
}

function resetScores(broadcast = true) {
  if (isOnline() && broadcast && connected) conn.send({ type: "reset" });
  scores = { X: 0, O: 0, draw: 0 };
  newRound(false);
}

// ---------- Online play ----------

function setOnlineMsg(text, code) {
  onlineMsg.textContent = text;
  if (code) {
    const codeEl = document.createElement("span");
    codeEl.className = "code";
    codeEl.textContent = code;
    onlineMsg.prepend(codeEl);
  }
}

function makeCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function peerAvailable() {
  if (typeof Peer === "undefined") {
    setOnlineMsg("Couldn't load online play. Check your internet connection and reload the page.");
    return false;
  }
  return true;
}

function leaveOnline() {
  const oldConn = conn;
  const oldPeer = peer;
  conn = null;
  peer = null;
  connected = false;
  mySymbol = null;
  if (oldConn) oldConn.close();
  if (oldPeer) oldPeer.destroy();
}

function createGame() {
  if (!peerAvailable()) return;
  leaveOnline();
  const code = makeCode();
  setOnlineMsg("Setting up…");
  const p = new Peer(PEER_PREFIX + code);
  peer = p;

  p.on("open", () => {
    if (peer !== p) return;
    setOnlineMsg("Send this code to your friend. Waiting for them to join…", code);
  });

  p.on("connection", (c) => {
    if (peer !== p || conn) {
      c.on("open", () => c.close()); // game already has two players
      return;
    }
    mySymbol = "X";
    setupConnection(c);
  });

  p.on("error", (err) => {
    if (peer !== p) return;
    if (err.type === "unavailable-id") {
      createGame(); // code already taken; pick another
    } else {
      setOnlineMsg(`Connection problem (${err.type}). Try creating the game again.`);
    }
  });
}

function joinGame() {
  if (!peerAvailable()) return;
  const code = joinInput.value.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) {
    setOnlineMsg(`Enter the ${CODE_LENGTH}-character code your friend sent you.`);
    return;
  }
  leaveOnline();
  setOnlineMsg("Connecting…");
  const p = new Peer();
  peer = p;

  p.on("open", () => {
    if (peer !== p) return;
    mySymbol = "O";
    setupConnection(p.connect(PEER_PREFIX + code, { reliable: true }));
  });

  p.on("error", (err) => {
    if (peer !== p) return;
    if (err.type === "peer-unavailable") {
      setOnlineMsg(`No game found with code ${code}. Check the code and make sure your friend's game is still open.`);
    } else {
      setOnlineMsg(`Connection problem (${err.type}). Try joining again.`);
    }
  });
}

function setupConnection(c) {
  conn = c;

  c.on("open", () => {
    if (conn !== c) return;
    connected = true;
    setOnlineMsg(`Connected! You are ${mySymbol}. X goes first.`);
    resetScores(false);
  });

  c.on("data", (msg) => {
    if (conn !== c || !msg || typeof msg !== "object") return;
    if (msg.type === "move" && current !== mySymbol) play(Number(msg.index), true);
    else if (msg.type === "restart") newRound(false);
    else if (msg.type === "reset") resetScores(false);
  });

  c.on("close", () => {
    if (conn !== c) return;
    conn = null;
    connected = false;
    setOnlineMsg("Your friend left the game. Create or join a new game to keep playing.");
    statusEl.textContent = turnText();
    render();
  });
}

// ---------- Event wiring ----------

cells.forEach((cell) =>
  cell.addEventListener("click", () => {
    if (canClick()) play(Number(cell.dataset.index));
  })
);

document.getElementById("restart").addEventListener("click", () => newRound());
document.getElementById("reset").addEventListener("click", () => resetScores());
document.getElementById("create-game").addEventListener("click", createGame);
document.getElementById("join-game").addEventListener("click", joinGame);
joinInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") joinGame();
});

modeEl.addEventListener("change", () => {
  onlinePanel.hidden = !isOnline();
  if (!isOnline()) leaveOnline();
  else setOnlineMsg("");
  resetScores(false);
});

window.addEventListener("beforeunload", leaveOnline);

statusEl.textContent = turnText();
render();
