const $ = (id) => document.getElementById(id);
const picture = (id) => `<svg aria-hidden="true"><use href="#${id}" /></svg>`;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Dark mode ---------- */
const themeBtn = $("themeToggle");

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
  try { localStorage.setItem("theme", theme); } catch {}
}

let savedTheme = null;
try { savedTheme = localStorage.getItem("theme"); } catch {}
setTheme(savedTheme || "light");
themeBtn.addEventListener("click", () =>
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

/* ---------- Playground ---------- */
const DRAWINGS = ["sun", "cat", "house", "flower", "fish", "rocket"];
const MAX_PAPERS = 4;
const MAX_PHOTOS = 6;
let state, nextId;

const things = (n) => (n === 1 ? "1 drawing" : `${n} drawings`);
const photos = (n) => (n === 1 ? "1 photo" : `${n} photos`);
const inCloud = (photo) => state.cloud.some((p) => p.id === photo.id);
const inAlbum = (photo) => state.album.some((p) => p.id === photo.id);

function newDrawing() {
  const id = nextId++;
  return { id, art: DRAWINGS[id % DRAWINGS.length] };
}

function reset() {
  nextId = 0;
  state = { desk: [], box: [], album: [], cloud: [], drawer: [] };
  say("Hi, I'm Pip! Press “Draw something” to put a drawing on your desk.");
  render();
}

function say(text) {
  $("say").textContent = text;
  const pip = document.querySelector(".pip");
  pip.classList.remove("hop");
  void pip.getBoundingClientRect(); // restarts the hop
  pip.classList.add("hop");
}

// Each action changes the state and returns what Pip says.
const actions = {
  draw() {
    if (state.desk.length >= MAX_PAPERS) return "Your desk is full! Put the drawings in the box with git add .";
    state.desk.push(newDrawing());
    return "You changed something! It's only on your desk, so Git hasn't saved it yet. Try git add .";
  },
  friend() {
    state.cloud.push({ ...newDrawing(), count: 1, friend: true });
    return "Your friend put a photo in the cloud. You don't have it yet. Get it with git pull.";
  },
  add() {
    if (!state.desk.length) return "Your desk is empty. Draw something first!";
    const n = state.desk.length;
    state.box.push(...state.desk);
    state.desk = [];
    return `${things(n)} went in the box, ready for a photo. Now try git commit.`;
  },
  commit() {
    if (!state.box.length) {
      return state.desk.length
        ? "The box is empty! Git only takes photos of the box. Use git add . first."
        : "There's nothing to take a photo of. Draw something first!";
    }
    const n = state.box.length;
    state.album.push({ id: nextId++, art: state.box[0].art, count: n });
    state.box = [];
    return `Click! A photo of ${things(n)} is in your album. You can always come back to it. Share it with git push.`;
  },
  push() {
    if (!state.album.length) return "Your album is empty. Take a photo with git commit first.";
    if (state.cloud.some((p) => !inAlbum(p))) return "Wait! The cloud has a photo you don't have. Use git pull first, then push.";
    const fresh = state.album.filter((p) => !inCloud(p));
    if (!fresh.length) return "The cloud already has all your photos.";
    state.cloud = [...state.album];
    return `Whoosh! ${photos(fresh.length)} flew to the cloud. Your friends can see your work now.`;
  },
  pull() {
    const fresh = state.cloud.filter((p) => !inAlbum(p));
    if (!fresh.length) return "Nothing new in the cloud. You're up to date!";
    const bothChanged = state.album.some((p) => !inCloud(p));
    state.album.push(...fresh);
    if (bothChanged) {
      state.album.push({ id: nextId++, art: "join", count: 1 });
      return "You and your friend both had new photos, so Git added a “join” photo to connect them. Now you can git push.";
    }
    return `${photos(fresh.length)} came down from the cloud into your album.`;
  },
  status() {
    const ahead = state.album.filter((p) => !inCloud(p)).length;
    return `On the desk: ${things(state.desk.length)}. In the box: ${things(state.box.length)}. ` +
      `Not in the cloud yet: ${photos(ahead)}.`;
  },
  log() {
    return state.album.length
      ? `Your album has ${photos(state.album.length)}. The real git log shows the note on each one.`
      : "No photos yet. Take one with git commit.";
  },
  stash() {
    const all = [...state.desk, ...state.box];
    if (!all.length) return "Nothing to hide. Your desk and box are empty.";
    state.drawer.push(all);
    state.desk = [];
    state.box = [];
    return "Hidden in the drawer! Your desk is clean. Bring it back with git stash pop.";
  },
  pop() {
    if (!state.drawer.length) return "The drawer is empty. Hide something with git stash first.";
    state.desk.push(...state.drawer.pop());
    return "Your hidden work is back on the desk.";
  },
  unstage() {
    if (!state.box.length) return "The box is empty, so there's nothing to take out.";
    state.desk.push(...state.box);
    state.box = [];
    return "Out of the box and back on the desk. Nothing was lost.";
  },
  restore() {
    if (!state.desk.length) return "No changes on your desk to throw away.";
    const n = state.desk.length;
    state.desk = [];
    return `${things(n)} thrown away for good. Be careful: git restore can't be undone!`;
  },
};

const COMMANDS = [
  [/^git add (\.|-A|--all)$/, "add"],
  [/^git commit( -m .+)?$/, "commit"],
  [/^git push( -u origin main| origin main)?$/, "push"],
  [/^git pull( origin main)?$/, "pull"],
  [/^git status$/, "status"],
  [/^git log( --oneline)?$/, "log"],
  [/^git stash( push)?$/, "stash"],
  [/^git stash pop$/, "pop"],
  [/^git restore --staged \.$/, "unstage"],
  [/^git restore \.$/, "restore"],
];

function act(name) {
  say(actions[name]());
  render();
}

function run(text) {
  const clean = text.trim().replace(/\s+/g, " ");
  if (!clean) return say("Type a command, like git add .");
  const match = COMMANDS.find(([pattern]) => pattern.test(clean));
  if (match) act(match[1]);
  else if (clean === "git add") say("Add what? The dot means “everything”: git add .");
  else if (!clean.startsWith("git ")) say("Git commands start with the word git, like git status.");
  else say("I can't play that one here. Try one of the buttons, or look in the list below.");
}

const paper = (d) => `<div class="paper" data-key="d${d.id}">${picture("d-" + d.art)}</div>`;

function photoList(list, place, otherPlace) {
  const hidden = Math.max(0, list.length - MAX_PHOTOS);
  const older = hidden ? `<div class="older">+${hidden} older</div>` : "";
  return older + list.slice(hidden).map((p) => `
    <div class="photo ${p.friend ? "friend" : ""}" data-key="${place}${p.id}" data-from="${otherPlace}${p.id}">
      <span>${picture("d-" + p.art)}</span>${p.art === "join" ? "join" : p.friend ? "friend" : "×" + p.count}
    </div>`).join("");
}

function nextMove() {
  if (state.desk.length) return "git add .";
  if (state.box.length) return "git commit";
  if (state.cloud.some((p) => !inAlbum(p))) return "git pull";
  if (state.album.some((p) => !inCloud(p))) return "git push";
  return "Draw something";
}

function render() {
  // Remember where everything was, so it can slide to its new place.
  const before = {};
  document.querySelectorAll("[data-key]").forEach((el) => {
    before[el.dataset.key] = el.getBoundingClientRect();
  });

  $("desk").innerHTML = state.desk.map(paper).join("");
  $("box").innerHTML = state.box.map(paper).join("");
  $("drawer").innerHTML = state.drawer.flat().map(paper).join("");
  $("album").innerHTML = photoList(state.album, "a", "c");
  $("cloud").innerHTML = photoList(state.cloud, "c", "a");

  document.querySelectorAll(".controls button").forEach((b) =>
    b.classList.toggle("next", b.textContent === nextMove()));

  if (calm) return;
  document.querySelectorAll("[data-key]").forEach((el) => {
    const old = before[el.dataset.key] || before[el.dataset.from];
    const now = el.getBoundingClientRect();
    if (!old) {
      el.animate([{ transform: "scale(0)" }, { transform: "scale(1.15)", offset: 0.7 }, { transform: "scale(1)" }],
        { duration: 400, easing: "ease-out" });
    } else if (old.x !== now.x || old.y !== now.y) {
      el.animate([{ transform: `translate(${old.x - now.x}px, ${old.y - now.y}px)` }, { transform: "none" }],
        { duration: 650, easing: "cubic-bezier(.3,1.2,.5,1)" });
    }
  });
}

document.querySelectorAll("[data-do]").forEach((b) => b.addEventListener("click", () => act(b.dataset.do)));
document.querySelectorAll("[data-cmd]").forEach((b) => b.addEventListener("click", () => {
  $("typeBox").value = b.dataset.cmd; // shows the full command too
  run(b.dataset.cmd);
}));
$("typeForm").addEventListener("submit", (e) => {
  e.preventDefault();
  run($("typeBox").value);
  $("typeBox").select();
});
$("resetBtn").addEventListener("click", () => { $("typeBox").value = ""; reset(); });
reset();

/* ---------- Branch story ---------- */
const STEPS = [
  { cmd: "git commit", text: "You're on the main track. Every dot is a photo you took." },
  { cmd: "git switch -c cat", text: "You build a side track called “cat” and jump onto it. No new photo yet." },
  { cmd: "git commit", text: "You take a photo on the cat track. The main track doesn't change." },
  { cmd: "git switch main", text: "You jump back to main. Your cat work is safe on its own track." },
  { cmd: "git commit", text: "You take a photo on main too. Now both tracks have something new." },
  { cmd: "git merge cat", text: "The tracks join! The new photo has the work from both." },
  { cmd: "git branch -d cat", text: "You don't need the “cat” sign now, so you take it down. The photos stay." },
];
let step = 0;

function drawTrack() {
  const MAIN = 170, SIDE = 70, blue = "#3d7bff", red = "#ff5d5d", green = "#2bb673";
  const dot = (x, y, colour, from) =>
    step >= from ? `<circle class="${step === from && from ? "new" : ""}" cx="${x}" cy="${y}" r="17" fill="${colour}" stroke="#fff" stroke-width="4"/>` : "";
  const rail = (d, colour) => `<path class="rail" d="${d}" stroke="${colour}"/>`;
  const here = [[190, MAIN], [270, SIDE], [350, SIDE], [190, MAIN], [430, MAIN], [570, MAIN], [570, MAIN]][step];
  const mainEnd = step >= 5 ? 570 : step >= 4 ? 430 : 190;

  $("track").innerHTML =
    (step >= 1 ? rail(`M190 ${MAIN} C230 ${MAIN} 220 ${SIDE} 270 ${SIDE}${step >= 2 ? " H350" : ""}`, red) : "") +
    (step >= 5 ? rail(`M350 ${SIDE} H450 C510 ${SIDE} 510 ${MAIN} 570 ${MAIN}`, red) : "") +
    rail(`M70 ${MAIN} H${mainEnd}`, blue) +
    dot(70, MAIN, blue, 0) + dot(190, MAIN, blue, 0) +
    dot(350, SIDE, red, 2) + dot(430, MAIN, blue, 4) + dot(570, MAIN, green, 5) +
    `<text x="70" y="216" text-anchor="middle">main</text>` +
    (step >= 1 && step < 6 ? `<text x="${step >= 2 ? 350 : 270}" y="112" text-anchor="middle">cat</text>` : "") +
    // Pip stands where you are
    `<g transform="translate(${here[0]} ${here[1] - 66})">
       <svg x="-20" width="42" height="42"><use href="#i-pencil"/></svg>
       <text x="28" y="24">you</text>
     </g>`;

  $("stepCmd").textContent = STEPS[step].cmd;
  $("stepText").textContent = STEPS[step].text;
  $("stepCount").textContent = `Step ${step + 1} of ${STEPS.length}`;
  $("prevStep").disabled = step === 0;
  $("nextStep").textContent = step === STEPS.length - 1 ? "Watch again" : "Next";
}

$("nextStep").addEventListener("click", () => { step = (step + 1) % STEPS.length; drawTrack(); });
$("prevStep").addEventListener("click", () => { step--; drawTrack(); });
drawTrack();

/* ---------- Cheat sheet ---------- */
document.querySelectorAll(".card li").forEach((li) => {
  const icons = li.dataset.pic.split(" ");
  const code = li.querySelector("code");

  const text = document.createElement("div");
  text.append(...li.childNodes);
  if (li.dataset.care) text.insertAdjacentHTML("beforeend", `<p class="care">Careful! ${li.dataset.care}</p>`);

  const pic = document.createElement("div");
  pic.className = "pic" + (icons.length > 2 ? " three" : "");
  pic.setAttribute("aria-hidden", "true");
  // "look" and "plug" are tools, not places, so they get no arrow.
  pic.innerHTML = icons.map((name, i) => {
    const arrow = i && ![name, icons[i - 1]].some((n) => n === "look" || n === "plug");
    return (arrow ? "<i>→</i>" : "") + picture("i-" + name);
  }).join("");

  const copy = document.createElement("button");
  copy.className = "copy";
  copy.textContent = "Copy";
  copy.setAttribute("aria-label", "Copy " + code.textContent);
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = "Copied!";
    } catch {
      copy.textContent = "Couldn't copy";
    }
    setTimeout(() => { copy.textContent = "Copy"; }, 1500);
  });
  code.after(" ", copy);

  li.append(pic, text);
});

$("search").addEventListener("input", (e) => {
  const word = e.target.value.trim().toLowerCase();
  let found = 0;
  document.querySelectorAll(".card").forEach((card) => {
    const titleHit = card.querySelector("h3").textContent.toLowerCase().includes(word);
    let shown = 0;
    card.querySelectorAll("li").forEach((li) => {
      const words = [...li.querySelectorAll("code, p")].map((el) => el.textContent).join(" ").toLowerCase();
      li.hidden = !(titleHit || words.includes(word));
      if (!li.hidden) shown++;
    });
    card.hidden = !shown;
    found += shown;
  });
  $("noMatch").hidden = found > 0;
});
