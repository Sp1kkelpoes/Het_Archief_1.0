// What the announcer shouts, and when. Only counts and chooses: no sound, no screen.
const LADDER = ["", "", ["Double kill!", "double"], ["Triple kill!", "triple"], ["Quadra kill!", "quad"], ["Mega kill!", "mega"], ["Ultra kill!", "ultra"], ["Monster kill!", "monster"], ["Godlike!", "godlike"]];
const BRAGS = [["Get wrecked!", "rekt"], ["Too easy!", "easy"], ["Boom shakalaka!", "boom"], ["Mama mia!", "mama"]];
const TAUNTS = [["Oof!", "oof"], ["Skill issue!", "skill"], ["My grandma plays better!", "grandma"], ["Are you even awake?", "awake"], ["Go cry about it!", "cry"], ["That was embarrassing!", "embarrassing"]];
const RALLIES = { 10: ["Combo!", "combo"], 20: ["This is insane!", "insane"], 30: ["Get a room, you two!", "room"] };

export function createHype(random = Math.random) {
  let ours = 0, theirs = 0, first = false, last = "";
  // Never the same remark twice in a row.
  const pick = list => { const rest = list.filter(item => item[1] !== last); const item = rest[Math.floor(random() * rest.length)]; last = item[1]; return item; };
  const line = ([text, clip], effect = "") => ({ text, clip, effect });
  return {
    reset() { ours = theirs = 0; first = false; last = ""; },
    // Our team scores. hot: with a counter.
    point(hot = false) {
      const broken = theirs;
      ours += 1; theirs = 0;
      if (!first) { first = true; return line(["First blood!", "first"], "boom"); }
      if (broken >= 3) return line(["Denied!", "denied"], "scratch");
      if (ours > 1 && (ours <= 8 || ours % 3 === 2)) return line(LADDER[Math.min(ours, 8)], ours > 2 ? "horn" : "boom");
      if (hot) return line(["Headshot!", "headshot"], "boom");
      return line(pick(BRAGS), "boom");
    },
    miss() {
      const broken = ours;
      theirs += 1; ours = 0;
      if (!first) { first = true; return line(["First blood!", "first"], "boom"); }
      if (broken >= 3) return line(["Denied!", "denied"], "trombone");
      if (theirs % 3 === 0) return line(["Humiliation!", "humiliation"], "trombone");
      return line(pick(TAUNTS), "scratch");
    },
    rally: count => (RALLIES[count] ? line(RALLIES[count]) : null),
    end(won, flawless) { return won ? line(flawless ? ["Flawless victory!", "flawless"] : ["Victory!", "victory"], "horn") : line(["You lose!", "defeat"], "trombone"); }
  };
}
